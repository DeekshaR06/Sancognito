# Architecture

```mermaid
flowchart LR
  U[Browser: React app on AWS Amplify Hosting] -->|sign up / sign in| C[Amazon Cognito]
  U -->|Bearer ID token| A[API Gateway HTTP API + JWT authorizer]
  A --> L[AWS Lambda: Node.js 24, TypeScript]
  L --> D[(DynamoDB, on-demand)]
  L -. bundled in .-> M[packages/matching: pure TypeScript]
  L --> W[CloudWatch logs, alarms, dashboard]
```

## How a request flows
1. The user signs in with Cognito; the web app gets an ID token.
2. API Gateway checks the token (issuer and audience) before Lambda runs.
3. Lambda takes the user id only from the verified token (`sub`). It never trusts an id in the request.
4. The handler checks the user belongs to the event and has the right role, validates the body with the shared schemas, and reads or writes DynamoDB with conditional writes.
5. Draw and recovery call the matching package, then re-validate the result before anything is saved.

## Privacy model
- A participant gets back only their own recipient, and only the fields the recipient chose to share.
- The organizer gets counts only. No endpoint returns the full assignment map, spending ranges, exclusions or nominations.
- Invitation codes are random, single-use, and stored only as hashes. A code is a way in, never authorization.
- Logs contain only error names and short messages, never request bodies, emails, budgets, exclusions or assignments.
- "Organizer-blind" applies to the app. Whoever owns the AWS account can technically read the database.

## Monitoring (CloudWatch)
Lambda logs (14-day retention), alarms on Lambda errors and API 5xx, and a `SantaShift` dashboard with invocations, errors, duration, API requests, 4xx/5xx and latency.

## Cost controls
Serverless and on-demand only (no EC2, RDS, NAT or paid SMS). API Gateway throttling (burst 50, 25 per second).

## Repository
`apps/web` (React), `services/api` (Lambda), `packages/contracts` (shared types), `packages/matching` (engine), `infrastructure` (SAM), `tests/e2e`, `scripts`, `docs`.
