import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z, type ZodIssue } from "zod";
import {
  accountCreateSchema,
  accountUpdateSchema,
  budgetCreateSchema,
  personCreateSchema,
  quickTransactionSchema,
  recurringPaymentCreateSchema,
  reverseTransactionSchema,
  transactionCreateSchema,
} from "@legi/shared";
import { createLedgerController } from "../controllers/ledger.controller";
import { LedgerApplicationError } from "../services/ledger.service";
import { LedgerInvariantError } from "@legi/domain";
import { LedgerRepositoryError } from "../ports/ledger.repository";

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
  routes.post("/category-account", zValidator("json", z.object({
    type: z.enum(["income", "expense"]),
    name: z.string().trim().min(1).max(100),
    currency: z.string().length(3),
  }), validationError), async (context) => {
    const input = context.req.valid("json");
    return context.json(await controller.ensureCategoryAccount(input.type, input.name, input.currency.toUpperCase()));
  });
  routes.post("/accounts", zValidator("json", accountCreateSchema, validationError), async (context) =>
    context.json(await controller.createAccount(context.req.valid("json")), 201));
  routes.patch("/accounts/:id", zValidator("json", accountUpdateSchema, validationError), async (context) => {
    await controller.updateAccount(context.req.param("id"), context.req.valid("json"));
    return context.json({ ok: true });
  });
  routes.delete("/accounts/:id", async (context) => {
    await controller.archiveAccount(context.req.param("id"));
    return context.json({ ok: true });
  });
  routes.get("/people", async (context) => context.json(await controller.listPeople()));
  routes.post("/people", zValidator("json", personCreateSchema, validationError), async (context) =>
    context.json(await controller.createPerson(context.req.valid("json")), 201));
  routes.get("/transactions", async (context) => context.json(await controller.listTransactions()));
  routes.get("/planning", async (context) => context.json(await controller.planning(dateQuery(context))));
  routes.get("/recurring-payments", async (context) => context.json(await controller.listRecurringPayments()));
  routes.post("/recurring-payments", zValidator("json", recurringPaymentCreateSchema, validationError), async (context) =>
    context.json(await controller.createRecurringPayment(context.req.valid("json")), 201));
  routes.post("/recurring-payments/process-due", zValidator("json", z.object({ asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }), validationError), async (context) =>
    context.json(await controller.processDueRecurringPayments(context.req.valid("json").asOf)));
  routes.post("/recurring-payments/:id/post", async (context) =>
    context.json(await controller.postRecurringPayment(context.req.param("id"))));
  routes.delete("/recurring-payments/:id", async (context) => {
    await controller.archiveRecurringPayment(context.req.param("id"));
    return context.json({ ok: true });
  });
  routes.get("/budgets", async (context) => context.json(await controller.listBudgets(dateQuery(context))));
  routes.post("/budgets", zValidator("json", budgetCreateSchema, validationError), async (context) =>
    context.json(await controller.createBudget(context.req.valid("json")), 201));
  routes.delete("/budgets/:id", async (context) => {
    await controller.archiveBudget(context.req.param("id"));
    return context.json({ ok: true });
  });
  routes.post("/transactions", zValidator("json", transactionCreateSchema, validationError), async (context) =>
    context.json(await controller.createTransaction(context.req.valid("json")), 201));
  routes.post("/transactions/:id/reverse", zValidator("json", reverseTransactionSchema, validationError), async (context) =>
    context.json(await controller.reverseTransaction(context.req.param("id"), context.req.valid("json").notes), 201));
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

function dateQuery(context: Context): string {
  const requested = context.req.query("asOf");
  if (requested && /^\d{4}-\d{2}-\d{2}$/.test(requested)) return requested;
  return new Date().toISOString().slice(0, 10);
}

function validationError(
  result: { success: true; data: unknown } | { success: false; error: { issues: ZodIssue[] } },
  context: Context,
) {
  if (result.success) return;
  return context.json({
    error: {
      code: "VALIDATION_ERROR",
      message: result.error?.issues[0]?.message ?? "Request validation failed",
      details: { issues: result.error?.issues ?? [] },
    },
  }, 400);
}
