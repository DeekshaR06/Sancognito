// OWNER: Part C. Pure TypeScript: no AWS, network, clock or Math.random.
import type {
  DrawInput, DrawResult, EligibilityGraph, Feasibility, Options, Pair, RecoveryInput, RecoveryResult, Rng, Validation,
} from "./types";
export * from "./types";

const todo = (name: string): never => { throw new Error(`${name} is not implemented yet (Part C)`); };

export function buildEligibilityGraph(_input: DrawInput): EligibilityGraph { return todo("buildEligibilityGraph"); }
export function checkFeasibility(_input: DrawInput, _opts?: Options): Feasibility { return todo("checkFeasibility"); }
export function generateDraw(_input: DrawInput, _rng: Rng, _opts?: Options): DrawResult { return todo("generateDraw"); }
export function previewRecovery(_input: RecoveryInput, _rng: Rng, _opts?: Options): RecoveryResult { return todo("previewRecovery"); }
export function validateAssignment(_input: DrawInput, _assignments: Pair[]): Validation { return todo("validateAssignment"); }
