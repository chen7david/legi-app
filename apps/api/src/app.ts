import { Hono } from "hono";
import { createAuth } from "./composition/auth.factory";
import { createLedgerApiRouter } from "./composition/ledger.factory";
import { D1ControlPlaneRepository } from "./adapters/cloudflare/d1/control-plane.repository";
import {
  requireLedgerMembership,
  requireSession,
  type WorkerContext,
  type WorkerEnvironment,
} from "./middleware/auth.middleware";
import { LedgerApplicationError } from "./services/ledger.service";
import { LedgerRepositoryError } from "./ports/ledger.repository";
import { LedgerInvariantError } from "@legi/domain";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { loadFxRates } from "./adapters/exchange-rates/fx-rate.service";

const app = new Hono<WorkerContext>();
const ADMIN_EMAIL = "chen7david@gmail.com";

app.get("/api/health", (context) => context.json({ status: "ok", service: "legi" }));

app.get("/api/auth/providers", (context) => context.json({
  google: Boolean(context.env.GOOGLE_CLIENT_ID && context.env.GOOGLE_CLIENT_SECRET),
}));

app.all("/api/auth/*", (context) => createAuth(context.env).handler(context.req.raw));

app.get("/api/fx/rates", requireSession, async (context) => {
  const base = (context.req.query("base") ?? "").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(base)) {
    return context.json({
      error: { code: "INVALID_CURRENCY", message: "Choose a three-letter currency code" },
    }, 400);
  }
  try {
    return context.json(await loadFxRates(base));
  } catch {
    return context.json({
      error: { code: "FX_RATES_UNAVAILABLE", message: "Exchange rates are temporarily unavailable" },
    }, 502);
  }
});

app.get("/api/me", requireSession, async (context) => {
  const user = context.get("user");
  const ledgers = await new D1ControlPlaneRepository(context.env.DB).listLedgersForUser(user.id);
  return context.json({
    user,
    ledgers,
    isAdmin: user.email.toLowerCase() === ADMIN_EMAIL,
  });
});

app.get("/api/admin/dashboard", requireSession, async (context) => {
  const user = context.get("user");
  if (user.email.toLowerCase() !== ADMIN_EMAIL) {
    return context.json({ error: { code: "FORBIDDEN", message: "Admin access is required" } }, 403);
  }
  const requested = context.req.query("period") ?? "month";
  const period = requested === "week" || requested === "month" || requested === "year" ? requested : "month";
  return context.json(await new D1ControlPlaneRepository(context.env.DB).adminDashboard(period));
});

app.use("/api/ledgers/:ledgerId/*", requireLedgerMembership);

app.all("/api/ledgers/:ledgerId/*", async (context) => {
  const ledgerId = context.req.param("ledgerId");
  const prefix = `/api/ledgers/${ledgerId}`;
  const internalPath = context.req.path.slice(prefix.length) || "/";
  const requestUrl = new URL(context.req.url);
  requestUrl.pathname = internalPath;
  const request = new Request(requestUrl, context.req.raw);
  const router = createLedgerApiRouter(context.env.LEDGER, ledgerId, context.get("userId"));
  return router.fetch(request);
});

app.notFound((context) => {
  if (context.req.path.startsWith("/api/")) {
    return context.json({ error: { code: "NOT_FOUND", message: "Route not found" } }, 404);
  }
  return context.env.ASSETS.fetch(context.req.raw);
});

app.onError((error, context) => {
  if (error instanceof LedgerApplicationError || error instanceof LedgerRepositoryError) {
    return context.json({ error: { code: error.code, message: error.message } }, error.status as ContentfulStatusCode);
  }
  if (error instanceof LedgerInvariantError) {
    return context.json({ error: { code: error.code, message: error.message } }, 400);
  }
  return context.json({
    error: { code: "INTERNAL_ERROR", message: "The request could not be completed" },
  }, 500);
});

export default app;
export { LedgerDurableObject } from "./ledger-durable-object";
export type { WorkerEnvironment as Env };
