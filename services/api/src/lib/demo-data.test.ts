// Checks the demo data against the backend rules and, independently, that a valid draw exists.
import { describe, expect, it } from "vitest";
import { emptyProfile } from "@santashift/contracts";
import { createSeededRng, generateDraw, previewRecovery, validateAssignment, type DrawInput, type Previous } from "@santashift/matching";
import raw from "../../../../scripts/demo-people.json";
import { MemoryStore } from "./memoryStore";
import { setStore } from "./store";
import type { Handler } from "./types";
import { handler as createEvent } from "../features/events/createEvent";
import { handler as createInvitation } from "../features/invitations/createInvitation";
import { handler as join } from "../features/invitations/join";
import { handler as putProfile } from "../features/profile/putProfile";

interface DemoPerson {
  name: string; city: string; spendMin: number; spendMax: number; surpriseMe: boolean;
  questionnaire: { happy: string; wanted: string; appreciate: string; avoid?: string };
  practical: { name: string; priceMin: number; priceMax: number }[];
  dream: string[]; excludes: string[]; nominates: string[];
}
const people = raw as unknown as DemoPerson[];

const call = async (h: Handler, userId: string, params: Record<string, string> = {}, body?: unknown) =>
  (await h({ userId, params, body })).body as any;
const uid = (name: string) => "uid-" + name;
const EVENT = { minBudget: 300, maxBudget: 1000 };

describe("demo data", () => {
  it("all 8 people become READY through the real endpoints", async () => {
    setStore(new MemoryStore());
    const org = people[0]!;
    const { eventId } = await call(createEvent, uid(org.name), {}, { name: "Demo", ...EVENT, registrationClosesOn: "2026-12-18",
      drawDate: "2026-12-18", deliveryDeadline: "2026-12-19", revealDate: "2026-12-20", organizerPlays: true });
    for (const p of people.slice(1)) {
      const { inviteCode } = await call(createInvitation, uid(org.name), { eventId }, { label: p.name });
      await call(join, uid(p.name), { eventId }, { inviteCode, displayName: p.name, city: p.city });
    }
    for (const p of people) {
      const v = await call(putProfile, uid(p.name), { eventId }, { ...emptyProfile(p.name), displayName: p.name, city: p.city,
        spendMin: p.spendMin, spendMax: p.spendMax, questionnaire: p.questionnaire, practical: p.practical, dream: p.dream,
        surpriseMe: p.surpriseMe, excludes: p.excludes.map(uid), nominates: p.nominates.map(uid) });
      expect(v.status, p.name).toBe("READY");
    }
  });

  it("a valid draw exists (independent brute-force check: budgets, exclusions, no self, no two-person swaps)", () => {
    const n = people.length;
    const eligible = (g: number, r: number) => {
      if (g === r) return false;
      const G = people[g]!, R = people[r]!;
      if (G.excludes.includes(R.name) || R.excludes.includes(G.name)) return false;
      const lo = Math.max(G.spendMin, EVENT.minBudget), hi = Math.min(G.spendMax, EVENT.maxBudget);
      if (lo > hi) return false;
      if (R.surpriseMe) return true;
      return R.practical.some((w) => Math.max(lo, w.priceMin) <= Math.min(hi, w.priceMax));
    };
    const to: number[] = Array(n).fill(-1);
    const used = new Set<number>();
    let found = 0;
    const go = (g: number) => {
      if (g === n) { found++; return; }
      for (let r = 0; r < n; r++) {
        if (used.has(r) || !eligible(g, r)) continue;
        if (to[r] === g) continue; // would make a two-person swap
        to[g] = r; used.add(r);
        go(g + 1);
        to[g] = -1; used.delete(r);
      }
    };
    go(0);
    expect(found).toBeGreaterThan(0);
  });

  it("the real engine draws the 8 demo people, then recovers after one withdraws (Santa Rescue)", () => {
    const toPerson = (p: DemoPerson) => ({
      id: p.name, spendMin: p.spendMin, spendMax: p.spendMax, surpriseMe: p.surpriseMe,
      practical: p.practical.map((w) => ({ priceMin: w.priceMin, priceMax: w.priceMax })),
      excludes: p.excludes, nominates: p.nominates,
    });
    const all: DrawInput = { budget: EVENT, people: people.map(toPerson) };
    for (let seed = 1; seed <= 25; seed++) {
      const d = generateDraw(all, createSeededRng(seed));
      expect(d.ok, `seed ${seed}`).toBe(true);
      if (!d.ok) continue;
      expect(validateAssignment(all, d.assignments).valid).toBe(true);
      // everyone buys; two gifts already shipped
      const previous: Previous[] = d.assignments.map((a, i) => ({ ...a, giftStatus: i < 2 ? "SHIPPED" : "PURCHASED" }));
      const remaining: DrawInput = { budget: EVENT, people: all.people.filter((p) => p.id !== "Hari") };
      const r = previewRecovery({ ...remaining, previous }, createSeededRng(seed));
      expect(r.ok, `recovery seed ${seed}`).toBe(true);
      if (!r.ok) continue;
      expect(r.assignments).toHaveLength(7);
      expect(validateAssignment(remaining, r.assignments).valid).toBe(true);
      expect(r.preserved + r.changed).toBe(7);
      // at least the pairs not touching Hari are mostly kept
      expect(r.preserved).toBeGreaterThanOrEqual(3);
    }
  });
});
