import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyProfile, type Profile } from "@santashift/contracts";

// The real matching package is Part C's. Here it is replaced by a simple rotation so the
// backend logic (authorization, storage, versions, privacy) is tested on its own.
vi.mock("@santashift/matching", () => ({
  checkFeasibility: (i: { people: unknown[] }) => i.people.length < 3 ? { feasible: false, reason: "TOO_FEW" } : { feasible: true },
  generateDraw: (i: { people: { id: string }[] }) => {
    if (i.people.length < 3) return { ok: false, reason: "TOO_FEW" };
    if ((globalThis as { __noMatch?: boolean }).__noMatch) return { ok: false, reason: "NO_VALID_MATCHING" };
    const ids = i.people.map((p) => p.id).sort();
    return { ok: true, assignments: ids.map((g, n) => ({ giverId: g, recipientId: ids[(n + 1) % ids.length]! })) };
  },
  validateAssignment: () => ({ valid: true, errors: [] }),
}));

import { MemoryStore } from "./memoryStore";
import { setStore } from "./store";
import { AppError } from "./errors";
import type { Handler } from "./types";
import { eventPk } from "./keys";
import { getStore } from "./store";
import { handler as createEvent } from "../features/events/createEvent";
import { handler as createInvitation } from "../features/invitations/createInvitation";
import { handler as join } from "../features/invitations/join";
import { handler as putProfile } from "../features/profile/putProfile";
import { handler as closeReg } from "../features/draw/closeRegistration";
import { handler as drawPreview } from "../features/draw/drawPreview";
import { handler as draw } from "../features/draw/draw";
import { handler as myAssignment } from "../features/participant/myAssignment";
import { handler as giftStatus } from "../features/participant/updateGiftStatus";
import { handler as summary } from "../features/participant/organizerSummary";

const ORG = "org", U = ["u1", "u2", "u3"], INCOMPLETE = "u4", STRANGER = "zz";
const call = async (h: Handler, userId: string, params: Record<string, string> = {}, body?: unknown) =>
  (await h({ userId, params, body })).body as any;
const fails = async (p: Promise<unknown>, code: string) => {
  try { await p; } catch (e) { expect(e).toBeInstanceOf(AppError); expect((e as AppError).code).toBe(code); return; }
  throw new Error("expected failure " + code);
};
const eventBody = { name: "Office", minBudget: 300, maxBudget: 1000, registrationClosesOn: "2026-12-20",
  drawDate: "2026-12-21", deliveryDeadline: "2026-12-24", revealDate: "2026-12-25", organizerPlays: false };
const ready = (name: string, extra: Partial<Profile> = {}): Profile => ({
  ...emptyProfile(name), spendMin: 400, spendMax: 700, surpriseMe: true,
  questionnaire: { happy: "books", wanted: "a lamp", appreciate: "handmade" }, dream: ["a trip"],
  shareWithSanta: { city: true, questionnaire: true, dream: true }, ...extra });

let eventId = "";
const joinAs = async (uid: string, name: string, profile?: Profile) => {
  const { inviteCode } = await call(createInvitation, ORG, { eventId }, { label: name });
  await call(join, uid, { eventId }, { inviteCode, displayName: name, city: "Pune" });
  if (profile) await call(putProfile, uid, { eventId }, { ...profile, city: "Pune" });
};
const assignmentCount = async () => (await getStore().query(eventPk(eventId), "ASSIGN#")).length;

beforeEach(async () => {
  (globalThis as { __noMatch?: boolean }).__noMatch = false;
  setStore(new MemoryStore());
  eventId = (await call(createEvent, ORG, {}, eventBody)).eventId;
  for (const u of U) await joinAs(u, "Person " + u, ready("Person " + u));
  await joinAs(INCOMPLETE, "Late Lee"); // accepted, profile never completed
});

describe("close registration and preview", () => {
  it("only the organizer can close, and only once", async () => {
    await fails(call(closeReg, "u1", { eventId }), "FORBIDDEN");
    expect((await call(closeReg, ORG, { eventId })).status).toBe("REGISTRATION_CLOSED");
    await fails(call(closeReg, ORG, { eventId }), "INVALID_STATE");
  });
  it("preview reports counts and nothing private", async () => {
    const p = await call(drawPreview, ORG, { eventId });
    expect(p).toEqual({ feasible: true, readyCount: 3, notReadyCount: 1 });
    await fails(call(drawPreview, "u1", { eventId }), "FORBIDDEN");
  });
});

describe("draw", () => {
  it("must be closed first, and organizer only", async () => {
    await fails(call(draw, ORG, { eventId }), "INVALID_STATE");
    await call(closeReg, ORG, { eventId });
    await fails(call(draw, "u1", { eventId }), "FORBIDDEN");
  });
  it("draws READY people only; everyone gives and receives once; incomplete person is left out", async () => {
    await call(closeReg, ORG, { eventId });
    expect((await call(draw, ORG, { eventId })).drawVersion).toBe(1);
    const items = await getStore().query<any>(eventPk(eventId), "ASSIGN#");
    expect(items).toHaveLength(3);
    expect(new Set(items.map((i) => i.giverId))).toEqual(new Set(U));
    expect(new Set(items.map((i) => i.recipientId))).toEqual(new Set(U));
    expect(items.every((i) => i.giverId !== i.recipientId)).toBe(true);
    await fails(call(myAssignment, INCOMPLETE, { eventId }), "NOT_FOUND");
  });
  it("a repeated request does not create a second draw", async () => {
    await call(closeReg, ORG, { eventId });
    await call(draw, ORG, { eventId });
    const again = await call(draw, ORG, { eventId });
    expect(again.drawVersion).toBe(1);
    expect(await assignmentCount()).toBe(3);
  });
  it("an impossible draw publishes nothing and leaves the event unchanged", async () => {
    await call(closeReg, ORG, { eventId });
    (globalThis as { __noMatch?: boolean }).__noMatch = true;
    await fails(call(draw, ORG, { eventId }), "NO_VALID_MATCHING");
    expect(await assignmentCount()).toBe(0);
    expect((await call(summary, ORG, { eventId })).status).toBe("REGISTRATION_CLOSED");
  });
});

describe("assignments and privacy", () => {
  beforeEach(async () => { await call(closeReg, ORG, { eventId }); await call(draw, ORG, { eventId }); });

  it("each person sees only their own recipient, with no ids or budgets", async () => {
    const a = await call(myAssignment, "u1", { eventId });
    expect(a.giftStatus).toBe("ASSIGNED");
    expect(a.recipient.displayName).toMatch(/^Person u/);
    expect(JSON.stringify(a)).not.toMatch(/recipientId|giverId|spendMin|spendMax|excludes|nominates|"u[0-9]"/);
  });
  it("respects what the recipient chose to share", async () => {
    const items = await getStore().query<any>(eventPk(eventId), "ASSIGN#");
    const giver = items.find((i) => i.recipientId === "u2").giverId as string;
    // u2 stops sharing city and dream gifts (profiles stay editable only before the draw, so edit storage directly)
    const store = getStore();
    const m = (await store.get<any>(eventPk(eventId), "MEMBER#u2"))!;
    m.profile.shareWithSanta = { city: false, questionnaire: false, dream: false };
    await store.transact([{ type: "put", item: m }]);
    const a = await call(myAssignment, giver, { eventId });
    expect(a.recipient.city).toBeUndefined();
    expect(a.recipient.questionnaire).toBeUndefined();
    expect(a.recipient.dream).toBeUndefined();
  });
  it("strangers and a non-playing organizer cannot read assignments", async () => {
    await fails(call(myAssignment, STRANGER, { eventId }), "NOT_FOUND");
    await fails(call(myAssignment, ORG, { eventId }), "NOT_FOUND");
  });
  it("gift status moves one step forward only", async () => {
    expect((await call(giftStatus, "u1", { eventId }, { giftStatus: "PURCHASED" })).giftStatus).toBe("PURCHASED");
    await fails(call(giftStatus, "u1", { eventId }, { giftStatus: "DELIVERED" }), "INVALID_STATE");
    await fails(call(giftStatus, "u1", { eventId }, { giftStatus: "ASSIGNED" }), "INVALID_STATE");
    await fails(call(giftStatus, "u1", { eventId }, { giftStatus: "PURCHASED" }), "INVALID_STATE");
    expect((await call(myAssignment, "u1", { eventId })).giftStatus).toBe("PURCHASED");
    await fails(call(giftStatus, STRANGER, { eventId }, { giftStatus: "PURCHASED" }), "NOT_FOUND");
  });
  it("organizer summary is counts only", async () => {
    await call(giftStatus, "u1", { eventId }, { giftStatus: "PURCHASED" });
    const s = await call(summary, ORG, { eventId });
    expect(s.ready).toBe(3);
    expect(s.accepted).toBe(1);
    expect(s.gifts).toEqual({ assigned: 2, purchased: 1, shipped: 0, delivered: 0 });
    expect(JSON.stringify(s)).not.toMatch(/u1|u2|u3|recipient|giver/);
    await fails(call(summary, "u1", { eventId }), "FORBIDDEN");
  });
});
