# Legi Cloudflare deployment

## Topology

Legi deploys as one Cloudflare Worker that serves the Vite single-page app from Workers Assets and the Hono API from the same origin. Each environment must have its own Worker, D1 database, R2 bucket, secrets, and Google OAuth client.

| Surface | Staging | Production |
| --- | --- | --- |
| Branch | `staging` | `main` |
| Worker | `legi-staging` | `legi` |
| D1 | `legi-control-staging` | `legi-control` |
| R2 | `legi-attachments-staging` | `legi-attachments` |
| GitHub environment | `staging` | `production` |
| Required approval | Optional | Recommended |

The Durable Object class is isolated inside each Worker. D1 holds users, tenants, memberships, and ledger ownership; financial records remain in per-ledger Durable Objects. D1 and Durable Object schema changes are forward-only.

## Access and ownership

You own the Cloudflare account, Cloudflare billing/MFA, GitHub repository administration, Google Cloud project/OAuth consent, and production approval. Codex can own repository implementation, workflow maintenance, release diagnosis, staging deployment, and production deployment after access is granted.

Do not send long-lived credentials in chat. Add them directly to the protected GitHub environments or authenticate the local CLI through its normal browser/keychain flow. Codex cannot recover an account, bypass MFA, or assume payment ownership.

Required access for Codex or another operator:

1. Cloudflare account membership that can edit Workers, D1, and R2. Prefer an account-scoped API token over the Global API Key.
2. A Cloudflare API token with Workers Scripts: Edit, D1: Edit, and Workers R2 Storage: Edit.
3. GitHub admin access to create the `staging` and `production` environments and add their variables/secrets.
4. The Google Web OAuth client ID and secret, plus permission to register redirect URIs in the Google project.

## One-time Cloudflare setup

Authenticate locally and confirm the target account:

```sh
pnpm --filter @legi/worker exec wrangler login
pnpm --filter @legi/worker exec wrangler whoami
```

Create isolated staging and production resources:

```sh
cd apps/worker
pnpm exec wrangler d1 create legi-control-staging
pnpm exec wrangler d1 create legi-control
pnpm exec wrangler r2 bucket create legi-attachments-staging
pnpm exec wrangler r2 bucket create legi-attachments
```

Record the two D1 database IDs printed by Wrangler. Do not reuse one database for both environments.

The deploy workflow attaches each Worker to the custom domain in its `APP_URL` and creates the matching Cloudflare Worker custom-domain route:

- Staging: `https://staging-legi.entix.org`
- Production: `https://legi.entix.org`

The `workers.dev` URLs remain enabled as deployment fallbacks. Change `workers_dev` to `false` after confirming neither callback nor operational tooling depends on them.

## Google OAuth setup

Create separate Google Web application OAuth clients for staging and production. Add this authorized redirect URI to each client, replacing the origin with that environment's `APP_URL`:

```text
https://<APP_URL-host>/api/auth/callback/google
```

The browser receives only `GOOGLE_CLIENT_ID`. Store `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as GitHub environment secrets for both `staging` and `production`; the deploy workflow synchronizes them into the matching Worker. The same `APP_URL` is also written to the Worker's `BETTER_AUTH_URL`, so the cookie origin and OAuth callback remain aligned.

## GitHub environment configuration

Create `staging` and `production` under GitHub repository Settings > Environments. Require reviewers for `production`.

Add these variables to both environments:

| Name | Example |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID |
| `APP_URL` | `https://staging-legi.entix.org` or `https://legi.entix.org` |
| `D1_DATABASE_ID` | D1 ID printed for that environment |

Add these secrets to both environments:

| Name | Notes |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Account-scoped token with Workers, D1, and R2 edit access |
| `BETTER_AUTH_SECRET` | Separate random value of at least 32 characters per environment |
| `GOOGLE_CLIENT_ID` | Google client for that environment |
| `GOOGLE_CLIENT_SECRET` | Google client secret for that environment |

Generate auth secrets independently:

```sh
openssl rand -base64 48
```

## Release flow

1. Open a pull request. `.github/workflows/ci.yml` installs from the lockfile and runs tests, typecheck, and the production build.
2. Merge to `staging`. `.github/workflows/deploy-cloudflare.yml` runs the same quality gate, applies D1 migrations, deploys the Worker, synchronizes secrets, and smokes the public health and Google-provider endpoints.
3. Exercise signup, Google sign-in, account creation, and a posted transaction on staging.
4. Merge the verified commit to `main`. The protected production environment optionally waits for approval, then repeats the same release sequence.
5. For a manual rerun, dispatch the workflow from the correct branch. Dispatches from any branch other than `staging` or `main` fail before deployment.

## Rollback and recovery

A code rollback uses Cloudflare Worker version rollback or a revert commit redeployed through the same workflow. `wrangler rollback` can restore Worker code, but it does not undo D1 or Durable Object schema migrations. Keep migrations backward-compatible and take a D1 export before schema-changing releases.

No automated D1 backup/export or restore drill exists yet. That is a release-readiness gap for financial data and should be addressed before inviting non-test users.

## Local release check

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
pnpm dev
```

With both development servers running, verify:

- `http://localhost:5173` renders the app.
- `http://localhost:8787/api/health` returns `{"status":"ok","service":"legi"}`.
- Signup provisions one personal ledger.
- Creating a person and posting an expense returns success and updates the dashboard.
- `/api/auth/providers` reports Google enabled after real local OAuth credentials are placed in `apps/worker/.dev.vars`.

## Release-readiness gaps

The largest product-design gap is offline behavior. The UI says saving offline is unavailable, `queueMutation` is unused, and the service worker does not provide a reliable offline data experience. A real offline milestone needs a durable outbox, idempotent replay, conflict handling, and user-visible sync state.

Other high-priority follow-ups:

- Add Playwright coverage for signup, Google callback, writes, refresh persistence, and mobile layout.
- Add PWA icons and verify installability; the manifest currently has an empty icon list.
- Add D1/R2 export, restore drills, and retention policy before production data becomes valuable.
- Add auth abuse controls such as rate limiting, Turnstile, and verified email if password signup remains public.
- Add tenant/ledger switching and invitation flows when collaborative ledgers become a release requirement.
- Add alerting and an on-call response path; Workers Logs are enabled but no production alerts are configured.
