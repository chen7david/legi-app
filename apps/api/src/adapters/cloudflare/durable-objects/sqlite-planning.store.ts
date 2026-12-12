import { advanceRecurringDate, minorUnits, monthlyPeriod } from "@legi/domain";
import type { BudgetCreateInput, RecurringCadence, RecurringPaymentCreateInput } from "@legi/shared";
import {
  LedgerRepositoryError,
  type Budget,
  type CreateTransactionRecord,
  type RecurringPayment,
} from "../../../ports/ledger.repository";
import { nullableString } from "./ledger-mapper";

type InsertTransaction = (input: CreateTransactionRecord) => string;

export class SqlitePlanningStore {
  private readonly storage: DurableObjectStorage;
  private readonly insertTransaction: InsertTransaction;

  constructor(storage: DurableObjectStorage, insertTransaction: InsertTransaction) {
    this.storage = storage;
    this.insertTransaction = insertTransaction;
  }

  async listRecurringPayments(): Promise<RecurringPayment[]> {
    return this.storage.sql.exec(
      `${selectRecurringSql()}
       WHERE recurring.archived_at IS NULL
       ORDER BY recurring.next_due_on,recurring.created_at`,
    ).toArray().map(recurringRow);
  }

  async createRecurringPayment(input: RecurringPaymentCreateInput, actorId: string): Promise<{ id: string }> {
    const category = this.account(input.categoryAccountId, "expense", input.currency, "Choose a valid expense category");
    const funding = this.account(input.fundingAccountId, undefined, input.currency, "Choose a valid payment account");
    if (!["asset", "liability"].includes(String(funding.type))) {
      throw new LedgerRepositoryError("INVALID_FUNDING_ACCOUNT", "Recurring payments must use an asset or liability account");
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.storage.sql.exec(
      `INSERT INTO recurring_payments
       (id,description,amount_minor,currency,cadence,next_due_on,end_on,anchor_day,
        category_account_id,funding_account_id,auto_post,created_by,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id,
      input.description,
      input.amountMinor,
      input.currency,
      input.cadence,
      input.nextDueOn,
      input.endOn ?? null,
      Number(input.nextDueOn.slice(-2)),
      String(category.id),
      String(funding.id),
      input.autoPost ? 1 : 0,
      actorId,
      now,
      now,
    );
    return { id };
  }

  async archiveRecurringPayment(id: string): Promise<void> {
    const result = this.storage.sql.exec(
      "UPDATE recurring_payments SET archived_at=?,updated_at=?,version=version+1 WHERE id=? AND archived_at IS NULL",
      new Date().toISOString(),
      new Date().toISOString(),
      id,
    );
    if (result.rowsWritten === 0) {
      throw new LedgerRepositoryError("RECURRING_PAYMENT_NOT_FOUND", "Recurring payment not found", 404);
    }
  }

  async postRecurringPayment(id: string, actorId: string): Promise<{ id: string }> {
    let transactionId = "";
    this.storage.transactionSync(() => {
      const row = this.storage.sql.exec(
        `${selectRecurringSql()} WHERE recurring.id=? AND recurring.archived_at IS NULL LIMIT 1`,
        id,
      ).toArray()[0];
      if (!row) {
        throw new LedgerRepositoryError("RECURRING_PAYMENT_NOT_FOUND", "Recurring payment not found", 404);
      }
      transactionId = this.postRule(row, actorId);
    });
    return { id: transactionId };
  }

  async processDueRecurringPayments(asOf: string, actorId: string): Promise<{ postedCount: number }> {
    let postedCount = 0;
    this.storage.transactionSync(() => {
      const rules = this.storage.sql.exec(
        `${selectRecurringSql()}
         WHERE recurring.archived_at IS NULL AND recurring.auto_post=1 AND recurring.next_due_on<=?
         ORDER BY recurring.next_due_on`,
        asOf,
      ).toArray();
      for (const rule of rules) {
        let nextDueOn = String(rule.nextDueOn);
        let iterations = 0;
        while (nextDueOn <= asOf && iterations < 60) {
          const currentRule = { ...rule, nextDueOn };
          this.postRule(currentRule, actorId);
          postedCount += 1;
          nextDueOn = advanceRecurringDate(nextDueOn, String(rule.cadence) as RecurringCadence, Number(rule.anchorDay));
          iterations += 1;
        }
        this.updateNextDue(String(rule.id), nextDueOn, nullableString(rule.endOn));
      }
    });
    return { postedCount };
  }

  async listBudgets(asOf: string): Promise<Budget[]> {
    const period = monthlyPeriod(asOf);
    const rows = this.storage.sql.exec(
      `SELECT budget.id,budget.category_account_id AS categoryAccountId,category.name AS categoryName,
              budget.amount_minor AS amountMinor,budget.currency,budget.starts_on AS startsOn,
              budget.ends_on AS endsOn,budget.archived_at AS archivedAt,
              CASE WHEN budget.starts_on>? THEN 0 ELSE COALESCE((
                SELECT SUM(posting.amount_minor)
                FROM postings posting
                JOIN transactions tx ON tx.id=posting.transaction_id AND tx.status='posted'
                WHERE posting.account_id=budget.category_account_id
                  AND tx.occurred_on BETWEEN
                    CASE WHEN budget.starts_on>? THEN budget.starts_on ELSE ? END
                    AND ?
              ),0) END AS spentMinor
       FROM budgets budget
       JOIN accounts category ON category.id=budget.category_account_id
       WHERE budget.archived_at IS NULL AND budget.starts_on<=?
         AND (budget.ends_on IS NULL OR budget.ends_on>=?)
       ORDER BY budget.created_at`,
      period.start,
      period.start,
      period.start,
      asOf,
      period.end,
      period.start,
    ).toArray();
    return rows.map((row) => {
      const amountMinor = Number(row.amountMinor);
      const spentMinor = Number(row.spentMinor);
      return {
        id: String(row.id),
        categoryAccountId: String(row.categoryAccountId),
        categoryName: String(row.categoryName),
        amountMinor,
        currency: String(row.currency),
        startsOn: String(row.startsOn),
        endsOn: nullableString(row.endsOn),
        periodStart: period.start,
        periodEnd: period.end,
        spentMinor,
        remainingMinor: amountMinor - spentMinor,
        archivedAt: nullableString(row.archivedAt),
      };
    });
  }

  async createBudget(input: BudgetCreateInput, actorId: string): Promise<{ id: string }> {
    this.account(input.categoryAccountId, "expense", input.currency, "Choose a valid expense category");
    const existing = this.storage.sql.exec(
      "SELECT id FROM budgets WHERE category_account_id=? AND starts_on=? AND archived_at IS NULL LIMIT 1",
      input.categoryAccountId,
      input.startsOn,
    ).toArray()[0];
    if (existing) {
      throw new LedgerRepositoryError("BUDGET_EXISTS", "A budget already exists for this category and month", 409);
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.storage.sql.exec(
      `INSERT INTO budgets
       (id,category_account_id,amount_minor,currency,starts_on,ends_on,created_by,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      id,
      input.categoryAccountId,
      input.amountMinor,
      input.currency,
      input.startsOn,
      input.endsOn ?? null,
      actorId,
      now,
      now,
    );
    return { id };
  }

  async archiveBudget(id: string): Promise<void> {
    const now = new Date().toISOString();
    const result = this.storage.sql.exec(
      "UPDATE budgets SET archived_at=?,updated_at=?,version=version+1 WHERE id=? AND archived_at IS NULL",
      now,
      now,
      id,
    );
    if (result.rowsWritten === 0) {
      throw new LedgerRepositoryError("BUDGET_NOT_FOUND", "Budget not found", 404);
    }
  }

  private postRule(row: Record<string, unknown>, actorId: string): string {
    return this.insertTransaction({
      occurredOn: String(row.nextDueOn),
      description: String(row.description),
      kind: "expense",
      postings: [
        { accountId: String(row.categoryAccountId), amountMinor: minorUnits(Number(row.amountMinor)), currency: String(row.currency) },
        { accountId: String(row.fundingAccountId), amountMinor: minorUnits(-Number(row.amountMinor)), currency: String(row.currency) },
      ],
      source: "recurring",
      externalId: `recurring:${String(row.id)}:${String(row.nextDueOn)}`,
      createdBy: actorId,
    });
  }

  private updateNextDue(id: string, nextDueOn: string, endOn: string | null): void {
    const now = new Date().toISOString();
    const archivedAt = endOn && nextDueOn > endOn ? now : null;
    this.storage.sql.exec(
      "UPDATE recurring_payments SET next_due_on=?,archived_at=COALESCE(archived_at,?),updated_at=?,version=version+1 WHERE id=?",
      nextDueOn,
      archivedAt,
      now,
      id,
    );
  }

  private account(id: string, type: string | undefined, currency: string, message: string): Record<string, unknown> {
    const row = this.storage.sql.exec(
      "SELECT id,type,currency,archived_at AS archivedAt FROM accounts WHERE id=? LIMIT 1",
      id,
    ).toArray()[0];
    if (!row || row.archivedAt || (type && row.type !== type) || row.currency !== currency) {
      throw new LedgerRepositoryError("INVALID_PLANNING_ACCOUNT", message);
    }
    return row;
  }
}

function selectRecurringSql(): string {
  return `SELECT recurring.id,recurring.description,recurring.amount_minor AS amountMinor,
                 recurring.currency,recurring.cadence,recurring.next_due_on AS nextDueOn,
                 recurring.end_on AS endOn,recurring.anchor_day AS anchorDay,
                 recurring.category_account_id AS categoryAccountId,category.name AS categoryName,
                 recurring.funding_account_id AS fundingAccountId,funding.name AS fundingName,
                 recurring.auto_post AS autoPost,recurring.archived_at AS archivedAt,
                 recurring.created_at AS createdAt,recurring.updated_at AS updatedAt
          FROM recurring_payments recurring
          JOIN accounts category ON category.id=recurring.category_account_id
          JOIN accounts funding ON funding.id=recurring.funding_account_id`;
}

function recurringRow(row: Record<string, unknown>): RecurringPayment {
  return {
    id: String(row.id),
    description: String(row.description),
    amountMinor: Number(row.amountMinor),
    currency: String(row.currency),
    cadence: String(row.cadence) as RecurringCadence,
    nextDueOn: String(row.nextDueOn),
    endOn: nullableString(row.endOn),
    anchorDay: Number(row.anchorDay),
    categoryAccountId: String(row.categoryAccountId),
    categoryName: String(row.categoryName),
    fundingAccountId: String(row.fundingAccountId),
    fundingName: String(row.fundingName),
    autoPost: Number(row.autoPost) === 1,
    archivedAt: nullableString(row.archivedAt),
    createdAt: String(row.createdAt),
    updatedAt: String(row.updatedAt),
  };
}
