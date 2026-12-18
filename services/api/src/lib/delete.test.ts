import { beforeEach, describe, expect, it } from "vitest";
import { emptyProfile, type Profile } from "@santashift/contracts";
import { MemoryStore } from "./memoryStore";
import { getStore, setStore } from "./store";
import { setNow } from "./clock";
import { AppError } from "./errors";
import { eventPk, META, userPk } from "./keys";
import type { Handler } from "./types";
import { handler as createEvent } from "../features/events/createEvent";
import { handler as getEvent } from "../features/events/getEvent";
import { handler as listEvents } from "../features/events/listEvents";
import { handler as deleteEvent } from "../features/events/deleteEvent";
import { handler as createInvitation } from "../features/invitations/createInvitation";
import { handler as join } from "../features/invitations/join";
import { handler as putProfile } from "../features/profile/putProfile";
import { handler as getProfile } from "../features/profile/getProfile";
import { handler as listMembers } from "../features/profile/listMembers";
import { handler as deleteMe } from "../features/profile/deleteMe";
import { handler as closeReg } from "../features/draw/closeRegistration";
import { handler as draw } from "../features/draw/draw";
import { handler as reveal } from "../features/participant/reveal";

const ORG = "org";
const call = async (h: Handler, userId: string, params: Record<string, string> = {}, body?: unknown) =>
  (await h({ userId, params, body })).body as any;
const fails = async (p: Promise<unknown>, code: string) => {
  try { await p; } catch (e) { expect(e).toBeInstanceOf(AppError); expect((e as AppError).code).toBe(code); return; }
  throw new Error("expected failure " + code);
};
const ready = (n: string): Profile => ({ ...emptyProfile(n), spendMin: 400, spendMax: 700, surpriseMe: true,
  questionnaire: { happy: "a", wanted: "b", appreciate: "c" } });
let eventId = "";
async function setup() {
  setStore(new MemoryStore());
  eventId = (await call(createEvent, ORG, {}, { name: "Office", minBudget: 300, maxBudget: 1000, registrationClosesOn: "2026-12-20",
    drawDate: "2026-12-21", deliveryDeadline: "2026-12-24", revealDate: "2026-12-25", organizerPlays: false })).eventId;
  for (const u of ["u1", "u2", "u3", "u4"]) {
    const { inviteCode } = await call(createInvitation, ORG, { eventId }, { label: "Name " + u });
    await call(join, u, { eventId }, { inviteCode, displayName: "Person " + u, city: "Pune" });
    await call(putProfile, u, { eventId }, ready("Person " + u));
  }
  await call(closeReg, ORG, { eventId });
  await call(draw, ORG, { eventId });
}
beforeEach(() => { setNow(undefined); });

describe("delete event", () => {
  it("only the organizer can delete, and everything is removed", async () => {
    await setup();
    await fails(call(deleteEvent, "u1", { eventId }), "FORBIDDEN");
    expect((await call(deleteEvent, ORG, { eventId })).ok).toBe(true);
    for (const u of [ORG, "u1", "u2"]) await fails(call(getEvent, u, { eventId }), "NOT_FOUND");
    expect((await call(listEvents, "u1")).events).toHaveLength(0);
    expect(await getStore().query(eventPk(eventId))).toHaveLength(0);
    expect(await getStore().query(userPk("u1"))).toHaveLength(0);
  });
});

describe("delete my data", () => {
  it("erases personal data, starts recovery if the person was drawn, and removes the event from their list", async () => {
    await setup();
    expect((await call(deleteMe, "u2", { eventId })).ok).toBe(true);
    const members = (await call(listMembers, ORG, { eventId })).members;
    const gone = members.find((m: any) => m.userId === "u2");
    expect(gone).toMatchObject({ displayName: "Deleted participant", status: "WITHDRAWN" });
    expect((await call(getEvent, ORG, { eventId })).status).toBe("RECOVERY_PENDING");
    expect((await call(listEvents, "u2")).events).toHaveLength(0);
    await fails(call(getProfile, "u2", { eventId }), "NOT_FOUND");
    const stored = await getStore().get<any>(eventPk(eventId), "MEMBER#u2");
    expect(JSON.stringify(stored)).not.toMatch(/Person u2|Pune|books|handmade/);
  });
  it("the organizer must delete the event instead", async () => {
    await setup();
    await fails(call(deleteMe, ORG, { eventId }), "INVALID_STATE");
  });
});

describe("retention", () => {
  it("private items expire 30 days after the reveal; event setup stays", async () => {
    await setup();
    const t = new Date("2026-12-25T06:00:00Z");
    setNow(() => t);
    await call(reveal, ORG, { eventId });
    const expected = Math.floor(t.getTime() / 1000) + 30 * 86400;
    const items = await getStore().query<any>(eventPk(eventId));
    const meta = items.find((i) => i.sk === META);
    expect(meta.expiresAt).toBeUndefined();
    const priv = items.filter((i) => i.sk !== META);
    expect(priv.length).toBeGreaterThan(8);
    expect(priv.every((i) => i.expiresAt === expected)).toBe(true);
    expect(priv.some((i) => String(i.sk).startsWith("MEMBER#"))).toBe(true);
    expect(priv.some((i) => String(i.sk).startsWith("ASSIGN#"))).toBe(true);
  });
});
