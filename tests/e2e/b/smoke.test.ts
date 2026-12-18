// OWNER: Part B. End-to-end smoke test on the deployed API with synthetic accounts.
// Run: set API_URL, USER_POOL_CLIENT_ID, TEST_USER_PASSWORD, then `npm run e2e -w @santashift/e2e`.
import { beforeAll, describe, expect, it } from "vitest";
import { emptyProfile } from "@santashift/contracts";
import { api, enabled, signIn, type Who } from "../helpers";

const profile = (name: string) => ({ ...emptyProfile(name), spendMin: 400, spendMax: 700, surpriseMe: true,
  questionnaire: { happy: "books", wanted: "a lamp", appreciate: "handmade" } });

describe.skipIf(!enabled)("B: deployed API flow", () => {
  const names = ["Asha", "Bhavya", "Chetan", "Divya"];
  const users: Record<string, Who> = {};
  let stranger: Who;
  let eventId = "";

  beforeAll(async () => {
    for (const n of names) users[n] = await signIn(n);
    stranger = await signIn("Esha");
    const r = await api(users.Asha!, "POST", "/events", { name: "E2E smoke", minBudget: 300, maxBudget: 1000,
      registrationClosesOn: "2026-12-18", drawDate: "2026-12-18", deliveryDeadline: "2026-12-19", revealDate: "2026-12-20", organizerPlays: true });
    expect(r.status).toBe(201);
    eventId = r.json.eventId;
    for (const n of names.slice(1)) {
      const inv = await api(users.Asha!, "POST", `/events/${eventId}/invitations`, { label: n });
      expect((await api(users[n]!, "POST", `/events/${eventId}/join`, { inviteCode: inv.json.inviteCode, displayName: n })).status).toBe(200);
    }
    for (const n of names) {
      const v = await api(users[n]!, "PUT", `/events/${eventId}/me/profile`, profile(n));
      expect(v.json.status).toBe("READY");
    }
  });

  it("rejects requests without a token", async () => {
    expect((await api(null, "GET", "/events")).status).toBe(401);
  });
  it("hides the event from someone who is not part of it", async () => {
    expect((await api(stranger, "GET", `/events/${eventId}`)).status).toBe(404);
    expect((await api(stranger, "GET", `/events/${eventId}/my-assignment`)).status).toBe(404);
  });
  it("non-organizers cannot draw", async () => {
    expect((await api(users.Bhavya!, "POST", `/events/${eventId}/draw`)).status).toBe(403);
  });
  it("draws once, and each person sees only their own recipient", async () => {
    expect((await api(users.Asha!, "POST", `/events/${eventId}/close-registration`)).status).toBe(200);
    const d = await api(users.Asha!, "POST", `/events/${eventId}/draw`);
    expect(d.status).toBe(200);
    expect((await api(users.Asha!, "POST", `/events/${eventId}/draw`)).json.drawVersion).toBe(d.json.drawVersion);
    const seen: string[] = [];
    for (const n of names) {
      const a = await api(users[n]!, "GET", `/events/${eventId}/my-assignment`);
      expect(a.status).toBe(200);
      expect(JSON.stringify(a.json)).not.toMatch(/spendMin|spendMax|excludes|nominates|giverId|recipientId/);
      expect(a.json.recipient.displayName).not.toBe(n);
      seen.push(a.json.recipient.displayName);
    }
    expect(new Set(seen).size).toBe(names.length);
  });
  it("the organizer summary contains counts only", async () => {
    const s = await api(users.Asha!, "GET", `/events/${eventId}/organizer-summary`);
    expect(s.status).toBe(200);
    expect(s.json.ready).toBe(4);
    expect(JSON.stringify(s.json)).not.toMatch(/Bhavya|Chetan|Divya|recipient|giver/);
    expect((await api(users.Bhavya!, "GET", `/events/${eventId}/organizer-summary`)).status).toBe(403);
  });
});
