import { minorUnits } from "@legi/domain";
import { LedgerRepositoryError, type CreateTransactionRecord } from "../../../ports/ledger.repository";

type InsertTransaction = (input: CreateTransactionRecord) => string;

export class SqliteTransactionStore {
  private readonly storage: DurableObjectStorage;
  private readonly insertTransaction: InsertTransaction;

  constructor(storage: DurableObjectStorage, insertTransaction: InsertTransaction) {
    this.storage = storage;
    this.insertTransaction = insertTransaction;
  }

  async reverseTransaction(id: string, notes: string, actorId: string): Promise<{ id: string }> {
    let reversalId = "";
    this.storage.transactionSync(() => {
      const existing = this.storage.sql.exec(
        "SELECT id FROM transactions WHERE reverses_transaction_id=? AND status='posted' LIMIT 1",
        id,
      ).toArray()[0];
      if (existing) {
        reversalId = String(existing.id);
        return;
      }
      const transaction = this.storage.sql.exec(
        "SELECT description,status,reverses_transaction_id AS reversesTransactionId FROM transactions WHERE id=? LIMIT 1",
        id,
      ).toArray()[0];
      if (!transaction || transaction.status !== "posted") {
        throw new LedgerRepositoryError("TRANSACTION_NOT_REVERSIBLE", "Only posted transactions can be reversed", 409);
      }
      if (transaction.reversesTransactionId) {
        throw new LedgerRepositoryError("REVERSAL_NOT_REVERSIBLE", "A reversal transaction cannot be reversed", 409);
      }
      const postings = this.storage.sql.exec(
        "SELECT account_id AS accountId,amount_minor AS amountMinor,currency,memo FROM postings WHERE transaction_id=?",
        id,
      ).toArray().map((posting) => ({
        accountId: String(posting.accountId),
        amountMinor: minorUnits(-Number(posting.amountMinor)),
        currency: String(posting.currency),
        ...(posting.memo ? { memo: String(posting.memo) } : {}),
      }));
      reversalId = this.insertTransaction({
        occurredOn: new Date().toISOString().slice(0, 10),
        description: `Reversal: ${String(transaction.description)}`,
        kind: "reversal",
        postings,
        source: "manual",
        externalId: null,
        notes,
        reversesTransactionId: id,
        createdBy: actorId,
      });
    });
    return { id: reversalId };
  }
}
