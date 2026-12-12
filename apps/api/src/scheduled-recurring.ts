import { D1ControlPlaneRepository } from "./adapters/cloudflare/d1/control-plane.repository";
import type { WorkerEnvironment } from "./middleware/auth.middleware";

export async function processScheduledRecurring(env: WorkerEnvironment): Promise<void> {
  const schedules = await new D1ControlPlaneRepository(env.DB).listLedgerSchedules();
  const results = await Promise.allSettled(schedules.map(async ({ id, timezone }) => {
    const stub = env.LEDGER.get(env.LEDGER.idFromName(id));
    const response = await stub.fetch("http://ledger/recurring-payments/process-due", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ asOf: localDate(timezone) }),
    });
    if (!response.ok) {
      throw new Error(`Recurring processing failed for ledger ${id}: ${response.status}`);
    }
  }));
  for (const result of results) {
    if (result.status === "rejected") console.error(result.reason);
  }
}

function localDate(timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
