# Deployment

## Backend (AWS SAM, region ap-south-1)
```
npm install
npm run bundle:api
cd infrastructure
sam deploy --guided      # first time only; afterwards: sam deploy
```
Never run `sam build`; the API is bundled with esbuild (`services/api/build.mjs`) so the npm workspace packages resolve locally.
Outputs: `ApiUrl`, `UserPoolId`, `UserPoolClientId`, `TableName`, `DashboardName`.

## Demo accounts and data
```
$env:USER_POOL_ID="..."; $env:USER_POOL_CLIENT_ID="..."; $env:API_URL="..."; $env:TEST_USER_PASSWORD="..."
node scripts/create-test-users.mjs
node scripts/seed-demo.mjs --rescue --reveal     # set $env:REVEAL_DATE to today or earlier to test the reveal
```

## Frontend (AWS Amplify Hosting)
1. Amplify console, Host web app, GitHub, pick the repository and the `main` branch. Tick "my app is a monorepo" and set the app root to `apps/web`. The repository's `amplify.yml` holds the build steps.
2. Set `VITE_API_URL`, `VITE_USER_POOL_ID`, and `VITE_USER_POOL_CLIENT_ID` from the backend stack outputs `ApiUrl`, `UserPoolId`, and `UserPoolClientId`, respectively. Also set `VITE_USE_MOCKS=false` and `AMPLIFY_MONOREPO_APP_ROOT=apps/web`. The build fails with a clear message if any required `VITE_*` value is missing.
3. `apps/web/amplify.jsonc` configures `spa_fallback` to serve `index.html` for client-side routes such as invitation links. Keep this file in the Amplify app root so direct React Router URLs work.
4. After the first deploy, tighten CORS: `sam deploy --parameter-overrides AllowedOrigin=https://<your-amplify-domain>`.

## Checks after deploying
- `curl.exe -i <ApiUrl>/events` returns 401.
- `node scripts/seed-demo.mjs --rescue` completes.
- `npm run e2e -w @santashift/e2e` with the three environment variables set.
