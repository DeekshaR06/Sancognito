# Matching algorithm

Package: `packages/matching` (pure TypeScript, no AWS). Written for the hackathon timeline; Part C reviews and tests it independently.

## Rules
Hard: no self-assignment; exclusions work both ways; budget compatibility (GiftFit); everyone gives once and receives once; **no two-person swaps**, so every cycle has at least 3 people (several cycles are allowed). Fewer than 3 people is `TOO_FEW`.

Budget compatibility: the giver's range is clipped to the event range. The pair is eligible if the recipient chose Surprise me, or at least one practical item overlaps the clipped range. Dream gifts are not part of the input, so they never affect eligibility.

Soft: a mutual reconnect nomination adds a small score. One-sided nominations are ignored.

## Method
Plain bipartite matching does not forbid swaps, and Hopcroft-Karp alone does not guarantee it. The solver uses:
1. Hopcroft-Karp to prove quickly when not even a perfect matching exists.
2. The Hungarian algorithm for the best-scoring assignment (weighted perfect matching).
3. Best-first branch and bound for the constraint `x[i][j] + x[j][i] <= 1`: if the best assignment contains a swap i<->j, branch into "forbid i->j" and "forbid j->i", re-solve, and continue with the best open branch. The first swap-free solution found is optimal.
4. Results: a draw, `NO_VALID_MATCHING` (the search finished: proven impossible), or `SEARCH_LIMIT_REACHED` (the solve budget `maxNodes`, default 5000, ran out: unknown, not a proof).

Randomness: only through the `rng` argument. Production passes `crypto.randomInt`; tests use `createSeededRng`. Tie-breaking noise is at most 0.01 per edge, so it never outweighs a whole score point.

## Recovery (Santa Rescue)
Edge scores: kept shipped/delivered pair 1,000,000; kept purchased 10,000; any other kept pair 100; mutual nomination 1. For up to 40 people this gives the order: shipped, then purchased, then other unchanged pairs, then reconnect preferences. Kept pairs must still be eligible; hard rules are never relaxed. Unchanged pairs keep their gift status; new pairs start as `ASSIGNED`; a purchase is never carried to a different recipient. `purchasedAffected` and `shippedAffected` count old purchased/shipped pairs that are not kept (including pairs involving the withdrawn person).

## Tested
Unit tests cover the rules above, plus a brute-force cross-check on 300 random cases (feasibility and the number of reconnect pairs agree with a separately written enumeration), and the 8-person demo including a withdrawal. Not claimed: optimality proofs beyond the brute-force range (up to 7 people); performance beyond 40 people.
