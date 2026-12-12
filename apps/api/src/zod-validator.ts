import type { MiddlewareHandler } from "hono";
import type { ZodType } from "zod";

type WorkerContext = {
  Bindings: { LEDGER: DurableObjectNamespace; DB: D1Database; ATTACHMENTS: R2Bucket };
  Variables: { validatedJson: unknown };
};

export function zValidator(target: "json", schema: ZodType): MiddlewareHandler<WorkerContext> {
  return async (context, next) => {
    const value = await context.req.json();
    const result = schema.safeParse(value);
    if (!result.success) {
      return context.json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request",
          details: { issues: result.error.issues },
        },
      }, 400);
    }
    context.set("validatedJson", result.data);
    await next();
  };
}
