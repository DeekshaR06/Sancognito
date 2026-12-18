import { describe, expect, it } from "vitest";
import {
  buildEligibilityGraph,
  checkFeasibility,
  createSeededRng,
  generateDraw,
  previewRecovery,
  validateAssignment,
  type DrawInput,
  type Pair,
  type Person,
  type Previous,
} from "./index";

const DEFAULT_BUDGET = { minBudget: 300, maxBudget: 1500 };

const person = (id: string, over: Partial<Person> = {}): Person => ({
  id,
  spendMin: 300,
  spendMax: 1500,
  surpriseMe: true,
  practical: [],
  excludes: [],
  nominates: [],
  ...over,
});

const makeIds = (n: number, prefix = "p") => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

const makeInput = (people: Person[], budget = DEFAULT_BUDGET): DrawInput => ({ budget, people });

function cycleLengths(pairs: Pair[]): number[] {
  const next = new Map(pairs.map((p) => [p.giverId, p.recipientId] as const));
  const seen = new Set<string>();
  const lengths: number[] = [];
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    let len = 0;
    let cur = start;
    while (!seen.has(cur)) {
      seen.add(cur);
      cur = next.get(cur)!;
      len++;
    }
    lengths.push(len);
  }
  return lengths.sort((a, b) => a - b);
}

describe("review: exclusions and graph symmetry", () => {
  it("applies exclusions bilaterally even when declared one-sidedly, and ignores self/unknown exclusions", () => {
    const people = [
      person("a", { excludes: ["a", "b", "ghost"] }),
      person("b"),
      person("c"),
      person("d"),
    ];
    const graph = buildEligibilityGraph(makeInput(people));
    expect(graph.a).toEqual(["c", "d"]);
    expect(graph.b).toEqual(["c", "d"]);
    expect(graph.c).toEqual(["a", "b", "d"]);
    expect(graph.d).toEqual(["a", "b", "c"]);
  });

  it("rejects two isolated 2-person components because swaps are forbidden", () => {
    // {a1, a2} and {b1, b2} mutually exclude the other group.
    // A perfect matching exists (a1<->a2, b1<->b2), but every perfect matching has swaps.
    const people = [
      person("a1", { excludes: ["b1", "b2"] }),
      person("a2", { excludes: ["b1", "b2"] }),
      person("b1"),
      person("b2"),
    ];
    expect(checkFeasibility(makeInput(people))).toEqual({ feasible: false, reason: "NO_VALID_MATCHING" });
    expect(generateDraw(makeInput(people), createSeededRng(1))).toEqual({
      ok: false,
      reason: "NO_VALID_MATCHING",
    });
  });

  it("handles dense exclusions where only one directed 4-cycle exists", () => {
    // In a 4-node cycle 0->1->2->3->0, forbidding (0,2) and (1,3) leaves only 0->1->2->3->0 or 0->3->2->1->0.
    // Also exclude 0->3 (bilateral) -> Wait: then 0 can only connect to 1, 3 can only connect to 2 -> forces 0->1 and 3->2? No, 1->2, 2->3, 3->0 blocked!
    // Instead, 4 people with (p0 excludes p2) and (p1 excludes p3) leaves exactly two opposite 4-cycles.
    const people = [
      person("p0", { excludes: ["p2"] }),
      person("p1", { excludes: ["p3"] }),
      person("p2"),
      person("p3"),
    ];
    for (let seed = 1; seed <= 10; seed++) {
      const inp = makeInput(people);
      const res = generateDraw(inp, createSeededRng(seed));
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(validateAssignment(inp, res.assignments)).toEqual({ valid: true, errors: [] });
        expect(cycleLengths(res.assignments)).toEqual([4]);
      }
    }
  });
});

describe("review: budgets (GiftFit) edge cases", () => {
  it("accepts single-point boundary overlaps and rejects 1-rupee gaps", () => {
    const giver = person("g", { spendMin: 100, spendMax: 500 }); // clipped to 300..500
    const exactLow = person("rLow", { surpriseMe: false, practical: [{ priceMin: 200, priceMax: 300 }] });
    const exactHigh = person("rHigh", { surpriseMe: false, practical: [{ priceMin: 500, priceMax: 700 }] });
    const gapLow = person("rGapLow", { surpriseMe: false, practical: [{ priceMin: 200, priceMax: 299 }] });
    const gapHigh = person("rGapHigh", { surpriseMe: false, practical: [{ priceMin: 501, priceMax: 700 }] });
    const graph = buildEligibilityGraph(makeInput([giver, exactLow, exactHigh, gapLow, gapHigh]));
    expect(graph.g).toEqual(["rLow", "rHigh"]);
  });

  it("handles zero-rupee budgets and inverted ranges safely", () => {
    const zeroBudget = { minBudget: 0, maxBudget: 0 };
    const zeroPeople = [
      person("a", { spendMin: 0, spendMax: 0, surpriseMe: false, practical: [{ priceMin: 0, priceMax: 0 }] }),
      person("b", { spendMin: 0, spendMax: 100 }),
      person("c", { spendMin: 0, spendMax: 0 }),
    ];
    const resZero = generateDraw(makeInput(zeroPeople, zeroBudget), createSeededRng(1));
    expect(resZero.ok).toBe(true);

    // Inverted practical item range (priceMin > priceMax) never matches
    const invertedItem = person("invItem", {
      surpriseMe: false,
      practical: [{ priceMin: 800, priceMax: 400 }],
    });
    expect(buildEligibilityGraph(makeInput([person("g"), invertedItem, person("other")])).g).toEqual(["other"]);

    // Inverted giver range (spendMin > spendMax) cannot give to anyone
    const invertedGiver = person("invGiver", { spendMin: 900, spendMax: 400 });
    expect(buildEligibilityGraph(makeInput([invertedGiver, person("x"), person("y")])).invGiver).toEqual([]);

    // Inverted event budget makes everyone incompatible
    const badBudgetRes = generateDraw(makeInput([person("a"), person("b"), person("c")], { minBudget: 1000, maxBudget: 500 }), createSeededRng(1));
    expect(badBudgetRes).toEqual({ ok: false, reason: "NO_VALID_MATCHING" });
  });

  it("matches across multiple practical items when at least one fits clipped range", () => {
    const giver = person("g", { spendMin: 300, spendMax: 400 });
    const multi = person("r", {
      surpriseMe: false,
      practical: [
        { priceMin: 100, priceMax: 250 },
        { priceMin: 900, priceMax: 1200 },
        { priceMin: 399, priceMax: 450 },
      ],
    });
    const filler = person("f", { spendMin: 300, spendMax: 1500 });
    const graph = buildEligibilityGraph(makeInput([giver, multi, filler]));
    expect(graph.g).toContain("r");
  });

  it("detects impossibility when a budget tier has only 2 people and everyone else wants higher items", () => {
    // Low-budget pair can only afford <=400; high-tier people only want >=800.
    // Wait: high-tier people CAN still give to low-budget people if low-budget people are surpriseMe,
    // so give low-budget people practical items 300..400, and high-tier people spendMin 800..1500, practical 800..1500.
    // Then low-tier can only give to low-tier (2 people -> forced swap -> impossible!).
    const low1 = person("l1", { spendMin: 300, spendMax: 400, surpriseMe: false, practical: [{ priceMin: 300, priceMax: 400 }] });
    const low2 = person("l2", { spendMin: 300, spendMax: 400, surpriseMe: false, practical: [{ priceMin: 300, priceMax: 400 }] });
    const high1 = person("h1", { spendMin: 800, spendMax: 1500, surpriseMe: false, practical: [{ priceMin: 800, priceMax: 1500 }] });
    const high2 = person("h2", { spendMin: 800, spendMax: 1500, surpriseMe: false, practical: [{ priceMin: 800, priceMax: 1500 }] });
    const high3 = person("h3", { spendMin: 800, spendMax: 1500, surpriseMe: false, practical: [{ priceMin: 800, priceMax: 1500 }] });
    const inp = makeInput([low1, low2, high1, high2, high3]);
    expect(checkFeasibility(inp)).toEqual({ feasible: false, reason: "NO_VALID_MATCHING" });
    expect(generateDraw(inp, createSeededRng(1))).toEqual({ ok: false, reason: "NO_VALID_MATCHING" });
  });
});

describe("review: nominations and impossible cases", () => {
  it("maximizes mutual nominations (forms a 3-cycle of mutual pairs when 3 people mutually nominate each other)", () => {
    const people = [
      person("a", { nominates: ["b", "c"] }),
      person("b", { nominates: ["a", "c"] }),
      person("c", { nominates: ["a", "b"] }),
      person("d"),
      person("e"),
      person("f"),
    ];
    const inp = makeInput(people);
    const res = generateDraw(inp, createSeededRng(42));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(validateAssignment(inp, res.assignments)).toEqual({ valid: true, errors: [] });
    const byId = new Map(people.map((p) => [p.id, p]));
    const mutualHits = res.assignments.filter((pair) => {
      const g = byId.get(pair.giverId)!;
      const r = byId.get(pair.recipientId)!;
      return g.nominates.includes(r.id) && r.nominates.includes(g.id);
    });
    expect(mutualHits).toHaveLength(3);
  });

  it("handles Hall's marriage violation (3 givers can only give to the same 2 recipients)", () => {
    const people = [
      person("g1", { excludes: ["g2", "g3", "r3"] }),
      person("g2", { excludes: ["g1", "g3", "r3"] }),
      person("g3", { excludes: ["g1", "g2", "r3"] }),
      person("r1"),
      person("r2"),
      person("r3"),
    ];
    const inp = makeInput(people);
    expect(checkFeasibility(inp)).toEqual({ feasible: false, reason: "NO_VALID_MATCHING" });
    expect(generateDraw(inp, createSeededRng(1))).toEqual({ ok: false, reason: "NO_VALID_MATCHING" });
  });

  it("handles 0, 1, 2 people consistently across checkFeasibility, generateDraw, previewRecovery", () => {
    for (const n of [0, 1, 2]) {
      const people = makeIds(n).map((id) => person(id));
      const inp = makeInput(people);
      expect(checkFeasibility(inp)).toEqual({ feasible: false, reason: "TOO_FEW" });
      expect(generateDraw(inp, createSeededRng(1))).toEqual({ ok: false, reason: "TOO_FEW" });
      expect(previewRecovery({ ...inp, previous: [] }, createSeededRng(1))).toEqual({ ok: false, reason: "TOO_FEW" });
    }
  });
});

describe("review: 40-person scale and stress tests", () => {
  it("handles 40 people across 10 isolated 4-person exclusion clusters", () => {
    const people: Person[] = [];
    for (let c = 0; c < 10; c++) {
      const cluster = makeIds(4, `c${c}_`);
      for (const id of cluster) {
        const others = makeIds(10, "c").flatMap((_, idx) =>
          idx === c ? [] : makeIds(4, `c${idx}_`),
        );
        people.push(person(id, { excludes: others }));
      }
    }
    const inp = makeInput(people);
    const res = generateDraw(inp, createSeededRng(11));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(validateAssignment(inp, res.assignments)).toEqual({ valid: true, errors: [] });
    expect(cycleLengths(res.assignments)).toEqual(Array(10).fill(4));
  });

  it("handles 40 people with realistic mixed budgets, practical items, exclusions, and sparse mutual nominations", () => {
    const rng = createSeededRng(2026);
    const ids = makeIds(40);
    const people: Person[] = ids.map((id, idx) => {
      const lo = 300 + rng(4) * 100;
      const hi = lo + 400 + rng(5) * 100;
      const surpriseMe = idx % 3 === 0;
      const practical = surpriseMe
        ? []
        : [
            { priceMin: 350, priceMax: 600 },
            { priceMin: 700, priceMax: 1200 },
          ];
      return person(id, { spendMin: lo, spendMax: hi, surpriseMe, practical });
    });
    // Add a few exclusions and mutual nominations
    for (let i = 0; i < 40; i += 4) {
      people[i]!.excludes.push(people[(i + 1) % 40]!.id);
    }
    for (let i = 0; i < 16; i += 2) {
      people[i]!.nominates.push(people[i + 1]!.id);
      people[i + 1]!.nominates.push(people[i]!.id);
    }
    const inp = makeInput(people);
    expect(checkFeasibility(inp)).toEqual({ feasible: true });
    const res = generateDraw(inp, createSeededRng(99));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(validateAssignment(inp, res.assignments)).toEqual({ valid: true, errors: [] });
    expect(Math.min(...cycleLengths(res.assignments))).toBeGreaterThanOrEqual(3);
  });

  it("stress test: checkFeasibility on 40 fully open people (zero tie-break noise)", () => {
    const people = makeIds(40).map((id) => person(id));
    const inp = makeInput(people);
    expect(checkFeasibility(inp)).toEqual({ feasible: true });
  });

  it("stress test: checkFeasibility on 40 people when greedy column order creates 20 swaps", () => {
    // Each pair (2k, 2k+1) are mutually eligible; 2k can also give to (2k+2)%40 and 2k+1 to (2k+3)%40.
    // Two 20-cycles exist (evens and odds), so it is 100% feasible, yet zero-cost Hungarian picks 20 swaps.
    const ids = makeIds(40);
    const people = ids.map((id, i) => {
      const partner = i % 2 === 0 ? i + 1 : i - 1;
      const nextSameParity = (i + 2) % 40;
      const allowed = new Set([partner, nextSameParity]);
      const excludes = ids.filter((_, j) => j !== i && !allowed.has(j));
      // Only allow edges where at least one direction is not excluded -> Wait: excludes are bilateral!
      // Instead, give each person 2k: eligible to 2k+1 and (2k+2)%40; and 2k+1: eligible to 2k and (2k+3)%40.
      // Because excludes are bilateral, if 2k excludes others, others can't give to 2k either.
      // Keep it simple: allow {2k, 2k+1} <-> {2k, 2k+1} AND {next pair} via practical items / budgets, OR symmetric excludes!
      return person(id, { excludes });
    });
    // Wait: in the symmetric exclusion above, 2k allowed {2k+1, 2k+2}, while 2k+2 allowed {2k+3, 2k+4} (NOT 2k!),
    // so bilateral exclusion would block 2k->2k+2. Fix by allowing both forward and backward same-parity neighbors:
    const symmetricPeople = ids.map((id, i) => {
      const partner = i % 2 === 0 ? i + 1 : i - 1;
      const prevSame = (i + 38) % 40;
      const nextSame = (i + 2) % 40;
      const allowed = new Set([partner, prevSame, nextSame]);
      const excludes = ids.filter((_, j) => j !== i && !allowed.has(j));
      return person(id, { excludes });
    });
    void people;
    const inp = makeInput(symmetricPeople);
    expect(checkFeasibility(inp)).toEqual({ feasible: true });
    const res = generateDraw(inp, createSeededRng(1));
    expect(res.ok ? "ok" : res.reason).toBe("ok");
  });

  it("stress test: 40 people with 20 disjoint mutual-nomination pairs (potential swap explosion)", () => {
    const people = makeIds(40).map((id, i) => {
      const partner = i % 2 === 0 ? `p${i + 1}` : `p${i - 1}`;
      return person(id, { nominates: [partner] });
    });
    const inp = makeInput(people);
    const res = generateDraw(inp, createSeededRng(1));
    expect(res.ok ? "ok" : res.reason).toBe("ok");
    if (res.ok) {
      expect(validateAssignment(inp, res.assignments)).toEqual({ valid: true, errors: [] });
    }
  });

  it("stress test: 26 people with 13 disjoint mutual-nomination pairs", () => {
    const people = makeIds(26).map((id, i) => {
      const partner = i % 2 === 0 ? `p${i + 1}` : `p${i - 1}`;
      return person(id, { nominates: [partner] });
    });
    const inp = makeInput(people);
    const res = generateDraw(inp, createSeededRng(1));
    expect(res.ok ? "ok" : res.reason).toBe("ok");
    if (res.ok) {
      expect(validateAssignment(inp, res.assignments)).toEqual({ valid: true, errors: [] });
    }
  });
});

describe("review: Santa Rescue (previewRecovery) edge cases", () => {
  const cyclePrev = (ids: string[], statuses: Record<string, Previous["giftStatus"]> = {}): Previous[] =>
    ids.map((g, i) => ({
      giverId: g,
      recipientId: ids[(i + 1) % ids.length]!,
      giftStatus: statuses[g] ?? "ASSIGNED",
    }));

  it("prioritizes DELIVERED/SHIPPED over multiple PURCHASED pairs, and never carries status to new recipient", () => {
    // 6-cycle p0->p1->p2->p3->p4->p5->p0. p5 leaves.
    // Force p4->p0 to be excluded, and p0->p1 is DELIVERED while p1->p2, p2->p3 are PURCHASED.
    // Wait: if p5 leaves and p4 excludes p0, p4 can go to p1 (breaking p0->p1 DELIVERED) OR p4 goes to p2 (breaking p1->p2) etc.
    // Let's check: with p4 excluding p0, p0->p1 (DELIVERED), p1->p2 (PURCHASED), p2->p3 (PURCHASED), p3->p4 (ASSIGNED):
    // Keep p0->p1 (1M) + p1->p2 (10k) + p2->p3 (10k): then p3 must go to p4, p4 must go to p0 (excluded!).
    // So one of them MUST break. Keeping p0->p1 (DELIVERED) beats keeping both p1->p2 and p2->p3!
    // Specifically: p0->p1 (DELIVERED), p1->p2 (PURCHASED), p2->p3 (PURCHASED), p3->p4, p4->p0 (excluded).
    // Valid 5-cycle keeping p0->p1 AND p1->p2 AND p3->p4? Wait: p0->p1->p2->p4->p3->p0? No, p2->p4 breaks p2->p3, keeps p3->p4? No, 3->0, 4->3 (swap? no, 2->4->3->0 is 5-cycle: 0->1->2->4->3->0!).
    // In 0->1->2->4->3->0, p0->p1 (DELIVERED) AND p1->p2 (PURCHASED) are BOTH kept! Only p2->p3 (PURCHASED) is lost.
    // Instead, make p2->p3 DELIVERED and p0->p1 + p1->p2 PURCHASED:
    // If p4 excludes p0, keeping p2->p3 (DELIVERED) forces p4->p1 or p4->p2 -> breaks at least one PURCHASED, never sacrifices DELIVERED!
    const ids = makeIds(6);
    const prev = cyclePrev(ids, { p0: "PURCHASED", p1: "PURCHASED", p2: "DELIVERED" });
    const remaining = ids.filter((id) => id !== "p5").map((id) =>
      id === "p4" ? person(id, { excludes: ["p0"] }) : person(id),
    );
    const res = previewRecovery({ ...makeInput(remaining), previous: prev }, createSeededRng(7));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(validateAssignment(makeInput(remaining), res.assignments)).toEqual({ valid: true, errors: [] });
    expect(res.assignments.find((a) => a.giverId === "p2")).toMatchObject({
      recipientId: "p3",
      giftStatus: "DELIVERED",
    });
    expect(res.shippedAffected).toBe(0);
    // Any changed giver must reset giftStatus to ASSIGNED
    for (const a of res.assignments) {
      const old = prev.find((p) => p.giverId === a.giverId && p.recipientId === a.recipientId);
      expect(a.giftStatus).toBe(old ? old.giftStatus : "ASSIGNED");
    }
  });

  it("handles multiple simultaneous withdrawals in a 40-person draw", () => {
    const ids = makeIds(40);
    const prev = cyclePrev(ids, {
      p0: "SHIPPED",
      p5: "DELIVERED",
      p10: "PURCHASED",
      p19: "PURCHASED", // p20 withdraws
      p21: "SHIPPED",   // p21 withdraws
    });
    const remaining = ids.filter((id) => id !== "p20" && id !== "p21").map((id) => person(id));
    const res = previewRecovery({ ...makeInput(remaining), previous: prev }, createSeededRng(1));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(validateAssignment(makeInput(remaining), res.assignments)).toEqual({ valid: true, errors: [] });
    expect(res.assignments.find((a) => a.giverId === "p0")).toMatchObject({ recipientId: "p1", giftStatus: "SHIPPED" });
    expect(res.assignments.find((a) => a.giverId === "p5")).toMatchObject({ recipientId: "p6", giftStatus: "DELIVERED" });
    expect(res.assignments.find((a) => a.giverId === "p10")).toMatchObject({ recipientId: "p11", giftStatus: "PURCHASED" });
    // p19->p20 (PURCHASED) was lost; p20->p21 (ASSIGNED) lost; p21->p22 (SHIPPED) lost
    expect(res.purchasedAffected).toBe(1);
    expect(res.shippedAffected).toBe(1);
    expect(res.preserved).toBe(37);
    expect(res.changed).toBe(1); // p19 -> p22
  });

  it("assigns a newly joined person during recovery without breaking kept pairs", () => {
    const ids = makeIds(6);
    const prev = cyclePrev(ids, { p0: "SHIPPED", p1: "PURCHASED" });
    // p4 leaves, new6 joins
    const remaining = [...ids.filter((id) => id !== "p4"), "new6"].map((id) => person(id));
    const res = previewRecovery({ ...makeInput(remaining), previous: prev }, createSeededRng(3));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(validateAssignment(makeInput(remaining), res.assignments)).toEqual({ valid: true, errors: [] });
    expect(res.assignments.find((a) => a.giverId === "p0")).toMatchObject({ recipientId: "p1", giftStatus: "SHIPPED" });
    expect(res.assignments.find((a) => a.giverId === "p1")).toMatchObject({ recipientId: "p2", giftStatus: "PURCHASED" });
    expect(res.assignments.find((a) => a.giverId === "new6")?.giftStatus).toBe("ASSIGNED");
  });
});
