# Application architecture

Legi uses a modular monolith: a feature-oriented React client and a layered API deployed as a Cloudflare Worker.

## Repository boundaries

```text
apps/
  web/       React client
  api/       Hono API, Durable Objects, and Cloudflare adapters
packages/
  domain/    Runtime-independent ledger rules
  shared/    API contracts shared by web and api
  db/        Database schemas and migrations
```

Application names describe responsibility. Cloudflare-specific behavior belongs inside `apps/api`, not in the application name.

## Web layering

```text
apps/web/src/
  app/         Providers, query client, query keys, top-level orchestration
  components/  Cross-feature visual components
  features/    Feature-specific UI and hooks
  hooks/       Cross-feature hooks only
  lib/         Pure utilities and domain-aware formatting
```

Rules:

- Components do not call the HTTP client directly; they consume feature hooks.
- Feature hooks own query functions, query keys, mutations, cache invalidation, and toast outcomes.
- Feature components may use shared components but should not import another feature's internals.
- Kebab action menus use the shared `ActionMenu` component so outside-click, Escape, viewport positioning, focus return, and action-selection dismissal stay consistent.
- Pure calculations belong in `lib` and require focused unit tests.
- Field validation stays inline. Toasts communicate completed operations or server failures.
- Financial mutations wait for server confirmation; optimistic balance updates are avoided.

## API layering

- Routes translate HTTP requests into controller calls.
- Controllers coordinate request/response shapes.
- Services implement application use cases.
- Repositories define and implement persistence ports.
- Cloudflare-specific adapters live behind those boundaries.

## TanStack Query rules

- Query keys are declared only in `app/query-keys.ts`.
- Feature hooks own all `useQuery` and `useMutation` calls.
- A mutation invalidates only affected ledger scopes.
- Session data is cached for five minutes.
- Ledger data uses a short stale time because it is financial data.
- FX snapshots use a one-hour stale time.
- Mutations do not retry automatically; users can retry after reviewing the error.

## Browser routing and filter state

The web client uses the browser History API so page state survives refresh, deep links, and browser back/forward navigation. Canonical paths are:

```text
/overview
/activity
/accounts/:accountId/history
/plan
/people
/categories
/settings
/admin
```

Cloudflare Assets uses SPA fallback for these paths. Activity filters are the source of truth for shareable ledger views and use canonical query parameters:

```text
/activity?q=rent&kind=expense&account=<accountId>&from=2026-12-01&to=2026-12-31&status=active
```

Filter changes replace the current history entry so typing does not pollute back navigation. Shared links restore the controls and matching rows exactly.

## Performance

Feature decomposition improves maintainability and AI-assisted development. Runtime improvements come separately from route-level lazy loading, query prefetching, and cache tuning.
