import { DurableObjectLedgerRepository } from "../repositories/ledger.repository";
import { SqliteLedgerRepository } from "../repositories/sqlite-ledger.repository";
import { createLedgerController } from "../controllers/ledger.controller";
import { createLedgerService } from "../services/ledger.service";
import { createLedgerRoutes } from "../routes/ledger.routes";

function composeLedgerRoutes(repository: DurableObjectLedgerRepository | SqliteLedgerRepository, actorId: string) {
  const service = createLedgerService(repository);
  const controller = createLedgerController(service, actorId);
  return createLedgerRoutes(controller);
}

export function createLedgerApiRouter(
  namespace: DurableObjectNamespace,
  ledgerId: string,
  actorId: string,
) {
  return composeLedgerRoutes(new DurableObjectLedgerRepository(namespace, ledgerId), actorId);
}

export function createLedgerDurableObjectRouter(storage: DurableObjectStorage) {
  return composeLedgerRoutes(new SqliteLedgerRepository(storage), "system");
}
