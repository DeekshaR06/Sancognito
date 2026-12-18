// Withdrawal, Santa Rescue and reveal, tested with the REAL matching engine and an in-memory database.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { emptyProfile, type Profile } from "@santashift/contracts";
import { MemoryStore } from "./memoryStore";
import { getStore, setStore } from "./store";
import { setNow } from "./clock";
import { AppError } from "./errors";
import { eventPk, assignPrefix } from "./keys";
import type { AssignmentItem } from "./models";
import type { Handler } from "./types";
import { handler as createEvent } from "../features/events/createEvent";
import { handler as getEvent } from "../features/events/getEvent";
import { handler as closeEvent } from "../features/events/closeEvent";
import { handler as createInvitation } from "../features/invitations/createInvitation";
import { handler as join } from "../features/invitations/join";
import { handler as putProfile } from "../features/profile/putProfile";
import { handler as listMembers } from "../features/profile/listMembers";
import { handler as closeReg } from "../features/draw/closeRegistration";
import { handler as draw } from "../features/draw/draw";
import { handler as withdraw } from "../features/recovery/withdraw";
import { handler as removeParticipant } from "../features/recovery/removeParticipant";
import { handler as recPreview } from "../features/recovery/recoveryPreview";
import { handler as recCommit } from "../features/recovery/recoveryCommit";
import { handler as recCancel } from "../features/recovery/recoveryCancel";
import { handler as myAssignment } from "../features/participant/myAssignment";
import { handler as giftStatus } from "../features/participant/updateGiftStatus";
import { handler as reveal } from "../features/participant/reveal";
import { handler as myReveal } from "../features/participant/myReveal";
import { handler as notifications } from "../features/participant/notifications";
import { handler as santaView } from "../features/participant/santaView";

const ORG = "org", STRANGER = "zz";
const call = async (h: Handler, userId: string, params: Record<string, string> = {}, body?: unknown) =>
  (await h({ userId, params, body })).body as any;
const fails = async (p: Promise<unknown>, code: string) => {
  try { await p; } catch (e) { expect(e).toBeInstanceOf(AppError); expect((e as AppError).code).toBe(code); return; }
  throw new Error("expected failure " + code);
};
const eventBody = (organizerPlays = false) => ({ name: "Office", minBudget: 300, maxBudget: 1000, registrationClosesOn: "2026-12-20",
  drawDate: "2026-12-21", deliveryDeadline: "2026-12-24", revealDate: "2026-12-25", organizerPlays });
const ready = (name: string): Profile => ({ ...emptyProfile(name), spendMin: 400, spendMax: 700, surpriseMe: true,
  questionnaire: { happy: "books", wanted: "a lamp", appreciate: "handmade" }, dream: ["a trip"] });

let eventId = "";
const nm = (u: string) => "Person " + u;
const joinAs = async (uid: string, profile = true, org = ORG, ev = eventId) => {
  const { inviteCode } = await call(createInvitation, org, { eventId: ev }, { label: nm(uid) });
  await call(join, uid, { eventId: ev }, { inviteCode, displayName: nm(uid), city: "Pune" });
  if (profile) await call(putProfile, uid, { eventId: ev }, ready(nm(uid)));
};
const versionItems = (v: number, ev = eventId) => getStore().query<AssignmentItem>(eventPk(ev), assignPrefix(v));
const giverOf = async (recipient: string, v = 1) => (await versionItems(v)).find((a) => a.recipientId === recipient)!.giverId;
const recipientOf = async (giver: string, v = 1) => (await versionItems(v)).find((a) => a.giverId === giver)!.recipientId;
const U = ["u1", "u2", "u3", "u4", "u5", "u6"];

async function drawnEvent(users = U) {
  eventId = (await call(createEvent, ORG, {}, eventBody())).eventId;
  for (const u of users) await joinAs(u);
  await call(closeReg, ORG, { eventId });
  await call(draw, ORG, { eventId });
}

beforeEach(() => { setStore(new MemoryStore()); setNow(undefined); });
afterEach(() => setNow(undefined));

describe("withdrawal", () => {
  it("after the draw it starts recovery, keeps the old draw, and removes the person's access", async () => {
    await drawnEvent();
    const before = JSON.stringify(await versionItems(1));
    expect((await call(withdraw, "u3", { eventId })).status).toBe("RECOVERY_PENDING");
    expect(JSON.stringify(await versionItems(1))).toBe(before);
    expect((await call(getEvent, ORG, { eventId })).status).toBe("RECOVERY_PENDING");
    await fails(call(myAssignment, "u3", { eventId }), "NOT_FOUND");
    const forOrganizer = (await call(listMembers, ORG, { eventId })).members.find((m: any) => m.userId === "u3");
    expect(forOrganizer.status).toBe("WITHDRAWN");
    expect((await call(listMembers, "u1", { eventId })).members.some((m: any) => m.userId === "u3")).toBe(false);
  });
  it("before the draw it only marks the person inactive, and they are left out of the draw", async () => {
    eventId = (await call(createEvent, ORG, {}, eventBody())).eventId;
    for (const u of ["u1", "u2", "u3", "u4"]) await joinAs(u);
    expect((await call(withdraw, "u2", { eventId })).status).toBe("REGISTRATION_OPEN");
    await call(closeReg, ORG, { eventId });
    await call(draw, ORG, { eventId });
    const items = await versionItems(1);
    expect(items).toHaveLength(3);
    expect(items.some((a) => a.giverId === "u2" || a.recipientId === "u2")).toBe(false);
  });
  it("someone who was never in the draw can leave without triggering recovery", async () => {
    eventId = (await call(createEvent, ORG, {}, eventBody())).eventId;
    for (const u of ["u1", "u2", "u3"]) await joinAs(u);
    await joinAs("late", false);
    await call(closeReg, ORG, { eventId });
    await call(draw, ORG, { eventId });
    expect((await call(withdraw, "late", { eventId })).status).toBe("DRAWN");
  });
  it("the organizer cannot leave after the draw", async () => {
    eventId = (await call(createEvent, ORG, {}, eventBody(true))).eventId;
    await call(putProfile, ORG, { eventId }, ready("Org"));
    for (const u of ["u1", "u2", "u3"]) await joinAs(u);
    await call(closeReg, ORG, { eventId });
    await call(draw, ORG, { eventId });
    await fails(call(withdraw, ORG, { eventId }), "INVALID_STATE");
    await fails(call(removeParticipant, ORG, { eventId, userId: ORG }), "INVALID_STATE");
  });
  it("the organizer can remove someone, others cannot", async () => {
    await drawnEvent();
    await fails(call(removeParticipant, "u1", { eventId, userId: "u2" }), "FORBIDDEN");
    await fails(call(removeParticipant, ORG, { eventId, userId: "nobody" }), "NOT_FOUND");
    expect((await call(removeParticipant, ORG, { eventId, userId: "u2" })).status).toBe("RECOVERY_PENDING");
    await fails(call(removeParticipant, ORG, { eventId, userId: "u2" }), "INVALID_STATE");
  });
});

describe("Santa Rescue", () => {
  it("only the organizer can preview, confirm or cancel (a withdrawn person cannot)", async () => {
    await drawnEvent();
    await call(withdraw, "u3", { eventId });
    for (const who of ["u1", "u3", STRANGER]) {
      await fails(call(recPreview, who, { eventId }), who === STRANGER ? "NOT_FOUND" : "FORBIDDEN");
      await fails(call(recCommit, who, { eventId }, { previewId: "x" }), who === STRANGER ? "NOT_FOUND" : "FORBIDDEN");
      await fails(call(recCancel, who, { eventId }), who === STRANGER ? "NOT_FOUND" : "FORBIDDEN");
    }
  });
  it("preview shows counts only and flags an affected purchase", async () => {
    await drawnEvent();
    const r = await recipientOf("u1");
    await call(giftStatus, "u1", { eventId }, { giftStatus: "PURCHASED" });
    await call(withdraw, r, { eventId });
    const p = await call(recPreview, ORG, { eventId });
    expect(p.feasible).toBe(true);
    expect(p.preserved + p.changed).toBe(5);
    expect(p.purchasedAffected).toBe(1);
    expect(p.shippedAffected).toBe(0);
    expect(Object.keys(p).sort()).toEqual(["changed", "expiresAt", "feasible", "preserved", "previewId", "purchasedAffected", "shippedAffected"]);
    expect(JSON.stringify(p)).not.toMatch(/u[1-6]|giver|recipient/);
  });
  it("confirming publishes a new version, keeps the old one, keeps shipped pairs, and notifies privately", async () => {
    await drawnEvent();
    const gone = "u3";
    const x = U.find((u) => u !== gone)!; // a giver we ask to ship
    // choose a giver whose pair does not involve the leaver
    const shipper = (await versionItems(1)).find((a) => a.giverId !== gone && a.recipientId !== gone)!.giverId;
    const shipRecipient = await recipientOf(shipper);
    await call(giftStatus, shipper, { eventId }, { giftStatus: "PURCHASED" });
    await call(giftStatus, shipper, { eventId }, { giftStatus: "SHIPPED" });
    const oldGiverOfGone = await giverOf(gone);
    await call(withdraw, gone, { eventId });
    const p = await call(recPreview, ORG, { eventId });
    expect((await call(recCommit, ORG, { eventId }, { previewId: p.previewId })).drawVersion).toBe(2);

    expect((await call(getEvent, ORG, { eventId })).status).toBe("DRAWN");
    expect(await versionItems(1)).toHaveLength(6);          // old version untouched
    const v2 = await versionItems(2);
    expect(v2).toHaveLength(5);
    expect(new Set(v2.map((a) => a.giverId))).toEqual(new Set(U.filter((u) => u !== gone)));
    expect(new Set(v2.map((a) => a.recipientId))).toEqual(new Set(U.filter((u) => u !== gone)));
    expect(v2.find((a) => a.giverId === shipper)).toMatchObject({ recipientId: shipRecipient, giftStatus: "SHIPPED" });
    expect(v2.filter((a) => a.giftStatus !== "ASSIGNED" && a.giverId !== shipper)).toHaveLength(0);

    // the person who was giving to the leaver is told, privately and without names
    const mine = (await call(notifications, oldGiverOfGone, { eventId })).notifications;
    expect(mine.length).toBe(1);
    expect(mine[0].message).not.toMatch(/Person|u[1-6]/);
    // unchanged givers get no notice, and nobody sees another person's notices
    for (const u of U.filter((v) => v !== gone)) {
      const n = (await call(notifications, u, { eventId })).notifications;
      const changed = v2.find((a) => a.giverId === u)!.recipientId !== (await versionItems(1)).find((a) => a.giverId === u)!.recipientId;
      expect(n.length).toBe(changed ? 1 : 0);
    }
    expect(x).toBeTruthy();
  });
  it("cancelling keeps the previous draw and the preview can no longer be confirmed", async () => {
    await drawnEvent();
    await call(withdraw, "u3", { eventId });
    const before = JSON.stringify(await versionItems(1));
    const p = await call(recPreview, ORG, { eventId });
    expect((await call(recCancel, ORG, { eventId })).ok).toBe(true);
    expect(JSON.stringify(await versionItems(1))).toBe(before);
    const ev = await call(getEvent, ORG, { eventId });
    expect(ev.status).toBe("RECOVERY_PENDING");
    expect(ev.drawVersion).toBe(1);
    await fails(call(recCommit, ORG, { eventId }, { previewId: p.previewId }), "STALE_PREVIEW");
  });
  it("a preview goes stale if someone else leaves or a gift status changes afterwards", async () => {
    await drawnEvent();
    await call(withdraw, "u3", { eventId });
    const p1 = await call(recPreview, ORG, { eventId });
    await call(withdraw, "u4", { eventId });
    await fails(call(recCommit, ORG, { eventId }, { previewId: p1.previewId }), "STALE_PREVIEW");
    const p2 = await call(recPreview, ORG, { eventId });
    const giver = U.find((u) => u !== "u3" && u !== "u4")!;
    await call(giftStatus, giver, { eventId }, { giftStatus: "PURCHASED" });
    await fails(call(recCommit, ORG, { eventId }, { previewId: p2.previewId }), "STALE_PREVIEW");
    const p3 = await call(recPreview, ORG, { eventId });
    expect((await call(recCommit, ORG, { eventId }, { previewId: p3.previewId })).drawVersion).toBe(2);
    await fails(call(recCommit, ORG, { eventId }, { previewId: p3.previewId }), "INVALID_STATE"); // no second publish
  });
  it("an expired preview cannot be confirmed", async () => {
    await drawnEvent();
    await call(withdraw, "u3", { eventId });
    const p = await call(recPreview, ORG, { eventId });
    setNow(() => new Date(Date.now() + 31 * 60_000));
    await fails(call(recCommit, ORG, { eventId }, { previewId: p.previewId }), "STALE_PREVIEW");
  });
  it("an impossible recovery publishes nothing, keeps the old draw, and the organizer can close the exchange", async () => {
    await drawnEvent(["u1", "u2", "u3"]);
    const before = JSON.stringify(await versionItems(1));
    await call(withdraw, "u1", { eventId });
    const p = await call(recPreview, ORG, { eventId });
    expect(p).toMatchObject({ feasible: false, reason: "TOO_FEW", previewId: "" });
    await fails(call(recCommit, ORG, { eventId }, { previewId: p.previewId }), "STALE_PREVIEW");
    expect(JSON.stringify(await versionItems(1))).toBe(before);
    expect(await versionItems(2)).toHaveLength(0);
    expect((await call(closeEvent, ORG, { eventId })).status).toBe("CANCELLED");
  });
  it("a replacement can join during recovery and receives an assignment", async () => {
    await drawnEvent();
    await call(withdraw, "u3", { eventId });
    await joinAs("new1");
    const p = await call(recPreview, ORG, { eventId });
    expect(p.feasible).toBe(true);
    await call(recCommit, ORG, { eventId }, { previewId: p.previewId });
    const v2 = await versionItems(2);
    expect(v2).toHaveLength(6);
    expect(v2.some((a) => a.giverId === "new1")).toBe(true);
    const n = (await call(notifications, "new1", { eventId })).notifications;
    expect(n[0].type).toBe("NEW_ASSIGNMENT");
  });
});

describe("reveal", () => {
  it("is blocked before the date, for non-owners, before a draw and during recovery", async () => {
    eventId = (await call(createEvent, ORG, {}, eventBody())).eventId;
    await fails(call(reveal, ORG, { eventId }), "INVALID_STATE"); // no draw yet
    for (const u of U) await joinAs(u);
    await call(closeReg, ORG, { eventId });
    await call(draw, ORG, { eventId });
    setNow(() => new Date("2026-12-24T18:29:00Z")); // still 24 Dec in India
    await fails(call(reveal, ORG, { eventId }), "INVALID_STATE");
    await fails(call(myReveal, "u1", { eventId }), "FORBIDDEN");
    setNow(() => new Date("2026-12-24T18:30:00Z")); // 25 Dec 00:00 in India
    await fails(call(reveal, "u1", { eventId }), "FORBIDDEN");
    await call(withdraw, "u3", { eventId });
    await fails(call(reveal, ORG, { eventId }), "INVALID_STATE"); // recovery pending
  });
  it("happens once, and each person then sees only their own Santa", async () => {
    await drawnEvent();
    setNow(() => new Date("2026-12-25T06:00:00Z"));
    const ev = await call(reveal, ORG, { eventId });
    expect(ev).toMatchObject({ status: "COMPLETED", revealStatus: "REVEALED" });
    expect(typeof ev.revealedAt).toBe("string");
    await fails(call(reveal, ORG, { eventId }), "INVALID_STATE");
    for (const u of U) {
      const r = await call(myReveal, u, { eventId });
      expect(r.santa.displayName).toBe(nm(await giverOf(u)));
      expect(Object.keys(r)).toEqual(["santa"]);
    }
    await fails(call(myReveal, STRANGER, { eventId }), "NOT_FOUND");
    await fails(call(withdraw, "u1", { eventId }), "INVALID_STATE");
    await fails(call(giftStatus, "u1", { eventId }, { giftStatus: "PURCHASED" }), "INVALID_STATE");
  });
});

describe("notifications and Santa view", () => {
  it("strangers cannot read notifications", async () => {
    await drawnEvent();
    await fails(call(notifications, STRANGER, { eventId }), "NOT_FOUND");
  });
  it("the preview of what my Santa sees matches what my Santa actually sees", async () => {
    await drawnEvent();
    const santa = await giverOf("u1");
    const theirView = (await call(myAssignment, santa, { eventId })).recipient;
    const preview = await call(santaView, "u1", { eventId });
    expect(JSON.stringify(preview)).toBe(JSON.stringify(theirView));
    expect(JSON.stringify(preview)).not.toMatch(/spendMin|spendMax|excludes|nominates/);
  });
});
