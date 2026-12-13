import { minorUnits, validatePostings } from "@legi/domain";
import type {
  AccountCreateInput,
  AccountUpdateInput,
  BudgetCreateInput,
  PersonCreateInput,
  RecurringPaymentCreateInput,
} from "@legi/shared";
import {
  LedgerRepositoryError,
  type Budget,
  type CreateTransactionRecord,
  type Dashboard,
  type LedgerAccount,
  type LedgerPerson,
  type LedgerRepository,
  type LedgerTransaction,
  type RecurringPayment,
} from "../../../ports/ledger.repository";
import { initializeLedgerSchema } from "./ledger-schema";
import { nullableString, parsePostings } from "./ledger-mapper";
import { SqlitePlanningStore } from "./sqlite-planning.store";
import { ensureOpeningEquity, ensureParentAccount, insertSystemAccount, seedStarterChart } from "./ledger-chart";
import { SqliteAccountStore } from "./sqlite-account.store";
import { SqliteTransactionStore } from "./sqlite-transaction.store";
export class SqliteLedgerRepository implements LedgerRepository {
  private readonly storage: DurableObjectStorage;
  private readonly planning: SqlitePlanningStore;
  private readonly accountStore: SqliteAccountStore;
  private readonly transactionStore: SqliteTransactionStore;

  constructor(storage: DurableObjectStorage) {
    this.storage = storage;
    initializeLedgerSchema(storage);
    seedStarterChart(storage);
    this.planning = new SqlitePlanningStore(storage, (input) => this.insertTransactionInCurrent(input));
    this.accountStore = new SqliteAccountStore(storage);
    this.transactionStore = new SqliteTransactionStore(storage, (input) => this.insertTransactionInCurrent(input));
  }

  async listAccounts(): Promise<LedgerAccount[]> {
    return this.storage.sql.exec(
      `SELECT a.id,a.parent_id AS parentId,a.name,a.type,a.currency,a.person_id AS personId,
              a.is_system AS isSystem,a.archived_at AS archivedAt,
              CASE WHEN a.type='liability'
                THEN -COALESCE(SUM(CASE WHEN t.status='posted' THEN p.amount_minor ELSE 0 END),0)
                ELSE COALESCE(SUM(CASE WHEN t.status='posted' THEN p.amount_minor ELSE 0 END),0)
              END AS balanceMinor
       FROM accounts a
       LEFT JOIN postings p ON p.account_id=a.id
       LEFT JOIN transactions t ON t.id=p.transaction_id
       GROUP BY a.id
       ORDER BY a.created_at,a.name`,
    ).toArray().map((row) => ({
      id: String(row.id),
      parentId: nullableString(row.parentId),
      name: String(row.name),
      type: String(row.type) as LedgerAccount["type"],
      currency: String(row.currency),
      personId: nullableString(row.personId),
      isSystem: Number(row.isSystem) === 1,
      archivedAt: nullableString(row.archivedAt),
      balanceMinor: Number(row.balanceMinor),
    }));
  }

  async createAccount(input: AccountCreateInput): Promise<{ id: string }> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.storage.transactionSync(() => {
      this.storage.sql.exec(
        `INSERT INTO accounts
         (id,parent_id,name,type,currency,is_system,subtype,created_at,updated_at,version)
         VALUES (?,?,?,?,?,0,?,?,?,1)`,
        id,
        input.parentId ?? null,
        input.name,
        input.type,
        input.currency,
        input.subtype ?? null,
        now,
        now,
      );
      if (input.openingBalanceMinor !== undefined && input.openingBalanceMinor !== 0) {
        const equityId = ensureOpeningEquity(this.storage, input.currency, now);
        const accountAmount = input.type === "liability"
          ? -input.openingBalanceMinor
          : input.openingBalanceMinor;
        this.insertTransactionInCurrent({
          occurredOn: now.slice(0, 10),
          description: "Opening balance",
          kind: "opening_balance",
          postings: [
            { accountId: id, amountMinor: minorUnits(accountAmount), currency: input.currency },
            { accountId: equityId, amountMinor: minorUnits(-accountAmount), currency: input.currency },
          ],
          source: "manual",
          externalId: null,
          createdBy: "system",
        });
      }
    });
    return { id };
  }

  updateAccount(id: string, input: AccountUpdateInput): Promise<void> {
    return this.accountStore.updateAccount(id, input);
  }

  archiveAccount(id: string): Promise<void> {
    return this.accountStore.archiveAccount(id);
  }

  async ensureCurrencyExchangeAccount(currency: string): Promise<{ id: string }> {
    const existing = this.storage.sql.exec(
      "SELECT id FROM accounts WHERE parent_id IS NOT NULL AND name='Currency Exchange' AND type='asset' AND currency=? LIMIT 1",
      currency,
    ).toArray()[0];
    if (existing) return { id: String(existing.id) };

    const now = new Date().toISOString();
    const parentId = ensureParentAccount(this.storage, "Assets", "asset", currency, now);
    const id = crypto.randomUUID();
    insertSystemAccount(this.storage, id, parentId, "Currency Exchange", "asset", currency, now);
    return { id };
  }

  async ensureCategoryAccount(type: "income" | "expense", name: string, currency: string): Promise<{ id: string }> {
    const existing = this.storage.sql.exec(
      "SELECT id,archived_at AS archivedAt FROM accounts WHERE parent_id IS NOT NULL AND type=? AND name=? AND currency=? LIMIT 1",
      type,
      name,
      currency,
    ).toArray()[0];
    if (existing) {
      if (existing.archivedAt) {
        this.storage.sql.exec(
          "UPDATE accounts SET archived_at=NULL,updated_at=?,version=version+1 WHERE id=?",
          new Date().toISOString(),
          existing.id,
        );
      }
      return { id: String(existing.id) };
    }
    const now = new Date().toISOString();
    const groupName = type === "income" ? "Income" : "Expenses";
    const parentId = ensureParentAccount(this.storage, groupName, type, currency, now);
    const id = crypto.randomUUID();
    insertSystemAccount(this.storage, id, parentId, name, type, currency, now);
    return { id };
  }

  async listPeople(): Promise<LedgerPerson[]> {
    return this.storage.sql.exec(
      `SELECT p.id,p.display_name AS displayName,p.email,p.phone,p.notes,p.archived_at AS archivedAt,
              receivable.currency,
              receivable.id AS receivableAccountId,payable.id AS payableAccountId,
              COALESCE((
                SELECT SUM(posting.amount_minor)
                FROM postings posting JOIN transactions tx ON tx.id=posting.transaction_id
                WHERE posting.account_id=receivable.id AND tx.status='posted'
              ),0) AS owedToYouMinor,
              -COALESCE((
                SELECT SUM(posting.amount_minor)
                FROM postings posting JOIN transactions tx ON tx.id=posting.transaction_id
                WHERE posting.account_id=payable.id AND tx.status='posted'
              ),0) AS youOweMinor
       FROM people p
       JOIN accounts receivable ON receivable.person_id=p.id AND receivable.type='asset'
       JOIN accounts payable ON payable.person_id=p.id AND payable.type='liability'
       ORDER BY p.created_at`,
    ).toArray().map((row) => ({
      id: String(row.id),
      displayName: String(row.displayName),
      email: nullableString(row.email),
      phone: nullableString(row.phone),
      notes: nullableString(row.notes),
      archivedAt: nullableString(row.archivedAt),
      currency: String(row.currency),
      receivableAccountId: String(row.receivableAccountId),
      payableAccountId: String(row.payableAccountId),
      owedToYouMinor: Number(row.owedToYouMinor),
      youOweMinor: Number(row.youOweMinor),
    }));
  }

  async createPerson(input: PersonCreateInput & { currency: string }): Promise<{
    id: string;
    receivableAccountId: string;
    payableAccountId: string;
  }> {
    const id = crypto.randomUUID();
    const receivableAccountId = crypto.randomUUID();
    const payableAccountId = crypto.randomUUID();
    const now = new Date().toISOString();
    this.storage.transactionSync(() => {
      this.storage.sql.exec(
        "INSERT INTO people (id,display_name,email,phone,notes,created_at,updated_at,version) VALUES (?,?,?,?,?,?,?,1)",
        id,
        input.displayName,
        input.email ?? null,
        input.phone ?? null,
        input.notes ?? null,
        now,
        now,
      );
      const receivableParentId = ensureParentAccount(this.storage, "Receivables", "asset", input.currency, now);
      const payableParentId = ensureParentAccount(this.storage, "Payables", "liability", input.currency, now);
      this.insertPersonAccount(receivableAccountId, input.displayName, "asset", input.currency, id, receivableParentId, now);
      this.insertPersonAccount(payableAccountId, input.displayName, "liability", input.currency, id, payableParentId, now);
    });
    return { id, receivableAccountId, payableAccountId };
  }

  async createTransaction(input: CreateTransactionRecord): Promise<{ id: string }> {
    let id = "";
    this.storage.transactionSync(() => {
      id = this.insertTransactionInCurrent(input);
    });
    return { id };
  }

  async reverseTransaction(id: string, notes: string, actorId: string): Promise<{ id: string }> {
    return this.transactionStore.reverseTransaction(id, notes, actorId);
  }

  async listTransactions(): Promise<LedgerTransaction[]> {
    const rows = this.storage.sql.exec(
      `SELECT tx.id,tx.occurred_on AS occurredOn,tx.description,tx.kind,tx.status,tx.source,
              tx.external_id AS externalId,tx.notes,
              tx.created_at AS createdAt,tx.due_on AS dueOn,
              tx.loan_interest_bps AS loanInterestBps,tx.loan_fee_minor AS loanFeeMinor,
              tx.reverses_transaction_id AS reversesTransactionId,
              (SELECT reversal.id FROM transactions reversal
               WHERE reversal.reverses_transaction_id=tx.id AND reversal.status='posted'
               LIMIT 1) AS reversedByTransactionId,
              json_group_array(json_object(
                'accountId',posting.account_id,
                'amountMinor',posting.amount_minor,
                'currency',posting.currency,
                'memo',posting.memo
              )) AS postings
       FROM transactions tx
       JOIN postings posting ON posting.transaction_id=tx.id
       GROUP BY tx.id
       ORDER BY tx.occurred_on DESC,tx.created_at DESC`,
    ).toArray();
    return rows.map((row) => ({
      id: String(row.id),
      occurredOn: String(row.occurredOn),
      description: String(row.description),
      kind: String(row.kind),
      status: "posted",
      source: String(row.source),
      externalId: nullableString(row.externalId),
      notes: nullableString(row.notes),
      createdAt: String(row.createdAt),
      dueOn: nullableString(row.dueOn),
      loanInterestBps: row.loanInterestBps === null ? null : Number(row.loanInterestBps),
      loanFeeMinor: row.loanFeeMinor === null ? null : Number(row.loanFeeMinor),
      reversesTransactionId: nullableString(row.reversesTransactionId),
      reversedByTransactionId: nullableString(row.reversedByTransactionId),
      postings: parsePostings(row.postings),
    }));
  }

  async dashboard(): Promise<Dashboard> {
    const accounts = await this.listAccounts();
    const people = await this.listPeople();
    const transactions = await this.listTransactions();
    return {
      accounts,
      people: people.map(({ id, displayName, currency, owedToYouMinor, youOweMinor }) => ({
        id,
        displayName,
        currency,
        owedToYouMinor,
        youOweMinor,
      })),
      transactions: transactions.slice(0, 10),
    };
  }

  listRecurringPayments(): Promise<RecurringPayment[]> {
    return this.planning.listRecurringPayments();
  }

  createRecurringPayment(input: RecurringPaymentCreateInput, actorId: string): Promise<{ id: string }> {
    return this.planning.createRecurringPayment(input, actorId);
  }

  archiveRecurringPayment(id: string): Promise<void> {
    return this.planning.archiveRecurringPayment(id);
  }

  postRecurringPayment(id: string, actorId: string): Promise<{ id: string }> {
    return this.planning.postRecurringPayment(id, actorId);
  }

  processDueRecurringPayments(asOf: string, actorId: string): Promise<{ postedCount: number }> {
    return this.planning.processDueRecurringPayments(asOf, actorId);
  }

  listBudgets(asOf: string): Promise<Budget[]> {
    return this.planning.listBudgets(asOf);
  }

  createBudget(input: BudgetCreateInput, actorId: string): Promise<{ id: string }> {
    return this.planning.createBudget(input, actorId);
  }

  archiveBudget(id: string): Promise<void> {
    return this.planning.archiveBudget(id);
  }

  private insertPersonAccount(
    id: string,
    displayName: string,
    type: "asset" | "liability",
    currency: string,
    personId: string,
    parentId: string,
    now: string,
  ): void {
    this.storage.sql.exec(
      `INSERT INTO accounts
       (id,parent_id,name,type,currency,person_id,is_system,subtype,created_at,updated_at,version)
       VALUES (?,?,?,?,?,?,0,'other',?,?,1)`,
      id,
      parentId,
      displayName,
      type,
      currency,
      personId,
      now,
      now,
    );
  }

  private insertTransactionInCurrent(input: CreateTransactionRecord): string {
    if (input.externalId) {
      const existing = this.storage.sql.exec(
        "SELECT id FROM transactions WHERE source=? AND external_id=? LIMIT 1",
        input.source,
        input.externalId,
      ).toArray()[0];
      if (existing) return String(existing.id);
    }

    const accountRows = this.storage.sql.exec("SELECT id,currency,archived_at AS archivedAt FROM accounts").toArray();
    const accountCurrencies = new Map<string, string>();
    for (const row of accountRows) {
      if (row.archivedAt) {
        const isUsed = input.postings.some((posting) => posting.accountId === String(row.id));
        if (isUsed) throw new LedgerRepositoryError("ACCOUNT_ARCHIVED", "Archived accounts cannot receive new postings", 409);
      }
      accountCurrencies.set(String(row.id), String(row.currency));
    }
    validatePostings(input.postings, accountCurrencies);

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.storage.sql.exec(
      `INSERT INTO transactions
       (id,occurred_on,description,kind,status,clearing_status,source,external_id,due_on,
        loan_interest_bps,loan_fee_minor,reverses_transaction_id,notes,created_by,version,created_at,updated_at)
       VALUES (?,?,?,?,'posted','uncleared',?,?,?,?,?,?,?,?,1,?,?)`,
      id,
      input.occurredOn,
      input.description,
      input.kind,
      input.source,
      input.externalId,
      input.dueOn ?? null,
      input.loanInterestBps ?? null,
      input.loanFeeMinor ?? null,
      input.reversesTransactionId ?? null,
      input.notes ?? null,
      input.createdBy,
      now,
      now,
    );
    for (const posting of input.postings) {
      this.storage.sql.exec(
        "INSERT INTO postings (id,transaction_id,account_id,amount_minor,currency,memo) VALUES (?,?,?,?,?,?)",
        crypto.randomUUID(),
        id,
        posting.accountId,
        posting.amountMinor,
        posting.currency,
        posting.memo ?? null,
      );
    }
    return id;
  }
}
