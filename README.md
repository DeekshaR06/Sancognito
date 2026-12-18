# SantaShift

A fairer draw. A thoughtful gift. A better Christmas connection.

Budget-aware Secret Santa on AWS for WeMakeDevs x AWS Winter Hacks (17 to 20 Dec 2026).

**Status: scaffold only.** The workspaces, shared contracts and an API skeleton exist. Endpoints return
`501 NOT_IMPLEMENTED` and the matching functions are stubs. This README will be updated as features land.

## Setup (Windows PowerShell or any shell)

```
npm install
npm run typecheck
npm test
npm run build
```

Requires Node.js 22 or newer (24 recommended).

## Layout

- `apps/web` React app (Part A)
- `services/api` Lambda API (Part B; participant endpoints Part C)
- `infrastructure` AWS SAM template (Part B)
- `packages/contracts` shared types and validation (Part B)
- `packages/matching` matching engine (Part C)
- `tests/e2e` API tests against the deployed app

## Deploy (Part B)

```
npm run bundle:api
cd infrastructure
sam deploy --guided
```

Do not run `sam build`: the API is bundled with esbuild so the npm workspace packages resolve locally.
