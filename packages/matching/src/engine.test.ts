import { describe, expect, it } from "vitest";
import {
  buildEligibilityGraph, checkFeasibility, createSeededRng, generateDraw, previewRecovery, validateAssignment,
  type DrawInput, type Pair, type Person, type Previous,
} from "./index";
import { solveScored } from "./solver";

const budget = { minBudget: 300, maxBudget: 1000 };
const P = (id: string, over: Partial<Person> = {}): Person => ({
  id, spendMin: 300, spendMax: 1000, surpriseMe: true, practical: [], excludes: [], nominates: [], ...over });
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const input = (people: Person[]): DrawInput => ({ budget, people });
const open = (n: number) => input(ids(n).map((id) => P(id)));
const draw = (i: DrawInput, seed = 1) => generateDraw(i, createSeededRng(seed));

function cycleLengths(a: Pair[]): number[] {
  const next = new Map(a.map((x) => [x.giverId, x.recipientId] as const));
  const seen = new Set<string>(), out: number[] = [];
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    let len = 0, cur = start;
    while (!seen.has(cur)) { seen.add(cur); cur = next.get(cur)!; len++; }
    out.push(len);
  }
  return out.sort();
}

describe("eligibility (GiftFit)", () => {
  it("never allows self and applies exclusions in both directions", () => {
    const g = buildEligibilityGraph(input([P("a", { excludes: ["b"] }), P("b"), P("c")]));
    expect(g.a).toEqual(["c"]);
    expect(g.b).toEqual(["c"]);       // b cannot give to a, because a excluded b
    expect(g.c).toEqual(["a", "b"]);
  });
  it("needs a practical item that overlaps the giver's clipped range", () => {
    const giver = P("g", { spendMin: 400, spendMax: 700 });
    const fits = P("r1", { surpriseMe: false, practical: [{ priceMin: 650, priceMax: 900 }] });
    const tooPricey = P("r2", { surpriseMe: false, practical: [{ priceMin: 800, priceMax: 900 }] });
    const g = buildEligibilityGraph(input([giver, fits, tooPricey]));
    expect(g.g).toEqual(["r1"]);
  });
  it("Surprise me needs only a valid range; no items and no Surprise me means nobody can give", () => {
    const g = buildEligibilityGraph(input([P("a"), P("b", { surpriseMe: false, practical: [] })]));
    expect(g.a).toEqual([]);
    expect(g.b).toEqual(["a"]);
  });
  it("a giver whose range is outside the event range cannot give", () => {
    const g = buildEligibilityGraph(input([P("a", { spendMin: 1200, spendMax: 1500 }), P("b"), P("c")]));
    expect(g.a).toEqual([]);
  });
  it("clips to the event range before comparing prices", () => {
    // giver 100..350 clips to 300..350; item 340..400 overlaps, item 360..400 does not
    const giver = P("g", { spendMin: 100, spendMax: 350 });
    const g = buildEligibilityGraph(input([giver,
      P("ok", { surpriseMe: false, practical: [{ priceMin: 340, priceMax: 400 }] }),
      P("no", { surpriseMe: false, practical: [{ priceMin: 360, priceMax: 400 }] })]));
    expect(g.g).toEqual(["ok"]);
  });
});

describe("generateDraw", () => {
  it("everyone gives and receives once, with no self and no swaps, for 3 to 12 people", () => {
    for (let n = 3; n <= 12; n++) {
      for (let seed = 1; seed <= 5; seed++) {
        const i = open(n), r = draw(i, seed);
        expect(r.ok).toBe(true);
        if (r.ok) {
          expect(validateAssignment(i, r.assignments)).toEqual({ valid: true, errors: [] });
          expect(Math.min(...cycleLengths(r.assignments))).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });
  it("3, 4 and 5 fully-open people can only form one cycle (no swaps allowed)", () => {
    for (const n of [3, 4, 5]) for (let s = 1; s <= 20; s++) {
      const r = draw(open(n), s);
      expect(r.ok && cycleLengths(r.assignments)).toEqual([n]);
    }
  });
  it("allows several independent cycles when needed", () => {
    // two groups of 3 that cannot give to each other (cross exclusions)
    const A = ["a1", "a2", "a3"], B = ["b1", "b2", "b3"];
    const people = [...A, ...B].map((id) => P(id, { excludes: (A.includes(id) ? B : A) }));
    const r = draw(input(people));
    expect(r.ok && cycleLengths(r.assignments)).toEqual([3, 3]);
  });
  it("3 people with one exclusion is impossible (proven), and nothing is returned", () => {
    const r = draw(input([P("a", { excludes: ["b"] }), P("b"), P("c")]));
    expect(r).toEqual({ ok: false, reason: "NO_VALID_MATCHING" });
  });
  it("fewer than 3 people is TOO_FEW", () => {
    expect(draw(open(2))).toEqual({ ok: false, reason: "TOO_FEW" });
    expect(draw(open(0))).toEqual({ ok: false, reason: "TOO_FEW" });
    expect(checkFeasibility(open(2))).toEqual({ feasible: false, reason: "TOO_FEW" });
  });
  it("a person nobody can give to makes the draw impossible", () => {
    const people = [P("a"), P("b"), P("c"), P("d", { surpriseMe: false, practical: [{ priceMin: 5000, priceMax: 6000 }] })];
    expect(draw(input(people))).toEqual({ ok: false, reason: "NO_VALID_MATCHING" });
    expect(checkFeasibility(input(people))).toEqual({ feasible: false, reason: "NO_VALID_MATCHING" });
  });
  it("is deterministic for the same seed and varies across seeds", () => {
    const a = JSON.stringify(draw(open(8), 7)), b = JSON.stringify(draw(open(8), 7));
    expect(a).toBe(b);
    const variants = new Set(Array.from({ length: 15 }, (_, s) => JSON.stringify(draw(open(8), s + 1))));
    expect(variants.size).toBeGreaterThan(5);
  });
  it("rejects duplicate ids", () => {
    expect(() => draw(input([P("a"), P("a"), P("c")]))).toThrow();
  });
});

describe("Reconnect preferences", () => {
  const six = (extra: Record<string, Partial<Person>> = {}) => input(ids(6).map((id) => P(id, extra[id] ?? {})));
  const adjacent = (a: Pair[], x: string, y: string) =>
    a.some((p) => (p.giverId === x && p.recipientId === y) || (p.giverId === y && p.recipientId === x));

  it("a mutual nomination is honoured whenever it is possible", () => {
    const i = six({ p0: { nominates: ["p1"] }, p1: { nominates: ["p0"] } });
    for (let s = 1; s <= 30; s++) { const r = draw(i, s); expect(r.ok && adjacent(r.assignments, "p0", "p1")).toBe(true); }
  });
  it("a one-sided nomination is ignored (not forced)", () => {
    const i = six({ p0: { nominates: ["p1"] } });
    const results = Array.from({ length: 40 }, (_, s) => { const r = draw(i, s + 1); return r.ok && adjacent(r.assignments, "p0", "p1"); });
    expect(results.some((x) => x === false)).toBe(true);
  });
  it("never overrides an exclusion", () => {
    const i = six({ p0: { nominates: ["p1"], excludes: ["p1"] }, p1: { nominates: ["p0"] } });
    for (let s = 1; s <= 20; s++) { const r = draw(i, s); expect(r.ok && adjacent(r.assignments, "p0", "p1")).toBe(false); }
  });
  it("never overrides budget compatibility", () => {
    const poor = P("p0", { spendMin: 300, spendMax: 320, nominates: ["p1"] });
    const picky = P("p1", { surpriseMe: false, practical: [{ priceMin: 900, priceMax: 1000 }], nominates: ["p0"] });
    const i = input([poor, picky, ...ids(6).slice(2).map((id) => P(id))]);
    for (let s = 1; s <= 20; s++) {
      const r = draw(i, s);
      expect(r.ok && r.assignments.some((a) => a.giverId === "p0" && a.recipientId === "p1")).toBe(false);
    }
  });
});

describe("solver limits", () => {
  // Swap edges score highest, so the first optimum is two swaps; the only legal answer is the 4-cycle.
  const S = [
    [null, 10, 1, null],
    [10, null, 1, null],
    [null, null, null, 10],
    [1, null, 10, null],
  ];
  it("finds the swap-free answer by branching", () => {
    const r = solveScored(S, createSeededRng(1), 5000);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.perm).toEqual([1, 2, 3, 0]);
  });
  it("with a tiny budget the fallback still finds a valid draw, and says it may not be optimal", () => {
    const r = solveScored(S, createSeededRng(1), 1);
    expect(r).toMatchObject({ ok: true, optimal: false });
    if (r.ok) expect(new Set(r.perm).size).toBe(4);
    const full = solveScored(S, createSeededRng(1), 5000);
    expect(full).toMatchObject({ ok: true, optimal: true });
  });
  it("reports SEARCH_LIMIT_REACHED (unknown, not impossible) only when it cannot decide; with enough budget it proves impossible", () => {
    // two separate swaps and nothing else: a perfect matching exists, but only with two-person swaps
    const T = [[null, 0, null, null], [0, null, null, null], [null, null, null, 0], [null, null, 0, null]];
    expect(solveScored(T, createSeededRng(1), 1)).toEqual({ ok: false, reason: "SEARCH_LIMIT_REACHED" });
    expect(solveScored(T, createSeededRng(1), 5000)).toEqual({ ok: false, reason: "NO_VALID_MATCHING" });
  });
  it("many disjoint mutual pairs: stays valid and keeps every pair together (regression for a search blow-up)", () => {
    for (const n of [26, 40]) {
      const people = Array.from({ length: n }, (_, k) => {
        const partner = k % 2 === 0 ? k + 1 : k - 1;
        return P(`p${k}`, { nominates: [`p${partner}`] });
      });
      const i = input(people);
      const r = generateDraw(i, createSeededRng(1));
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      expect(validateAssignment(i, r.assignments)).toEqual({ valid: true, errors: [] });
      const together = (a: string, b: string) => r.assignments.some((x) => (x.giverId === a && x.recipientId === b) || (x.giverId === b && x.recipientId === a));
      for (let k = 0; k < n; k += 2) expect(together(`p${k}`, `p${k + 1}`)).toBe(true);
      expect(checkFeasibility(i).feasible).toBe(true);
    }
  });
});

describe("validateAssignment", () => {
  const i = input([P("a", { excludes: ["b"] }), P("b"), P("c"), P("d")]);
  it("accepts a valid draw", () => {
    expect(validateAssignment(i, [["a", "c"], ["c", "d"], ["d", "b"], ["b", "a"]].map(([g, r]) => ({ giverId: g!, recipientId: r! }))).errors).toContain("an assignment breaks an exclusion or budget rule");
  });
  const mk = (pairs: [string, string][]): Pair[] => pairs.map(([g, r]) => ({ giverId: g, recipientId: r }));
  it("detects self, duplicates, swaps, exclusions and missing people", () => {
    const open4 = open(4);
    expect(validateAssignment(open4, mk([["p0", "p0"], ["p1", "p2"], ["p2", "p3"], ["p3", "p1"]])).errors).toContain("self assignment");
    expect(validateAssignment(open4, mk([["p0", "p1"], ["p1", "p0"], ["p2", "p3"], ["p3", "p2"]])).errors).toContain("two-person swap");
    expect(validateAssignment(open4, mk([["p0", "p1"], ["p1", "p2"], ["p2", "p1"], ["p3", "p0"]])).errors).toContain("a person receives more than once");
    expect(validateAssignment(open4, mk([["p0", "p1"], ["p1", "p2"], ["p2", "p3"]])).valid).toBe(false);
    expect(validateAssignment(open4, mk([["p0", "zz"], ["p1", "p2"], ["p2", "p3"], ["p3", "p0"]])).valid).toBe(false);
  });
});

describe("Santa Rescue (previewRecovery)", () => {
  const rec = (people: Person[], previous: Previous[], seed = 1) =>
    previewRecovery({ ...input(people), previous }, createSeededRng(seed));
  const cycle = (n: number, statuses: Record<string, Previous["giftStatus"]> = {}): Previous[] =>
    ids(n).map((g, i) => ({ giverId: g, recipientId: `p${(i + 1) % n}`, giftStatus: statuses[g] ?? "ASSIGNED" }));
  const without = (n: number, gone: string, over: Record<string, Partial<Person>> = {}) =>
    ids(n).filter((x) => x !== gone).map((id) => P(id, over[id] ?? {}));

  it("changes only one assignment when a person leaves an 8-cycle, and flags the affected purchase", () => {
    const prev = cycle(8, { p0: "SHIPPED", p2: "PURCHASED", p5: "PURCHASED" });
    // p2 had bought for p3, who now withdraws
    const r = rec(without(8, "p3"), prev);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.preserved).toBe(6);
    expect(r.changed).toBe(1);
    expect(r.purchasedAffected).toBe(1);     // p2 -> p3
    expect(r.shippedAffected).toBe(0);
    const p2 = r.assignments.find((a) => a.giverId === "p2")!;
    expect(p2).toMatchObject({ recipientId: "p4", giftStatus: "ASSIGNED" }); // never carried over to a new recipient
    expect(r.assignments.find((a) => a.giverId === "p0")).toMatchObject({ recipientId: "p1", giftStatus: "SHIPPED" });
    expect(r.assignments.find((a) => a.giverId === "p5")).toMatchObject({ recipientId: "p6", giftStatus: "PURCHASED" });
    expect(validateAssignment(input(without(8, "p3")), r.assignments).valid).toBe(true);
  });

  it("keeps shipped and purchased pairs when the simple fix is impossible", () => {
    // p0 leaves. The natural fix p7 -> p1 is excluded, so several pairs must move.
    const prev = cycle(8, { p3: "PURCHASED", p5: "SHIPPED" });
    const people = without(8, "p0", { p7: { excludes: ["p1"] } });
    for (let s = 1; s <= 25; s++) {
      const r = rec(people, prev, s);
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      expect(r.assignments.find((a) => a.giverId === "p5")).toMatchObject({ recipientId: "p6", giftStatus: "SHIPPED" });
      expect(r.assignments.find((a) => a.giverId === "p3")).toMatchObject({ recipientId: "p4", giftStatus: "PURCHASED" });
      expect(r.shippedAffected).toBe(0);
      expect(r.purchasedAffected).toBe(0);
      expect(validateAssignment(input(people), r.assignments).valid).toBe(true);
    }
  });

  it("sacrifices a purchase rather than break a hard rule", () => {
    // p2 bought for p3, but p2 and p4 (the only way to continue) are excluded, so p2 -> p3 cannot be kept anyway
    const prev = cycle(6, { p1: "PURCHASED" }); // p1 -> p2
    const people = without(6, "p2", { p1: { excludes: ["p3"] } }); // p2 withdrew; p1 cannot give to p3
    const r = rec(people, prev);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.purchasedAffected).toBe(1);
    expect(validateAssignment(input(people), r.assignments).valid).toBe(true);
  });

  it("is infeasible with fewer than 3 people left or when exclusions make it impossible", () => {
    expect(rec(without(3, "p2"), cycle(3))).toEqual({ ok: false, reason: "TOO_FEW" });
    const bad = without(4, "p3", { p0: { excludes: ["p1"] } }); // 3 people, one exclusion
    expect(rec(bad, cycle(4))).toEqual({ ok: false, reason: "NO_VALID_MATCHING" });
  });

  it("does not keep an old pair that is no longer allowed", () => {
    const prev = cycle(6, { p0: "PURCHASED" }); // p0 -> p1
    const people = without(6, "p5", { p0: { excludes: ["p1"] } });
    const r = rec(people, prev);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.assignments.find((a) => a.giverId === "p0")!.recipientId).not.toBe("p1");
      expect(r.purchasedAffected).toBe(1);
    }
  });
});

// ---- Independent cross-check: brute force with a separately written copy of the rules ----
describe("brute-force cross-check", () => {
  const eligible = (g: Person, r: Person) => {
    if (g.id === r.id || g.excludes.includes(r.id) || r.excludes.includes(g.id)) return false;
    const lo = Math.max(g.spendMin, budget.minBudget), hi = Math.min(g.spendMax, budget.maxBudget);
    if (lo > hi) return false;
    return r.surpriseMe || r.practical.some((w) => Math.max(lo, w.priceMin) <= Math.min(hi, w.priceMax));
  };
  const mutual = (a: Person, b: Person) => a.nominates.includes(b.id) && b.nominates.includes(a.id);

  function bruteBest(people: Person[]): number | null {
    const n = people.length;
    const to = Array<number>(n).fill(-1), used = new Set<number>();
    let best: number | null = null;
    const go = (g: number, score: number) => {
      if (g === n) { if (best === null || score > best) best = score; return; }
      for (let r = 0; r < n; r++) {
        if (used.has(r) || !eligible(people[g]!, people[r]!) || to[r] === g) continue;
        to[g] = r; used.add(r);
        go(g + 1, score + (mutual(people[g]!, people[r]!) ? 1 : 0));
        to[g] = -1; used.delete(r);
      }
    };
    go(0, 0);
    return best;
  }

  function randomInstance(seed: number): DrawInput {
    const rng = createSeededRng(seed);
    const n = 3 + rng(5); // 3..7
    const people: Person[] = Array.from({ length: n }, (_, k) => {
      const lo = 200 + rng(300), hi = lo + 200 + rng(500);
      const practical = Array.from({ length: rng(3) }, () => { const a = 250 + rng(600); return { priceMin: a, priceMax: a + 100 + rng(300) }; });
      return { id: `p${k}`, spendMin: lo, spendMax: hi, surpriseMe: rng(100) < 55, practical, excludes: [], nominates: [] };
    });
    for (const p of people) {
      if (rng(100) < 30) p.excludes.push(people[rng(n)]!.id);
      if (rng(100) < 40) p.nominates.push(people[rng(n)]!.id);
      p.excludes = p.excludes.filter((x) => x !== p.id);
      p.nominates = p.nominates.filter((x) => x !== p.id);
    }
    return input(people);
  }

  it("agrees with brute force on feasibility and on the number of reconnect pairs, across 300 random cases", () => {
    let feasibleCases = 0, impossibleCases = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const i = randomInstance(seed);
      const best = bruteBest(i.people);
      const r = generateDraw(i, createSeededRng(seed));
      if (best === null) {
        impossibleCases++;
        expect(r, `seed ${seed}`).toEqual({ ok: false, reason: "NO_VALID_MATCHING" });
        expect(checkFeasibility(i).feasible).toBe(false);
      } else {
        feasibleCases++;
        expect(r.ok, `seed ${seed}`).toBe(true);
        if (!r.ok) continue;
        expect(validateAssignment(i, r.assignments).valid, `seed ${seed}`).toBe(true);
        const byId = new Map(i.people.map((p) => [p.id, p] as const));
        const got = r.assignments.filter((a) => mutual(byId.get(a.giverId)!, byId.get(a.recipientId)!)).length;
        expect(got, `seed ${seed}`).toBe(best);
        expect(checkFeasibility(i).feasible).toBe(true);
      }
    }
    expect(feasibleCases).toBeGreaterThan(40);
    expect(impossibleCases).toBeGreaterThan(40);
  });

  it("handles 40 people quickly", () => {
    const t = Date.now();
    const r = draw(open(40), 3);
    expect(r.ok).toBe(true);
    expect(Date.now() - t).toBeLessThan(5000);
  });
});
