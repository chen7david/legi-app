import { createLedgerDurableObjectRouter } from "./factories/ledger.factory";

export class LedgerDurableObject implements DurableObject {
  private readonly router: ReturnType<typeof createLedgerDurableObjectRouter>;

  constructor(state: DurableObjectState) {
    this.router = createLedgerDurableObjectRouter(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    return this.router.fetch(request);
  }
}
