import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z, type ZodIssue } from "zod";
import {
  accountCreateSchema,
  personCreateSchema,
  quickTransactionSchema,
  transactionCreateSchema,
} from "@legi/shared";
import { createLedgerController } from "../controllers/ledger.controller";
import { LedgerApplicationError } from "../services/ledger.service";
import { LedgerInvariantError } from "@legi/domain";
import { LedgerRepositoryError } from "../repositories/ledger.repository";

type LedgerController = ReturnType<typeof createLedgerController>;

export function createLedgerRoutes(controller: LedgerController): Hono {
  const routes = new Hono();

  routes.onError((error, context) => {
    if (error instanceof LedgerApplicationError || error instanceof LedgerRepositoryError) {
      return context.json({
        error: { code: error.code, message: error.message },
      }, error.status as 400 | 404 | 409 | 500);
    }
    if (error instanceof LedgerInvariantError) {
      return context.json({ error: { code: error.code, message: error.message } }, 400);
    }
    return context.json({ error: { code: "INTERNAL_ERROR", message: "The ledger request could not be completed" } }, 500);
  });

  routes.get("/dashboard", async (context) => context.json(await controller.dashboard()));
  routes.get("/accounts", async (context) => context.json(await controller.listAccounts()));
  routes.post("/exchange-account", zValidator("json", z.object({ currency: z.string().length(3) }), validationError), async (context) =>
    context.json(await controller.ensureCurrencyExchangeAccount(context.req.valid("json").currency.toUpperCase())));
  routes.post("/accounts", zValidator("json", accountCreateSchema, validationError), async (context) =>
    context.json(await controller.createAccount(context.req.valid("json")), 201));
  routes.get("/people", async (context) => context.json(await controller.listPeople()));
  routes.post("/people", zValidator("json", personCreateSchema, validationError), async (context) =>
    context.json(await controller.createPerson(context.req.valid("json")), 201));
  routes.get("/transactions", async (context) => context.json(await controller.listTransactions()));
  routes.post("/transactions", zValidator("json", transactionCreateSchema, validationError), async (context) =>
    context.json(await controller.createTransaction(context.req.valid("json")), 201));
  routes.post("/transactions/quick", zValidator("json", quickTransactionSchema, validationError), async (context) => {
    const input = context.req.valid("json");
    const idempotencyKey = context.req.header("Idempotency-Key");
    const withIdempotencyKey = idempotencyKey && !input.externalId
      ? { ...input, externalId: `request:${idempotencyKey}` }
      : input;
    return context.json(await controller.createQuickTransaction(withIdempotencyKey), 201);
  });

  return routes;
}

function validationError(
  result: { success: true; data: unknown } | { success: false; error: { issues: ZodIssue[] } },
  context: Context,
) {
  if (result.success) return;
  return context.json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Request validation failed",
      details: { issues: result.error?.issues ?? [] },
    },
  }, 400);
}
