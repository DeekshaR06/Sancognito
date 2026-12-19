// OWNER: Part C's package (written by Part B for the hackathon timeline). Pure TypeScript:
// no AWS, network, clock or Math.random. Randomness comes only from the rng argument.
import { assertUniqueIds, buildEligibilityGraph, eligibilityMatrix, isEligible, isMutual } from "./graph";
import { solveScored } from "./solver";
import type {
  DrawInput, DrawResult, Feasibility, Options, Pair, Previous, RecoveryInput, RecoveryResult, Rng, Validation,
} from "./types";

export * from "./types";
export { createSeededRng } from "./rng";
export { buildEligibilityGraph };

const DEFAULT_MAX_NODES = 5000;

// Recovery priorities (lexicographic for up to 40 people): keeping a shipped/delivered pair beats
// any number of purchased pairs, which beat any number of other kept pairs, which beat reconnect bonuses.
export const SCORE = { SHIPPED_OR_DELIVERED: 1_000_000, PURCHASED: 10_000, KEPT: 100, MUTUAL: 1 } as const;

function scoreMatrix(input: DrawInput, kept?: Map<string, Previous["giftStatus"]>) {
  const E = eligibilityMatrix(input);
  const P = input.people;
  return E.map((row, g) => row.map((ok, r) => {
    if (!ok) return null;
    let s = isMutual(P[g]!, P[r]!) ? SCORE.MUTUAL : 0;
    const st = kept?.get(`${P[g]!.id}\u0000${P[r]!.id}`);
    if (st === "SHIPPED" || st === "DELIVERED") s += SCORE.SHIPPED_OR_DELIVERED;
    else if (st === "PURCHASED") s += SCORE.PURCHASED;
    else if (st === "ASSIGNED") s += SCORE.KEPT;
    return s;
  }));
}

export function checkFeasibility(input: DrawInput, opts?: Options): Feasibility {
  assertUniqueIds(input.people);
  if (input.people.length < 3) return { feasible: false, reason: "TOO_FEW" };
  const zero = eligibilityMatrix(input).map((row) => row.map((ok) => (ok ? 0 : null)));
  const res = solveScored(zero, () => 0, opts?.maxNodes ?? DEFAULT_MAX_NODES);
  return res.ok ? { feasible: true } : { feasible: false, reason: res.reason };
}

export function generateDraw(input: DrawInput, rng: Rng, opts?: Options): DrawResult {
  assertUniqueIds(input.people);
  if (input.people.length < 3) return { ok: false, reason: "TOO_FEW" };
  const res = solveScored(scoreMatrix(input), rng, opts?.maxNodes ?? DEFAULT_MAX_NODES);
  if (!res.ok) return res;
  const assignments: Pair[] = input.people.map((g, i) => ({ giverId: g.id, recipientId: input.people[res.perm[i]!]!.id }));
  return { ok: true, assignments, optimal: res.optimal };
}

export function previewRecovery(input: RecoveryInput, rng: Rng, opts?: Options): RecoveryResult {
  assertUniqueIds(input.people);
  if (input.people.length < 3) return { ok: false, reason: "TOO_FEW" };
  const prev = new Map(input.previous.map((p) => [`${p.giverId}\u0000${p.recipientId}`, p.giftStatus] as const));
  const res = solveScored(scoreMatrix(input, prev), rng, opts?.maxNodes ?? DEFAULT_MAX_NODES);
  if (!res.ok) return res;
  const assignments: Previous[] = input.people.map((g, i) => {
    const recipientId = input.people[res.perm[i]!]!.id;
    const old = prev.get(`${g.id}\u0000${recipientId}`);
    return { giverId: g.id, recipientId, giftStatus: old ?? "ASSIGNED" };
  });
  const keptKeys = new Set(assignments.filter((a) => prev.has(`${a.giverId}\u0000${a.recipientId}`)).map((a) => `${a.giverId}\u0000${a.recipientId}`));
  const lost = input.previous.filter((p) => !keptKeys.has(`${p.giverId}\u0000${p.recipientId}`));
  return {
    ok: true,
    assignments,
    optimal: res.optimal,
    preserved: keptKeys.size,
    changed: assignments.length - keptKeys.size,
    purchasedAffected: lost.filter((p) => p.giftStatus === "PURCHASED").length,
    shippedAffected: lost.filter((p) => p.giftStatus === "SHIPPED" || p.giftStatus === "DELIVERED").length,
  };
}

/** Checks every hard rule on a finished draw. Messages are for internal use, not for end users. */
export function validateAssignment(input: DrawInput, assignments: Pair[]): Validation {
  const errors: string[] = [];
  const byId = new Map(input.people.map((p) => [p.id, p] as const));
  if (byId.size !== input.people.length) errors.push("duplicate person ids in input");
  if (assignments.length !== input.people.length) errors.push("assignment count differs from number of people");
  const gave = new Set<string>(), got = new Set<string>(), map = new Map<string, string>();
  for (const a of assignments) {
    const g = byId.get(a.giverId), r = byId.get(a.recipientId);
    if (!g || !r) { errors.push("assignment references an unknown person"); continue; }
    if (gave.has(a.giverId)) errors.push("a person gives more than once");
    if (got.has(a.recipientId)) errors.push("a person receives more than once");
    gave.add(a.giverId); got.add(a.recipientId); map.set(a.giverId, a.recipientId);
    if (a.giverId === a.recipientId) errors.push("self assignment");
    else if (!isEligible(g, r, input.budget)) errors.push("an assignment breaks an exclusion or budget rule");
  }
  for (const p of input.people) {
    if (!gave.has(p.id)) errors.push("a person does not give");
    if (!got.has(p.id)) errors.push("a person does not receive");
  }
  for (const [g, r] of map) if (g < r && map.get(r) === g) errors.push("two-person swap");
  return { valid: errors.length === 0, errors: [...new Set(errors)] };
}
