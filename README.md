# Legi

Legi is a mobile-first personal finance ledger built with React, Hono, and Cloudflare Durable Objects. Money is stored as integer minor units and every transaction is a balanced set of postings.

## Local development

Requirements: Node.js 22+, pnpm 12.

Configure the Worker environment and apply the local D1 migration before starting:

```sh
pnpm install
cp apps/api/.dev.vars.example apps/api/.dev.vars
```

Replace `BETTER_AUTH_SECRET` in `apps/api/.dev.vars` with a random secret of at least 32 characters. To enable Google sign-in locally, add a Google OAuth client ID and secret there and register this authorized redirect URI in Google Cloud:

```text
http://localhost:5173/api/auth/callback/google
```

Google sign-in stays disabled until both credentials are configured. Then apply the local database schema:

```sh
pnpm --filter @legi/api exec wrangler d1 migrations apply legi-control --local
```

For OAuth in production, register `https://<your-domain>/api/auth/callback/google` and set the Worker variable `BETTER_AUTH_URL` to the public app origin.

Start the app:

```sh
pnpm dev
```

- Web: `http://localhost:5173`
- Worker: `http://localhost:8787`

## Commands

```sh
pnpm test
pnpm typecheck
pnpm build
```

## Cloudflare setup

Staging and production are deployed by GitHub Actions, not from a developer laptop. Pushes to `staging` deploy staging after the quality gate passes; pushes to `main` deploy production through the protected `production` GitHub environment. Pull requests run CI without receiving deployment secrets.

The one-time account, D1, R2, Google OAuth, GitHub environment, secret, release, and rollback setup is documented in [docs/deployment.md](docs/deployment.md).

GitHub environment configuration expected by the workflow:

- Variables: `CLOUDFLARE_ACCOUNT_ID`, `APP_URL`, `D1_DATABASE_ID`
- Secrets: `CLOUDFLARE_API_TOKEN`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

The deploy workflow applies pending D1 migrations, deploys the Worker and web assets, synchronizes Worker secrets, then verifies `/api/health` and the Google provider endpoint.

The configured public origins are `https://staging-legi.entix.org` for staging and `https://legi.entix.org` for production.

## Repository layout

- `apps/web`: Vite PWA
- `apps/api`: Hono API and Ledger Durable Object, deployed on Cloudflare Workers
- `packages/domain`: runtime-independent ledger rules
- `packages/shared`: Zod API contracts
- `packages/db`: D1 and ledger Drizzle schemas
