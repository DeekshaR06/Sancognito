// OWNER: Part C. Live API tests for permissions, assignment privacy, gift status, recovery, and reveal.
// Run in PowerShell:
//   $env:API_URL="https://ef6qlbtvz9.execute-api.ap-south-1.amazonaws.com"
//   $env:USER_POOL_CLIENT_ID="52fto2e7eibbuo2shk26ivl8q2"
//   $env:TEST_USER_PASSWORD="<password>"
//   npm run e2e -w @santashift/e2e
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { emptyProfile } from "@santashift/contracts";
import { api, enabled, signIn, type Who } from "../helpers";

const PRIVATE_KEY_PATTERN = /spendMin|spendMax|excludes|nominates|giverId|recipientId|organizerId|inviteCode/;

function istDateOffset(days: number): string {
  const istMs = Date.now() + 5.5 * 3600 * 1000 + days * 86_400_000;
  return new Date(istMs).toISOString().slice(0, 10);
}

const makeProfile = (
  name: string,
  opts: { excludes?: string[]; nominates?: string[]; privateAll?: boolean } = {},
) => ({
  ...emptyProfile(name),
  city: opts.privateAll ? "HiddenCity" : "Bengaluru",
  spendMin: 400,
  spendMax: 700,
  surpriseMe: true,
  questionnaire: {
    happy: "books",
    wanted: "a desk lamp",
    appreciate: "handmade gifts",
    avoid: "scented candles",
  },
  dream: [opts.privateAll ? "secret-dream-guitar" : "vinyl record"],
  excludes: opts.excludes ?? [],
  nominates: opts.nominates ?? [],
  shareWithSanta: opts.privateAll
    ? { city: false, questionnaire: false, dream: false }
    : { city: true, questionnaire: true, dream: true },
});

describe.skipIf(!enabled)("C: deployed API permissions, privacy, gift status, recovery & reveal", () => {
  const names = ["Asha", "Bhavya", "Chetan", "Divya", "Esha"] as const;
  const users: Record<string, Who> = {};
  let stranger: Who;
  let futureEventId = "";
  let revealTodayEventId = "";

  async function setupDrawnEvent(
    participantNames: readonly string[],
    revealDate: string,
    label: string,
  ): Promise<string> {
    const today = istDateOffset(0);
    const created = await api(users.Asha!, "POST", "/events", {
      name: label,
      minBudget: 300,
      maxBudget: 1000,
      registrationClosesOn: today,
      drawDate: today,
      deliveryDeadline: today,
      revealDate,
      organizerPlays: true,
    });
    expect(created.status).toBe(201);
    const eventId = created.json.eventId as string;

    for (const n of participantNames.slice(1)) {
      const inv = await api(users.Asha!, "POST", `/events/${eventId}/invitations`, { label: n });
      expect(inv.status).toBe(201);
      const joined = await api(users[n]!, "POST", `/events/${eventId}/join`, {
        inviteCode: inv.json.inviteCode,
        displayName: n,
        city: n === "Divya" ? "HiddenCity" : "Bengaluru",
      });
      expect(joined.status).toBe(200);
    }

    for (const n of participantNames) {
      const p = makeProfile(n, {
        excludes: n === "Bhavya" && participantNames.includes("Esha") ? [users.Esha!.sub] : [],
        nominates: n === "Chetan" && participantNames.includes("Divya") ? [users.Divya!.sub] : [],
        privateAll: n === "Divya",
      });
      const updated = await api(users[n]!, "PUT", `/events/${eventId}/me/profile`, p);
      expect(updated.status).toBe(200);
      expect(updated.json.status).toBe("READY");
    }

    return eventId;
  }

  beforeAll(async () => {
    for (const n of names) users[n] = await signIn(n);
    stranger = await signIn("Farhan");

    futureEventId = await setupDrawnEvent(names, istDateOffset(2), "C E2E Future Reveal");
    revealTodayEventId = await setupDrawnEvent(["Asha", "Bhavya", "Chetan", "Divya"], istDateOffset(0), "C E2E Reveal Today");

    expect((await api(users.Asha!, "POST", `/events/${revealTodayEventId}/close-registration`)).status).toBe(200);
    expect((await api(users.Asha!, "POST", `/events/${revealTodayEventId}/draw`)).status).toBe(200);
  });

  afterAll(async () => {
    for (const id of [futureEventId, revealTodayEventId]) {
      if (id && users.Asha) {
        await api(users.Asha, "DELETE", `/events/${id}`).catch(() => undefined);
      }
    }
  });

  it("only the organizer can close registration, preview draw, and draw", async () => {
    expect((await api(users.Bhavya!, "POST", `/events/${futureEventId}/draw/preview`)).status).toBe(403);
    expect((await api(users.Bhavya!, "POST", `/events/${futureEventId}/close-registration`)).status).toBe(403);
    expect((await api(users.Bhavya!, "POST", `/events/${futureEventId}/draw`)).status).toBe(403);

    expect((await api(stranger, "POST", `/events/${futureEventId}/draw/preview`)).status).toBe(404);
    expect((await api(stranger, "POST", `/events/${futureEventId}/draw`)).status).toBe(404);

    const preview = await api(users.Asha!, "POST", `/events/${futureEventId}/draw/preview`);
    expect(preview.status).toBe(200);
    expect(preview.json.feasible).toBe(true);
    expect(JSON.stringify(preview.json)).not.toMatch(PRIVATE_KEY_PATTERN);

    expect((await api(users.Asha!, "POST", `/events/${futureEventId}/close-registration`)).status).toBe(200);
    const drawn = await api(users.Asha!, "POST", `/events/${futureEventId}/draw`);
    expect(drawn.status).toBe(200);
    expect(drawn.json.drawVersion).toBe(1);
  });

  it("nobody can read another person's assignment and responses never contain private fields", async () => {
    expect((await api(null, "GET", `/events/${futureEventId}/my-assignment`)).status).toBe(401);
    expect((await api(stranger, "GET", `/events/${futureEventId}/my-assignment`)).status).toBe(404);
    expect((await api(stranger, "GET", `/events/${futureEventId}/members`)).status).toBe(404);
    expect((await api(stranger, "GET", `/events/${futureEventId}/me/santa-view`)).status).toBe(404);
    expect((await api(stranger, "GET", `/events/${futureEventId}/me/notifications`)).status).toBe(404);

    const recipients: string[] = [];
    for (const n of names) {
      const ev = await api(users[n]!, "GET", `/events/${futureEventId}`);
      expect(ev.status).toBe(200);
      expect(JSON.stringify(ev.json)).not.toMatch(PRIVATE_KEY_PATTERN);

      const members = await api(users[n]!, "GET", `/events/${futureEventId}/members`);
      expect(members.status).toBe(200);
      expect(JSON.stringify(members.json)).not.toMatch(PRIVATE_KEY_PATTERN);
      expect(JSON.stringify(members.json)).not.toMatch(/secret-dream-guitar/);

      const mine = await api(users[n]!, "GET", `/events/${futureEventId}/my-assignment`);
      expect(mine.status).toBe(200);
      expect(JSON.stringify(mine.json)).not.toMatch(PRIVATE_KEY_PATTERN);
      expect(mine.json.recipient.displayName).not.toBe(n);
      recipients.push(mine.json.recipient.displayName);

      if (mine.json.recipient.displayName === "Divya") {
        expect(mine.json.recipient.city).toBeUndefined();
        expect(mine.json.recipient.questionnaire).toBeUndefined();
        expect(mine.json.recipient.dream).toBeUndefined();
        expect(JSON.stringify(mine.json)).not.toMatch(/HiddenCity|secret-dream-guitar|scented candles/);
      }
      if (n === "Bhavya") {
        expect(mine.json.recipient.displayName).not.toBe("Esha");
      }
    }
    expect(new Set(recipients).size).toBe(names.length);

    const divyaSantaView = await api(users.Divya!, "GET", `/events/${futureEventId}/me/santa-view`);
    expect(divyaSantaView.status).toBe(200);
    expect(divyaSantaView.json.city).toBeUndefined();
    expect(divyaSantaView.json.questionnaire).toBeUndefined();
    expect(divyaSantaView.json.dream).toBeUndefined();
    expect(JSON.stringify(divyaSantaView.json)).not.toMatch(PRIVATE_KEY_PATTERN);
    expect(JSON.stringify(divyaSantaView.json)).not.toMatch(/HiddenCity|secret-dream-guitar/);

    const summary = await api(users.Asha!, "GET", `/events/${futureEventId}/organizer-summary`);
    expect(summary.status).toBe(200);
    expect(JSON.stringify(summary.json)).not.toMatch(PRIVATE_KEY_PATTERN);
    expect(JSON.stringify(summary.json)).not.toMatch(/Bhavya|Chetan|Divya|Esha/);
    expect((await api(users.Bhavya!, "GET", `/events/${futureEventId}/organizer-summary`)).status).toBe(403);
  });

  it("gift status moves one step forward only", async () => {
    const path = `/events/${futureEventId}/my-assignment/status`;

    // Cannot skip steps or move backward
    expect((await api(users.Chetan!, "PATCH", path, { giftStatus: "SHIPPED" })).status).toBe(409);
    expect((await api(users.Chetan!, "PATCH", path, { giftStatus: "DELIVERED" })).status).toBe(409);
    expect((await api(users.Chetan!, "PATCH", path, { giftStatus: "ASSIGNED" })).status).toBe(409);
    expect((await api(users.Chetan!, "PATCH", path, { giftStatus: "BOGUS" })).status).toBe(400);
    expect((await api(stranger, "PATCH", path, { giftStatus: "PURCHASED" })).status).toBe(404);

    // Step 1: ASSIGNED -> PURCHASED
    const s1 = await api(users.Chetan!, "PATCH", path, { giftStatus: "PURCHASED" });
    expect(s1.status).toBe(200);
    expect(s1.json.giftStatus).toBe("PURCHASED");

    // Cannot move backward or skip
    expect((await api(users.Chetan!, "PATCH", path, { giftStatus: "ASSIGNED" })).status).toBe(409);
    expect((await api(users.Chetan!, "PATCH", path, { giftStatus: "DELIVERED" })).status).toBe(409);

    // Step 2: PURCHASED -> SHIPPED
    const s2 = await api(users.Chetan!, "PATCH", path, { giftStatus: "SHIPPED" });
    expect(s2.status).toBe(200);
    expect(s2.json.giftStatus).toBe("SHIPPED");

    // Step 3: SHIPPED -> DELIVERED
    const s3 = await api(users.Chetan!, "PATCH", path, { giftStatus: "DELIVERED" });
    expect(s3.status).toBe(200);
    expect(s3.json.giftStatus).toBe("DELIVERED");

    // Cannot move past DELIVERED or backward
    expect((await api(users.Chetan!, "PATCH", path, { giftStatus: "SHIPPED" })).status).toBe(409);
  });

  it("only the organizer can preview, confirm and cancel recovery", async () => {
    // Esha withdraws -> triggers RECOVERY_PENDING
    const wd = await api(users.Esha!, "POST", `/events/${futureEventId}/withdraw`);
    expect(wd.status).toBe(200);
    expect(wd.json.status).toBe("RECOVERY_PENDING");

    // Withdrawn member loses assignment access
    expect((await api(users.Esha!, "GET", `/events/${futureEventId}/my-assignment`)).status).toBe(404);

    // Non-organizers and withdrawn users are forbidden; strangers get 404
    for (const nonOrg of [users.Bhavya!, users.Esha!]) {
      expect((await api(nonOrg, "POST", `/events/${futureEventId}/recovery/preview`)).status).toBe(403);
      expect((await api(nonOrg, "POST", `/events/${futureEventId}/recovery/commit`, { previewId: "fake" })).status).toBe(403);
      expect((await api(nonOrg, "POST", `/events/${futureEventId}/recovery/cancel`)).status).toBe(403);
    }
    expect((await api(stranger, "POST", `/events/${futureEventId}/recovery/preview`)).status).toBe(404);
    expect((await api(stranger, "POST", `/events/${futureEventId}/recovery/commit`, { previewId: "fake" })).status).toBe(404);
    expect((await api(stranger, "POST", `/events/${futureEventId}/recovery/cancel`)).status).toBe(404);

    // Organizer previews then cancels -> old draw remains intact and cancelled previewId becomes stale
    const prev1 = await api(users.Asha!, "POST", `/events/${futureEventId}/recovery/preview`);
    expect(prev1.status).toBe(200);
    expect(prev1.json.feasible).toBe(true);
    expect(JSON.stringify(prev1.json)).not.toMatch(PRIVATE_KEY_PATTERN);
    expect(JSON.stringify(prev1.json)).not.toMatch(/Asha|Bhavya|Chetan|Divya|Esha/);

    const cancelled = await api(users.Asha!, "POST", `/events/${futureEventId}/recovery/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.json.ok).toBe(true);

    expect((await api(users.Asha!, "GET", `/events/${futureEventId}`)).json.drawVersion).toBe(1);
    const staleCommit = await api(users.Asha!, "POST", `/events/${futureEventId}/recovery/commit`, {
      previewId: prev1.json.previewId,
    });
    expect(staleCommit.status).toBe(409);
    expect(staleCommit.json.error?.code).toBe("STALE_PREVIEW");

    // Organizer previews again and confirms -> new drawVersion 2, Chetan's DELIVERED gift preserved if not targeting Esha
    const prev2 = await api(users.Asha!, "POST", `/events/${futureEventId}/recovery/preview`);
    expect(prev2.status).toBe(200);
    expect(prev2.json.feasible).toBe(true);

    const committed = await api(users.Asha!, "POST", `/events/${futureEventId}/recovery/commit`, {
      previewId: prev2.json.previewId,
    });
    expect(committed.status).toBe(200);
    expect(committed.json.drawVersion).toBe(2);

    // Cannot commit again once recovery is finished
    expect(
      (await api(users.Asha!, "POST", `/events/${futureEventId}/recovery/commit`, { previewId: prev2.json.previewId })).status,
    ).toBe(409);

    const remaining = ["Asha", "Bhavya", "Chetan", "Divya"];
    const recoveredRecipients: string[] = [];
    for (const n of remaining) {
      const a = await api(users[n]!, "GET", `/events/${futureEventId}/my-assignment`);
      expect(a.status).toBe(200);
      expect(a.json.drawVersion).toBe(2);
      expect(a.json.recipient.displayName).not.toBe("Esha");
      expect(a.json.recipient.displayName).not.toBe(n);
      recoveredRecipients.push(a.json.recipient.displayName);
    }
    expect(new Set(recoveredRecipients).size).toBe(remaining.length);
  });

  it("reveal is blocked before the reveal date and works once on or after the date", async () => {
    // Future reveal date: blocked for organizer (409) and non-organizer (403); my-reveal forbidden (403)
    expect((await api(users.Bhavya!, "POST", `/events/${futureEventId}/reveal`)).status).toBe(403);
    const earlyReveal = await api(users.Asha!, "POST", `/events/${futureEventId}/reveal`);
    expect(earlyReveal.status).toBe(409);
    expect((await api(users.Bhavya!, "GET", `/events/${futureEventId}/my-reveal`)).status).toBe(403);

    // Today's reveal date: blocked before reveal, non-organizer cannot trigger reveal
    expect((await api(users.Bhavya!, "GET", `/events/${revealTodayEventId}/my-reveal`)).status).toBe(403);
    expect((await api(users.Bhavya!, "POST", `/events/${revealTodayEventId}/reveal`)).status).toBe(403);
    expect((await api(stranger, "POST", `/events/${revealTodayEventId}/reveal`)).status).toBe(404);

    // Organizer reveals once -> COMPLETED & REVEALED
    const revealed = await api(users.Asha!, "POST", `/events/${revealTodayEventId}/reveal`);
    expect(revealed.status).toBe(200);
    expect(revealed.json.status).toBe("COMPLETED");
    expect(revealed.json.revealStatus).toBe("REVEALED");
    expect(typeof revealed.json.revealedAt).toBe("string");

    // Second reveal is rejected (works once)
    expect((await api(users.Asha!, "POST", `/events/${revealTodayEventId}/reveal`)).status).toBe(409);

    // Each participant learns only their own Santa, respecting shareWithSanta.city and no private fields
    const santas: string[] = [];
    for (const n of ["Asha", "Bhavya", "Chetan", "Divya"]) {
      const r = await api(users[n]!, "GET", `/events/${revealTodayEventId}/my-reveal`);
      expect(r.status).toBe(200);
      expect(Object.keys(r.json)).toEqual(["santa"]);
      expect(JSON.stringify(r.json)).not.toMatch(PRIVATE_KEY_PATTERN);
      expect(r.json.santa.displayName).not.toBe(n);
      if (r.json.santa.displayName === "Divya") {
        expect(r.json.santa.city).toBeUndefined();
      }
      santas.push(r.json.santa.displayName);
    }
    expect(new Set(santas).size).toBe(4);
    expect((await api(stranger, "GET", `/events/${revealTodayEventId}/my-reveal`)).status).toBe(404);

    // Gift status cannot change after COMPLETED
    expect(
      (await api(users.Bhavya!, "PATCH", `/events/${revealTodayEventId}/my-assignment/status`, { giftStatus: "PURCHASED" })).status,
    ).toBe(409);
  });
});
