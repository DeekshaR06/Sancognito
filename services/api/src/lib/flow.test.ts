import { beforeEach, describe, expect, it } from "vitest";
import { emptyProfile, type Profile } from "@santashift/contracts";
import { MemoryStore } from "./memoryStore";
import { setStore } from "./store";
import { AppError } from "./errors";
import type { Handler } from "./types";
import { handler as createEvent } from "../features/events/createEvent";
import { handler as listEvents } from "../features/events/listEvents";
import { handler as getEvent } from "../features/events/getEvent";
import { handler as createInvitation } from "../features/invitations/createInvitation";
import { handler as listInvitations } from "../features/invitations/listInvitations";
import { handler as resend } from "../features/invitations/resendInvitation";
import { handler as join } from "../features/invitations/join";
import { handler as decline } from "../features/invitations/decline";
import { handler as getProfile } from "../features/profile/getProfile";
import { handler as putProfile } from "../features/profile/putProfile";
import { handler as listMembers } from "../features/profile/listMembers";

const ORG = "user-org", A = "user-a", B = "user-b", STRANGER = "user-x";
const call = async (h: Handler, userId: string, params: Record<string, string> = {}, body?: unknown) =>
  (await h({ userId, params, body })).body as any;
const fails = async (p: Promise<unknown>, code: string) => {
  try { await p; } catch (e) { expect(e).toBeInstanceOf(AppError); expect((e as AppError).code).toBe(code); return; }
  throw new Error("expected failure " + code);
};
const eventBody = { name: "Office", minBudget: 300, maxBudget: 1000, registrationClosesOn: "2026-12-20",
  drawDate: "2026-12-21", deliveryDeadline: "2026-12-24", revealDate: "2026-12-25", organizerPlays: true };
const goodProfile = (name: string, extra: Partial<Profile> = {}): Profile => ({
  ...emptyProfile(name), spendMin: 400, spendMax: 700, surpriseMe: true,
  questionnaire: { happy: "books", wanted: "a lamp", appreciate: "handmade" }, ...extra });

let eventId = "";
beforeEach(async () => {
  setStore(new MemoryStore());
  eventId = (await call(createEvent, ORG, {}, eventBody)).eventId;
});

describe("events", () => {
  it("creates and lists an event for the organizer only", async () => {
    expect((await call(listEvents, ORG)).events).toHaveLength(1);
    expect((await call(listEvents, STRANGER)).events).toHaveLength(0);
    expect((await call(getEvent, ORG, { eventId })).isOrganizer).toBe(true);
    await fails(call(getEvent, STRANGER, { eventId }), "NOT_FOUND");
  });
  it("rejects invalid input", async () => {
    await fails(call(createEvent, ORG, {}, { ...eventBody, minBudget: 5000 }), "VALIDATION");
  });
});

describe("invitations and joining", () => {
  const invite = async (label = "Asha") => call(createInvitation, ORG, { eventId }, { label });
  it("only the organizer can invite", async () => {
    await fails(call(createInvitation, A, { eventId }, { label: "x" }), "NOT_FOUND");
  });
  it("accepts a valid code once and rejects reuse or a wrong code", async () => {
    const { inviteCode } = await invite();
    expect((await call(join, A, { eventId }, { inviteCode, displayName: "Asha" })).status).toBe("ACCEPTED");
    await fails(call(join, B, { eventId }, { inviteCode, displayName: "Bo" }), "INVALID_INVITE");
    await fails(call(join, B, { eventId }, { inviteCode: "wrongwrongwrong", displayName: "Bo" }), "INVALID_INVITE");
  });
  it("resend replaces the old code", async () => {
    const { inviteId, inviteCode } = await invite();
    const fresh = (await call(resend, ORG, { eventId, inviteId })).inviteCode;
    await fails(call(join, A, { eventId }, { inviteCode, displayName: "Asha" }), "INVALID_INVITE");
    expect((await call(join, A, { eventId }, { inviteCode: fresh, displayName: "Asha" })).status).toBe("ACCEPTED");
  });
  it("decline marks the invitation declined and kills the link", async () => {
    const { inviteCode } = await invite();
    expect((await call(decline, A, { eventId }, { inviteCode })).status).toBe("DECLINED");
    await fails(call(join, A, { eventId }, { inviteCode, displayName: "Asha" }), "INVALID_INVITE");
    const list = (await call(listInvitations, ORG, { eventId })).invitations;
    expect(list[0].status).toBe("DECLINED");
  });
  it("organizer sees readiness without codes or user ids", async () => {
    const { inviteCode } = await invite();
    await call(join, A, { eventId }, { inviteCode, displayName: "Asha" });
    await call(putProfile, A, { eventId }, goodProfile("Asha"));
    const list = (await call(listInvitations, ORG, { eventId })).invitations;
    expect(list[0].status).toBe("READY");
    expect(JSON.stringify(list)).not.toMatch(/codeHash|inviteCode|user-a/);
  });
});

describe("profiles and readiness", () => {
  const joinAs = async (uid: string, name: string) => {
    const { inviteCode } = await call(createInvitation, ORG, { eventId }, { label: name });
    await call(join, uid, { eventId }, { inviteCode, displayName: name });
  };
  it("is PROFILE_INCOMPLETE until mandatory parts are filled, then READY", async () => {
    await joinAs(A, "Asha");
    const first = await call(putProfile, A, { eventId }, { ...emptyProfile("Asha"), spendMin: 400, spendMax: 700 });
    expect(first.status).toBe("PROFILE_INCOMPLETE");
    expect(first.missing).toContain("wishlist");
    expect((await call(putProfile, A, { eventId }, goodProfile("Asha"))).status).toBe("READY");
    expect((await call(getProfile, A, { eventId })).status).toBe("READY");
  });
  it("validates exclusions against event members and blocks self", async () => {
    await joinAs(A, "Asha"); await joinAs(B, "Bo");
    await fails(call(putProfile, A, { eventId }, goodProfile("Asha", { excludes: ["ghost"] })), "VALIDATION");
    await fails(call(putProfile, A, { eventId }, goodProfile("Asha", { excludes: [A] })), "VALIDATION");
    expect((await call(putProfile, A, { eventId }, goodProfile("Asha", { excludes: [B] }))).status).toBe("READY");
  });
  it("members list never exposes private profile data", async () => {
    await joinAs(A, "Asha"); await joinAs(B, "Bo");
    await call(putProfile, A, { eventId }, goodProfile("Asha", { excludes: [B], nominates: [B] }));
    for (const viewer of [ORG, A, B]) {
      const json = JSON.stringify(await call(listMembers, viewer, { eventId }));
      expect(json).not.toMatch(/spendMin|spendMax|excludes|nominates|questionnaire|practical/);
    }
  });
  it("a stranger cannot read profiles or members", async () => {
    await fails(call(getProfile, STRANGER, { eventId }), "NOT_FOUND");
    await fails(call(listMembers, STRANGER, { eventId }), "NOT_FOUND");
  });
  it("a non-playing organizer has no profile", async () => {
    const e2 = (await call(createEvent, ORG, {}, { ...eventBody, organizerPlays: false })).eventId;
    await fails(call(getProfile, ORG, { eventId: e2 }), "NOT_FOUND");
  });
});
