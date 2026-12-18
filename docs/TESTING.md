# Testing report (Part C)

Last updated: 18 Dec 2026.

## 1. Matching engine (`packages/matching`)

Tests added in [packages/matching/src/review.test.ts](../packages/matching/src/review.test.ts). Source files in `packages/matching/src` were not modified.

### Command & results

- `npm run typecheck -w @santashift/matching`: **passed** (0 errors).
- `npm run test -w @santashift/matching`: **46 passed, 2 failed** across 3 files (`48` total tests):
  - `src/matching.test.ts`: 1 passed
  - `src/engine.test.ts`: 28 passed
  - `src/review.test.ts`: **17 passed, 2 failed**

### What passed in `review.test.ts` (17/19)

- **Exclusions:** bilateral enforcement from one-sided declarations, ignoring self/unknown exclusion IDs, rejecting two isolated 2-person clusters (`NO_VALID_MATCHING`), solving dense exclusions with a single directed 4-cycle.
- **Budgets (GiftFit):** single-point boundary overlaps vs. 1-rupee gaps, zero-rupee budgets (`0..0`), inverted practical item ranges (`priceMin > priceMax`), inverted giver ranges (`spendMin > spendMax`), inverted event budgets (`minBudget > maxBudget`), matching across multiple practical items, detecting impossible isolated 2-person budget tiers (`NO_VALID_MATCHING`).
- **Nominations & impossible cases:** maximizing mutual nominations on a 3-cycle, Hall's marriage violation (`NO_VALID_MATCHING`), consistent `TOO_FEW` across `checkFeasibility`, `generateDraw`, and `previewRecovery` for 0, 1, and 2 people.
- **40-person scale:** 10 isolated 4-person exclusion clusters (`10 x 4`-cycles), 40-person mixed budgets + practical items + exclusions + sparse mutual nominations, `checkFeasibility` on 40 open people, `checkFeasibility` + `generateDraw` on a 40-person symmetric column-order swap trap.
- **Santa Rescue (`previewRecovery`):** `DELIVERED`/`SHIPPED` prioritized over multiple `PURCHASED` pairs, status reset to `ASSIGNED` on changed recipients, multiple simultaneous withdrawals in a 40-person draw, and assigning a newly joined participant during recovery without breaking preserved pairs.

### What failed in `review.test.ts` (2/19 — engine bug found)

1. **`40 people with 20 disjoint mutual-nomination pairs`** (`review.test.ts`)
   - **Input:** `budget = { minBudget: 300, maxBudget: 1500 }`, `people = p0..p39` where every `p(2k)` and `p(2k+1)` have `spendMin: 300, spendMax: 1500, surpriseMe: true, excludes: []`, and `nominates: [partner]` mutually (`p0 <-> p1`, `p2 <-> p3`, ..., `p38 <-> p39`), `rng = createSeededRng(1)`.
   - **Expected:** Valid swap-free draw (`ok: true`, e.g., any single 40-cycle or 3+ cycles; the graph is completely open).
   - **Actual:** `{ ok: false, reason: "SEARCH_LIMIT_REACHED" }` (1189ms).
2. **`26 people with 13 disjoint mutual-nomination pairs`** (`review.test.ts`)
   - **Input:** Same setup for `p0..p25` (13 disjoint mutual-nomination pairs), `rng = createSeededRng(1)`.
   - **Expected:** `{ ok: true, ... }`.
   - **Actual:** `{ ok: false, reason: "SEARCH_LIMIT_REACHED" }` (562ms).

**Root cause:** In `packages/matching/src/solver.ts`, each mutual-nomination pair `(2k, 2k+1)` adds `+1` to both directions in `scoreMatrix`, so the unconstrained Hungarian relaxation selects `k` 2-cycles (swaps). Best-first branch-and-bound branches on `forbid[a][b]` vs `forbid[b][a]` one swap at a time; because both branches have the same integer score drop, the search explores on the order of `2^k` near-tied nodes. For `k >= 13` (26+ people), `2^13 = 8192 > DEFAULT_MAX_NODES (5000)`, hitting `SEARCH_LIMIT_REACHED`. Meanwhile `checkFeasibility` returns `{ feasible: true }` for these inputs (because it zeroes all edge scores), so Draw Preview reports feasible while Draw fails with `409 SEARCH_LIMIT_REACHED`.

## 2. Live API E2E tests (`tests/e2e/c`)

Tests written in [tests/e2e/c/smoke.test.ts](../tests/e2e/c/smoke.test.ts) using [tests/e2e/helpers.ts](../tests/e2e/helpers.ts) and `@santashift/contracts`.

### Coverage implemented

1. **Organizer-only draw controls:** `POST /draw/preview`, `POST /close-registration`, `POST /draw` return `403` for non-organizers and `404` for strangers; organizer succeeds.
2. **Assignment isolation:** `401` without token, `404` for strangers and withdrawn members, each participant gets only their own distinct recipient, exclusions respected, `GET /organizer-summary` returns counts only (`403` for non-organizers).
3. **One-step gift status progression:** `PATCH /my-assignment/status` rejects skipping (`ASSIGNED -> SHIPPED`, `ASSIGNED -> DELIVERED`), rejects backward steps (`DELIVERED -> SHIPPED`, `PURCHASED -> ASSIGNED`), rejects invalid strings (`400`), and allows `ASSIGNED -> PURCHASED -> SHIPPED -> DELIVERED` only.
4. **Organizer-only Santa Rescue recovery:** after a participant withdraws (`RECOVERY_PENDING`), non-organizers and withdrawn users get `403` (strangers `404`) on `POST /recovery/preview`, `/recovery/commit`, `/recovery/cancel`; organizer preview returns counts only; cancelling keeps `drawVersion: 1` and makes the cancelled `previewId` return `409 STALE_PREVIEW`; confirming a fresh preview advances to `drawVersion: 2` and rejects re-commit (`409`).
5. **Reveal gating & one-time execution:** `POST /reveal` returns `409` before `revealDate` (IST) and `403` for non-organizers; `GET /my-reveal` returns `403` before reveal; on/after `revealDate`, organizer reveal transitions event to `COMPLETED` / `REVEALED` once (`409` on second call), each participant sees only their own Santa, and gift status updates are blocked afterwards (`409`).
6. **Private field & `shareWithSanta` protection:** asserts `spendMin`, `spendMax`, `excludes`, `nominates`, `giverId`, `recipientId`, `organizerId`, and `inviteCode` never appear in event, member, assignment, santa-view, summary, recovery-preview, or reveal responses, and verifies `shareWithSanta: { city: false, questionnaire: false, dream: false }` omits `city`, `questionnaire`, and `dream`.

### Command & results

- `npm run typecheck -w @santashift/e2e`: **passed** (0 errors).
- `npm run e2e -w @santashift/e2e` (against deployed AWS API `ef6qlbtvz9.execute-api.ap-south-1.amazonaws.com`, 18 Dec 2026): **2 files passed, 10/10 tests passed** (14.27s total):
  - `b/smoke.test.ts`: **5/5 passed** (4674ms)
  - `c/smoke.test.ts`: **5/5 passed** (13358ms)
    - `only the organizer can close registration, preview draw, and draw` (709ms)
    - `nobody can read another person's assignment and responses never contain private fields` (2297ms)
    - `gift status moves one step forward only` (1111ms)
    - `only the organizer can preview, confirm and cancel recovery` (2040ms)
    - `reveal is blocked before the reveal date and works once on or after the date` (1484ms)

## 3. Known limits

- `c/smoke.test.ts` tests the live API with synthetic demo accounts (`Asha`–`Farhan`) and cleans up its created events via `DELETE /events/{eventId}`; endpoints not explicitly exercised by `c/smoke.test.ts` include `DELETE /me`, `POST /close`, `POST /participants/{userId}/remove`, `POST /decline`, `POST /invitations/{inviteId}/resend`, and 30-day DynamoDB TTL expiry.
- Matching engine `SCORE` weights (`SHIPPED_OR_DELIVERED = 1_000_000`, `PURCHASED = 10_000`, `KEPT = 100`, `MUTUAL = 1`) and `eps < 0.01/edge` are designed for up to **40 people**; beyond 40 people, lexicographic priority separation is not guaranteed, and with 13+ disjoint mutual-nomination pairs (26+ people), `solveScored` hits `SEARCH_LIMIT_REACHED` with `maxNodes = 5000`.
- `package-lock.json` had a pre-existing unstaged modification in the working tree before Part C edits; it was left untouched per rules.
