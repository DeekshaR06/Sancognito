# Team work split

| Part | Person | Owns |
|---|---|---|
| A | Frontend | `apps/web/**` |
| B | AWS backend | `services/api/**` (except `features/participant`), `infrastructure/**`, `packages/contracts/**`, `tests/e2e/b`, root files |
| C | Matching and testing | `packages/matching/**`, `services/api/src/features/participant/**`, `tests/e2e/c`, `docs/MATCHING_ALGORITHM.md`, `docs/TESTING.md` |

Only Part B changes dependencies, `package-lock.json`, the SAM template and shared contracts.
