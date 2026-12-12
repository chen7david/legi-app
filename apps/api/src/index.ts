import app from "./app";
import type { WorkerEnvironment } from "./middleware/auth.middleware";
import { processScheduledRecurring } from "./scheduled-recurring";

const handler: ExportedHandler<WorkerEnvironment> = {
  fetch: (request, env, context) => app.fetch(request, env, context),
  scheduled: (_controller, env, context) => {
    context.waitUntil(processScheduledRecurring(env));
  },
};

export default handler;
export { LedgerDurableObject } from "./ledger-durable-object";
export type { WorkerEnvironment as Env } from "./middleware/auth.middleware";
