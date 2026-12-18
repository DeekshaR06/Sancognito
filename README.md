# SantaShift

*A fairer draw. A thoughtful gift. A better Christmas connection.*

A Secret Santa web app for friends in different cities, built for WeMakeDevs x AWS Winter Hacks (17 to 20 Dec 2026).

## What it does (implemented)
- **Participation readiness:** invited people become part of the draw only when they accept and complete the mandatory profile.
- **GiftFit:** each person privately sets a spending range. A giver can be matched to a recipient only if a practical wishlist item fits the giver's range (or the recipient chose "Surprise me"). Dream gifts never affect matching.
- **Boundaries:** private two-way exclusions are absolute. Mutual "reconnect" nominations are a soft preference; one-sided ones are ignored.
- **Valid draws only:** everyone gives once and receives once, no self-gifting, and no two-person swaps (so every cycle has at least three people). Impossible draws are reported safely and nothing partial is published.
- **Santa Rescue (CommitmentGuard):** when someone leaves after the draw, the system computes a new valid draw that keeps shipped gifts first, then purchased gifts, then as many other pairs as possible. The organizer sees counts only and must confirm. A purchase is never moved to a new recipient. Cancelling keeps the old draw.
- **Privacy:** each person sees only their own recipient; the organizer sees counts only; the final reveal shows each person only their own Santa.
- **Retention and deletion:** private data expires 30 days after the reveal; organizers can delete an event and people can delete their data.

## Stack
React + TypeScript + Vite + Tailwind (AWS Amplify Hosting), Amazon Cognito, API Gateway HTTP API, AWS Lambda (Node.js 24, TypeScript), Amazon DynamoDB, Amazon CloudWatch, AWS SAM.

## Repository
`apps/web`, `services/api`, `packages/contracts`, `packages/matching`, `infrastructure`, `tests/e2e`, `scripts`, `docs`. See `docs/ARCHITECTURE.md`, `docs/API_CONTRACT.md`, `docs/DATABASE.md`, `docs/MATCHING_ALGORITHM.md`, `docs/DEPLOYMENT.md`, `docs/API_STATUS.md`, `docs/AI_USAGE.md`.

## Run locally
```
npm install
npm run typecheck
npm test
```
Deployment steps: `docs/DEPLOYMENT.md`.

## Differentiation (honest wording)
Name drawing, wishlists, budgets, exclusions, anonymous questions, impossible-draw detection, dropout handling and reveals exist in other apps. SantaShift's focus is the combination of: GiftFit (private spend ranges checked against practical wishlist prices before the draw), ConnectionFit (mutual-consent reconnection with strict boundaries), CommitmentGuard (purchase-aware recovery with a preview and organizer confirmation) and participation readiness.

## Status and known limitations
- Backend: all 29 endpoints are built and tested (see `docs/API_STATUS.md`). The core flow was run on the deployed AWS API with synthetic accounts.
- The frontend is being built separately; this README will be updated when it is connected and deployed. Nothing here claims a deployed web URL.
- Invitations are private links the organizer shares (no email sending).
- "Organizer-blind" means blind through the app; the AWS account owner can read the database.
- Matching cross-checked by brute force up to 7 people and exercised up to 40; no formal load test.
- CORS allows any origin until the Amplify domain is set; the test client allows password sign-in for synthetic accounts.
- Retention uses DynamoDB TTL, which can lag up to about two days.
- Anonymous Q&A, gift reservation, one-phone mode, group gifting, marketplace, couriers and other languages are not built.
