// OWNER: Part C. Signatures are agreed with Part B; do not change without asking.
export type GiftStatusLite = "ASSIGNED" | "PURCHASED" | "SHIPPED" | "DELIVERED";
export interface PriceRange { priceMin: number; priceMax: number }
export interface Person {
  id: string;
  spendMin: number;
  spendMax: number;
  surpriseMe: boolean;
  practical: PriceRange[];
  excludes: string[];
  nominates: string[];
}
export interface DrawInput { budget: { minBudget: number; maxBudget: number }; people: Person[] }
export interface Pair { giverId: string; recipientId: string }
export interface Previous extends Pair { giftStatus: GiftStatusLite }
export type Rng = (maxExclusive: number) => number;
export type Reason = "TOO_FEW" | "NO_VALID_MATCHING" | "SEARCH_LIMIT_REACHED";
export interface Options { maxNodes?: number }
export type EligibilityGraph = Record<string, string[]>;
export type Feasibility = { feasible: boolean; reason?: Reason };
/** optimal=false: the exact search ran out of budget; the draw is valid but soft preferences may not be maximal. */
export type DrawResult = { ok: true; assignments: Pair[]; optimal?: boolean } | { ok: false; reason: Reason };
export type RecoveryInput = DrawInput & { previous: Previous[] };
export type RecoveryResult =
  | { ok: true; assignments: Previous[]; preserved: number; changed: number; purchasedAffected: number; shippedAffected: number; optimal?: boolean }
  | { ok: false; reason: Reason };
export type Validation = { valid: boolean; errors: string[] };
