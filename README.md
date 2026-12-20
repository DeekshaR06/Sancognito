<div align="center">
  <img src="apps/web/public/sancognito-logo.png" alt="Sancognito logo" width="180" />
  <h1>Sancognito <small>(SantaShift)</small></h1>
  <p><em>A fairer draw. A thoughtful gift. A better Christmas connection.</em></p>
  <p>
    A privacy-first, budget-aware Secret Santa web app for friends near or far,<br />
    built for <strong>WeMakeDevs × AWS Winter Hacks</strong> (17–20 Dec 2026).
  </p>
</div>

> **Naming note:** The web application is branded **Sancognito**, while the repository, npm workspaces, and AWS CloudFormation/SAM stack use the project name **SantaShift**.

---

## Why Sancognito?

Most Secret Santa apps only draw random names. When friends live in different cities, budgets vary quietly, or someone drops out after gifts are already bought, a plain random draw breaks down.

Sancognito focuses on the combination of four things:

- **GiftFit (private budget compatibility)** — Each participant privately enters their spending range (clipped to the event's budget). A Santa is matched to a recipient only if at least one *practical* wishlist item overlaps the giver's range (or the recipient chooses *"Surprise me"*). Dream gifts are shared for inspiration and never affect matching.
- **ConnectionFit (strict boundaries + mutual reconnect)** — Private two-way exclusions are strictly enforced without needing a reason. Mutual *"reconnect"* nominations are treated as a soft preference; one-sided nominations are silently ignored.
- **CommitmentGuard (Santa Rescue)** — If someone withdraws or is removed after the draw, the system computes a new valid draw that preserves shipped/delivered gifts first, then purchased gifts, then other unchanged pairs. The organizer sees **counts only** and must confirm before anything changes. A purchase is never reassigned to a new recipient, and cancelling keeps the original draw intact.
- **Participation readiness** — Invited friends enter the draw only after accepting their private invite link and completing the required profile steps (displayed as lights on the group's string of lights).

---

## Key Features

- **Nearby & Long-Distance modes:** Choose between in-person gift swaps (`NEARBY`) or shipping across cities (`LONG_DISTANCE`) with gift progress tracking (`ASSIGNED → PURCHASED → SHIPPED → DELIVERED`).
- **Swap-free, valid draws:** Everyone gives once and receives once, with no self-gifting and **no two-person swaps** (every cycle has at least 3 participants). Impossible draws are reported safely without publishing partial results.
- **Organizer-blind privacy:**
  - Participants see only their own recipient, and only the optional details that recipient chose to share (`city`, questionnaire answers, dream gifts).
  - Organizers see aggregate counts only — no API endpoint returns the full assignment map, spending ranges, exclusions, or nominations.
  - Invitation codes are single-use, random, and stored only as SHA-256 hashes.
- **Guided onboarding & festive UI:** 5-step wishlist setup, interactive landing demos (`RescueDemo` and `ShareDemo`), present-opening reveal animations, and a dedicated Santa Rescue workflow.
- **Timed reveal:** Blocked until the event's `revealDate` (India Standard Time) and triggered once. Each participant sees only who their own Santa was.
- **Retention & deletion:** On reveal, private items (participants, invitations, assignments, previews, notices) are scheduled for DynamoDB TTL expiry **30 days** later. Organizers can delete an event and participants can delete their own data at any time.

---

## Architecture

```mermaid
flowchart LR
  U[Browser: React + Vite on AWS Amplify Hosting] -->|Sign up / Sign in| C[Amazon Cognito]
  U -->|Bearer ID token| A[API Gateway HTTP API + JWT Authorizer]
  A --> L[AWS Lambda: Node.js 24, TypeScript]
  L --> D[(Amazon DynamoDB, on-demand)]
  L -. bundled via esbuild .-> M[packages/matching: pure TypeScript]
  L --> W[CloudWatch Logs, Alarms & Dashboard]
```

- **Auth & security:** API Gateway validates Cognito JWTs (issuer + audience) before Lambda runs. Lambda reads the user ID exclusively from the verified token (`sub`) and enforces role/membership checks plus Zod validation on every request. Unauthenticated `OPTIONS` preflight requests are routed directly so browser CORS works cleanly.
- **Concurrency control:** Event mutations use conditional DynamoDB writes against `stateVersion`. Santa Rescue previews bind to the `stateVersion` at preview time and fail with `409 STALE_PREVIEW` if anything changed before commit.
- **Observability & cost controls:** Serverless on-demand billing only (no EC2, RDS, NAT, or paid SMS), API Gateway throttling (burst 50 / 25 req/s), 14-day Lambda log retention, alarms on Lambda errors and API 5xx, and a `SantaShift` CloudWatch dashboard. Logs never include request bodies, emails, budgets, exclusions, or assignments.

---

## Matching Engine (`packages/matching`)

Pure TypeScript with zero AWS dependencies and seeded randomness support for testing (`crypto.randomInt` in production, `createSeededRng` in tests):

1. **Hopcroft-Karp pre-check:** Quickly proves when no valid perfect matching exists.
2. **Hungarian algorithm:** Solves for the maximum-scoring assignment across eligible pairs.
3. **Best-first branch-and-bound:** Eliminates two-person swaps (`x[i][j] + x[j][i] <= 1`) by branching on `forbid i→j` vs. `forbid j→i`.
4. **Depth-first dive fallback:** If the search budget (`maxNodes = 5000`) is reached on heavily tied inputs (e.g. 13+ disjoint mutual-nomination pairs), resolves swaps greedily while keeping all hard constraints satisfied (`optimal: false`).

**Santa Rescue priority weights** (designed for up to 40 participants):

| Preserved condition | Score weight |
|---|---:|
| Kept `SHIPPED` / `DELIVERED` pair | `1,000,000` |
| Kept `PURCHASED` pair | `10,000` |
| Any other kept pair | `100` |
| Mutual reconnect nomination | `1` |

See [docs/MATCHING_ALGORITHM.md](docs/MATCHING_ALGORITHM.md) for full details.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** (`apps/web`) | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query 5, React Hook Form, Zod, Lucide Icons, AWS Amplify Auth |
| **Backend** (`services/api`) | AWS Lambda (Node.js 24, arm64), TypeScript, esbuild, AWS SDK v3 for DynamoDB |
| **Auth & API** | Amazon Cognito (User Pool + SRP/password auth), API Gateway HTTP API |
| **Database** | Amazon DynamoDB (single-table design, `gsi1`, on-demand, TTL) |
| **Infrastructure** | AWS SAM (`infrastructure/template.yaml`), AWS Amplify Hosting (`amplify.yml`, `amplify.jsonc`), Amazon CloudWatch |
| **Testing** | Vitest 5 (unit, flow, brute-force cross-check, 40-person stress tests, live API E2E) |

---

## Repository Structure

```text
santashift/
├── apps/web/               # Sancognito React + Vite frontend
├── services/api/           # AWS Lambda HTTP API (29 routes) + esbuild bundler
├── packages/
│   ├── contracts/          # Shared Zod schemas and TypeScript API contracts
│   └── matching/           # Pure TypeScript swap-free solver & Santa Rescue engine
├── infrastructure/
│   └── template.yaml       # AWS SAM template (Cognito, API, Lambda, DynamoDB, CloudWatch)
├── tests/e2e/              # Live API end-to-end smoke tests (b/ and c/)
├── scripts/                # Synthetic test user creation & demo data seeding
├── docs/                   # Architecture, API, DB, matching, deployment & AI usage docs
├── amplify.yml             # AWS Amplify monorepo build spec
└── amplify.jsonc           # SPA fallback config for client-side React Router routes
```

---

## Getting Started

### Prerequisites
- **Node.js 22+** (see `.nvmrc`) and **npm**
- For AWS deployment: **AWS CLI** and **AWS SAM CLI**

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy [.env.example](.env.example) to `apps/web/.env.local` and fill in your deployed AWS stack outputs (never commit real values):

```env
VITE_API_URL=https://<api-id>.execute-api.ap-south-1.amazonaws.com
VITE_USER_POOL_ID=<user-pool-id>
VITE_USER_POOL_CLIENT_ID=<user-pool-client-id>
```

> **Note:** The web app requires these three Cognito/API values at runtime and shows a configuration prompt if they are missing.

### 3. Run the web app locally
```bash
npm run dev -w @santashift/web
```

### 4. Typecheck, test, and build
```bash
npm run typecheck
npm test
npm run build
```

To bundle the Lambda API (`services/api/dist`):
```bash
npm run bundle:api
```

---

## Deployment

### Backend (AWS SAM, `ap-south-1`)
> Always bundle with `npm run bundle:api` rather than running `sam build`, so workspace packages resolve cleanly via esbuild.

```bash
npm install
npm run bundle:api
cd infrastructure
sam deploy --guided   # first deploy; afterwards: sam deploy
```

Stack outputs: `ApiUrl`, `UserPoolId`, `UserPoolClientId`, `TableName`, `DashboardName`.

### Seed demo accounts & data (optional)
In PowerShell:
```powershell
$env:USER_POOL_ID="<UserPoolId>"
$env:USER_POOL_CLIENT_ID="<UserPoolClientId>"
$env:API_URL="<ApiUrl>"
$env:TEST_USER_PASSWORD="<password>"

node scripts/create-test-users.mjs
node scripts/seed-demo.mjs --rescue --reveal
```

### Frontend (AWS Amplify Hosting)
1. Connect this repository (`main` branch) in Amplify Hosting as a monorepo with app root `apps/web` (build steps live in [amplify.yml](amplify.yml)).
2. Set `VITE_API_URL`, `VITE_USER_POOL_ID`, `VITE_USER_POOL_CLIENT_ID`, and `AMPLIFY_MONOREPO_APP_ROOT=apps/web` in Amplify environment variables.
3. Keep [amplify.jsonc](amplify.jsonc) at the repository root so client-side routes (such as `/join/:eventId/:code`) fall back to `index.html`.
4. Tighten CORS after your first Amplify deploy:
   ```bash
   sam deploy --parameter-overrides AllowedOrigin=https://<your-amplify-domain>
   ```

Full instructions: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## API Overview

All **29 endpoints** are implemented in [services/api/src/routes.ts](services/api/src/routes.ts) and defined in [docs/API_CONTRACT.md](docs/API_CONTRACT.md):

| Group | Count | Endpoints |
|---|---:|---|
| **Events** | 5 | `POST /events`, `GET /events`, `GET /events/{id}`, `POST .../close`, `DELETE /events/{id}` |
| **Invitations** | 5 | `POST/GET .../invitations`, `POST .../invitations/{inviteId}/resend`, `POST .../join`, `POST .../decline` |
| **Profile** | 4 | `GET/PUT .../me/profile`, `GET .../members`, `DELETE .../me` |
| **Draw** | 3 | `POST .../close-registration`, `POST .../draw/preview`, `POST .../draw` |
| **Participant & Summary** | 4 | `GET .../my-assignment`, `PATCH .../my-assignment/status`, `GET .../organizer-summary`, `GET .../me/santa-view` |
| **Santa Rescue** | 5 | `POST .../withdraw`, `POST .../participants/{userId}/remove`, `POST .../recovery/preview`, `POST .../recovery/commit`, `POST .../recovery/cancel` |
| **Reveal & Notices** | 3 | `POST .../reveal`, `GET .../my-reveal`, `GET .../me/notifications` |

---

## Verification & Current Status

- **Workspace unit tests (`npm test`):** **109 passing** across 11 test files:
  - `@santashift/api`: 53 passed (7 files)
  - `@santashift/contracts`: 6 passed (1 file)
  - `@santashift/matching`: 50 passed (3 files, including brute-force checks and 26-/40-person mutual-nomination stress tests)
- **Live AWS API E2E (`npm run e2e -w @santashift/e2e`):** 10/10 passing across `b/smoke.test.ts` and `c/smoke.test.ts` against the deployed API (see [docs/TESTING.md](docs/TESTING.md) and [docs/API_STATUS.md](docs/API_STATUS.md)).

### Known limitations
- **Invite delivery:** Invitations are private links shared manually by the organizer (no automated email sending).
- **Exchange mode storage:** `NEARBY` / `LONG_DISTANCE` falls back to browser `localStorage` when not returned by the API.
- **Organizer-blind scope:** Blindness is enforced at the application/API layer; the AWS account owner still has database access.
- **Scale & optimality:** Matching is brute-force cross-checked up to 7 participants and stress-tested up to 40; beyond 40 participants, lexicographic priority separation is not guaranteed. No formal load test has been run.
- **Auth & CORS defaults:** `AllowedOrigin` defaults to `*` until tightened to the Amplify domain; `ALLOW_USER_PASSWORD_AUTH` is enabled on the Cognito app client for synthetic E2E testing.
- **TTL lag:** DynamoDB TTL deletion typically runs within ~48 hours after expiry.
- **Not yet verified on live AWS:** Event deletion, self-data deletion, TTL expiry, close exchange, participant removal, and recovery cancel are currently verified by in-memory tests only.
- **Out of scope:** Anonymous Q&A, gift reservation, one-phone mode, group gifting, marketplace/couriers, and localization.

---

## Documentation

| Doc | Contents |
|---|---|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Request flow, privacy model, monitoring, cost controls |
| [API_CONTRACT.md](docs/API_CONTRACT.md) | Full request/response contract for all 29 endpoints |
| [API_STATUS.md](docs/API_STATUS.md) | Endpoint build & AWS verification status |
| [DATABASE.md](docs/DATABASE.md) | Single-table DynamoDB schema, GSIs, concurrency & TTL |
| [MATCHING_ALGORITHM.md](docs/MATCHING_ALGORITHM.md) | GiftFit, swap-free solver, DFS fallback & Santa Rescue weights |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | SAM backend, demo seeding & Amplify Hosting guide |
| [TESTING.md](docs/TESTING.md) | Matching stress-test & live API E2E report |
| [AI_USAGE.md](docs/AI_USAGE.md) | Disclosure of AI tools used during development |

---

## AI Usage Disclosure

No AI/LLM features run inside the product itself. Development used AI coding assistance for planning, scaffolding, implementation, tests, and documentation drafts, with human review and verification — see [docs/AI_USAGE.md](docs/AI_USAGE.md) for details.

## License

Released under the [MIT License](LICENSE).
