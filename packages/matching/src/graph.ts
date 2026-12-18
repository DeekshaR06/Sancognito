// Eligibility rules (GiftFit budget rule, bilateral exclusions) and the directed compatibility graph.
import type { DrawInput, EligibilityGraph, Person } from "./types";

type Budget = DrawInput["budget"];

/** Giver's range clipped to the event range, then checked against the recipient's practical wishlist.
 *  Dream gifts are not part of the input, so they can never disqualify anyone. */
export function isBudgetCompatible(giver: Person, recipient: Person, budget: Budget): boolean {
  const lo = Math.max(giver.spendMin, budget.minBudget);
  const hi = Math.min(giver.spendMax, budget.maxBudget);
  if (lo > hi) return false;
  if (recipient.surpriseMe) return true;
  return recipient.practical.some((w) => Math.max(lo, w.priceMin) <= Math.min(hi, w.priceMax));
}

/** Exclusions work both ways: if either person excluded the other, neither may give to the other. */
export function isExcluded(a: Person, b: Person): boolean {
  return a.excludes.includes(b.id) || b.excludes.includes(a.id);
}

export function isEligible(giver: Person, recipient: Person, budget: Budget): boolean {
  return giver.id !== recipient.id && !isExcluded(giver, recipient) && isBudgetCompatible(giver, recipient, budget);
}

/** A reconnect preference exists only when both people nominated each other. */
export function isMutual(a: Person, b: Person): boolean {
  return a.nominates.includes(b.id) && b.nominates.includes(a.id);
}

export function assertUniqueIds(people: Person[]): void {
  if (new Set(people.map((p) => p.id)).size !== people.length) throw new RangeError("Duplicate person id");
}

export function eligibilityMatrix(input: DrawInput): boolean[][] {
  assertUniqueIds(input.people);
  return input.people.map((g) => input.people.map((r) => isEligible(g, r, input.budget)));
}

export function buildEligibilityGraph(input: DrawInput): EligibilityGraph {
  const m = eligibilityMatrix(input);
  const graph: EligibilityGraph = {};
  input.people.forEach((g, i) => {
    graph[g.id] = input.people.filter((_, j) => m[i]![j]).map((r) => r.id);
  });
  return graph;
}
