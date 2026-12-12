import type { AccountUpdateInput } from "@legi/shared";
import { LedgerRepositoryError } from "../../../ports/ledger.repository";

const PROTECTED_NAMES = new Set(["Currency Exchange", "Opening Balances", "Payables", "Receivables"]);

export class SqliteAccountStore {
  private readonly storage: DurableObjectStorage;

  constructor(storage: DurableObjectStorage) {
    this.storage = storage;
  }

  async updateAccount(id: string, input: AccountUpdateInput): Promise<void> {
    const account = this.account(id);
    if (account.personId || account.parentId === null || PROTECTED_NAMES.has(String(account.name))) {
      throw new LedgerRepositoryError("ACCOUNT_PROTECTED", "This system account cannot be renamed", 409);
    }
    const nextName = input.name ?? String(account.name);
    const nextCurrency = input.currency ?? String(account.currency);
    const duplicate = this.storage.sql.exec(
      "SELECT id FROM accounts WHERE parent_id=? AND name=? AND currency=? AND id<>? LIMIT 1",
      account.parentId,
      nextName,
      nextCurrency,
      id,
    ).toArray()[0];
    if (duplicate) {
      throw new LedgerRepositoryError("ACCOUNT_NAME_EXISTS", "An account with this name already exists", 409);
    }
    if (nextCurrency !== account.currency) {
      const usage = this.activityCount(id);
      if (usage) {
        throw new LedgerRepositoryError("ACCOUNT_IN_USE", "Currency cannot change after an account has activity", 409);
      }
    }
    this.storage.sql.exec(
      "UPDATE accounts SET name=?,currency=?,updated_at=?,version=version+1 WHERE id=?",
      nextName,
      nextCurrency,
      new Date().toISOString(),
      id,
    );
  }

  async archiveAccount(id: string): Promise<void> {
    const account = this.account(id);
    if (account.personId || account.parentId === null || PROTECTED_NAMES.has(String(account.name))) {
      throw new LedgerRepositoryError("ACCOUNT_PROTECTED", "This system account cannot be removed", 409);
    }
    if (this.activityCount(id)) {
      throw new LedgerRepositoryError("ACCOUNT_IN_USE", "This account has activity and cannot be removed", 409);
    }
    this.storage.sql.exec(
      "UPDATE accounts SET archived_at=?,updated_at=?,version=version+1 WHERE id=?",
      new Date().toISOString(),
      new Date().toISOString(),
      id,
    );
  }

  private account(id: string): Record<string, unknown> {
    const account = this.storage.sql.exec(
      "SELECT id,parent_id AS parentId,name,currency,person_id AS personId,archived_at AS archivedAt FROM accounts WHERE id=? LIMIT 1",
      id,
    ).toArray()[0];
    if (!account || account.archivedAt) {
      throw new LedgerRepositoryError("ACCOUNT_NOT_FOUND", "Account not found", 404);
    }
    return account;
  }

  private activityCount(id: string): number {
    const usage = this.storage.sql.exec(
      `SELECT
         (SELECT COUNT(*) FROM postings WHERE account_id=?) AS postings,
         (SELECT COUNT(*) FROM accounts WHERE parent_id=?) AS children,
         (SELECT COUNT(*) FROM recurring_payments WHERE category_account_id=? OR funding_account_id=?) AS recurring,
         (SELECT COUNT(*) FROM budgets WHERE category_account_id=?) AS budgets`,
      id,
      id,
      id,
      id,
      id,
    ).toArray()[0];
    return Number(usage?.postings) + Number(usage?.children) + Number(usage?.recurring) + Number(usage?.budgets);
  }
}
