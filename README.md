# Legi

Legi is a mobile-first personal finance ledger built with React, Hono, and Cloudflare Durable Objects. Money is stored as integer minor units and every transaction is a balanced set of postings.

## Local development

Requirements: Node.js 22+, pnpm 12.

Configure the Worker environment and apply the local D1 migration before starting:

```sh
pnpm install
cp apps/worker/.dev.vars.example apps/worker/.dev.vars
```

Replace `BETTER_AUTH_SECRET` in `apps/worker/.dev.vars` with a random secret of at least 32 characters. To enable Google sign-in locally, add a Google OAuth client ID and secret there and register this authorized redirect URI in Google Cloud:

```text
http://localhost:5173/api/auth/callback/google
```

Google sign-in stays disabled until both credentials are configured. Then apply the local database schema:

```sh
pnpm --filter @legi/worker exec wrangler d1 migrations apply legi-control --local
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

Create a D1 database and R2 bucket, then update their IDs and names in `apps/worker/wrangler.jsonc`. Set `BETTER_AUTH_URL` as a Worker variable in Cloudflare.

Apply the control-plane migration in the target environment:

```sh
pnpm --filter @legi/worker exec wrangler d1 migrations apply legi-control --remote
```

Add production secrets with `wrangler secret put`, never in source control:

- `BETTER_AUTH_SECRET`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `TURNSTILE_SECRET`
- `RESEND_API_KEY`

## Repository layout

- `apps/web`: Vite PWA
- `apps/worker`: Hono API and Ledger Durable Object
- `packages/domain`: runtime-independent ledger rules
- `packages/shared`: Zod API contracts
- `packages/db`: D1 and ledger Drizzle schemas
