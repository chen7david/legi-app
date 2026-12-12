import { minorUnits, validatePostings, type Posting } from "@legi/domain";
import type { AccountCreateInput, PersonCreateInput } from "@legi/shared";
import {
  LedgerRepositoryError,
  type CreateTransactionRecord,
  type Dashboard,
  type LedgerAccount,
  type LedgerPerson,
  type LedgerRepository,
  type LedgerTransaction,
} from "./ledger.repository";

export class SqliteLedgerRepository implements LedgerRepository {
  private readonly storage: DurableObjectStorage;

  constructor(storage: DurableObjectStorage) {
    this.storage = storage;
    this.initialize();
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
        const equityId = this.ensureOpeningEquity(input.currency, now);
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

  async ensureCurrencyExchangeAccount(currency: string): Promise<{ id: string }> {
    const existing = this.storage.sql.exec(
      "SELECT id FROM accounts WHERE parent_id IS NOT NULL AND name='Currency Exchange' AND type='asset' AND currency=? LIMIT 1",
      currency,
    ).toArray()[0];
    if (existing) return { id: String(existing.id) };

    const now = new Date().toISOString();
    const parentId = this.ensureParentAccount("Assets", "asset", currency, now);
    const id = crypto.randomUUID();
    this.insertSystemAccount(id, parentId, "Currency Exchange", "asset", currency, now);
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
      const receivableParentId = this.ensureParentAccount("Receivables", "asset", input.currency, now);
      const payableParentId = this.ensureParentAccount("Payables", "liability", input.currency, now);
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

  async listTransactions(): Promise<LedgerTransaction[]> {
    const rows = this.storage.sql.exec(
      `SELECT tx.id,tx.occurred_on AS occurredOn,tx.description,tx.kind,tx.status,tx.source,
              tx.created_at AS createdAt,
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
      createdAt: String(row.createdAt),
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

  private initialize(): void {
    this.storage.sql.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
    this.storage.sql.exec(`CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,parent_id TEXT REFERENCES accounts(id),name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('asset','liability','income','expense','equity')),
      currency TEXT NOT NULL,person_id TEXT,is_system INTEGER NOT NULL DEFAULT 0,
      subtype TEXT,credit_limit_minor INTEGER,statement_day INTEGER,payment_due_day INTEGER,
      archived_at TEXT,version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL
    )`);
    this.storage.sql.exec(`CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY,display_name TEXT NOT NULL,email TEXT,phone TEXT,notes TEXT,
      linked_user_id TEXT,connection_id TEXT,archived_at TEXT,version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,updated_at TEXT NOT NULL
    )`);
    this.storage.sql.exec(`CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,occurred_on TEXT NOT NULL,description TEXT NOT NULL,kind TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'posted' CHECK(status IN ('draft','posted','void')),
      clearing_status TEXT NOT NULL DEFAULT 'uncleared',payee TEXT,tags_json TEXT,due_on TEXT,
      source TEXT NOT NULL DEFAULT 'manual',external_id TEXT,reverses_transaction_id TEXT,
      linked_transfer_id TEXT,fx_rate_to_reporting TEXT,notes TEXT,created_by TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL
    )`);
    this.storage.sql.exec(`CREATE TABLE IF NOT EXISTS postings (
      id TEXT PRIMARY KEY,transaction_id TEXT NOT NULL REFERENCES transactions(id),
      account_id TEXT NOT NULL REFERENCES accounts(id),amount_minor INTEGER NOT NULL CHECK(amount_minor<>0),
      currency TEXT NOT NULL,memo TEXT
    )`);
    this.storage.sql.exec("CREATE UNIQUE INDEX IF NOT EXISTS account_name_currency_idx ON accounts(parent_id,name,currency)");
    this.storage.sql.exec("CREATE UNIQUE INDEX IF NOT EXISTS transaction_external_id_idx ON transactions(source,external_id) WHERE external_id IS NOT NULL");
    this.storage.sql.exec("CREATE INDEX IF NOT EXISTS postings_account_idx ON postings(account_id)");
    this.storage.sql.exec("CREATE INDEX IF NOT EXISTS postings_transaction_idx ON postings(transaction_id)");
    this.storage.sql.exec("INSERT OR IGNORE INTO schema_migrations (version,applied_at) VALUES (1,?)", new Date().toISOString());
    this.seedStarterChart();
  }

  private seedStarterChart(): void {
    if (Number(this.storage.sql.exec("SELECT COUNT(*) AS count FROM accounts").toArray()[0]?.count ?? 0) > 0) return;
    const now = new Date().toISOString();
    const groups: Array<[string, LedgerAccount["type"], string[]]> = [
      ["Assets", "asset", ["Cash", "Chequing", "Savings", "Receivables", "Currency Exchange"]],
      ["Liabilities", "liability", ["Credit Card", "Payables"]],
      ["Income", "income", ["Salary", "Other Income", "Exchange Gain"]],
      ["Expenses", "expense", ["Housing", "Groceries", "Dining", "Transport", "Utilities", "Subscriptions", "Health", "Entertainment", "Shopping", "Other", "Exchange Loss"]],
      ["Equity", "equity", ["Opening Balances"]],
    ];
    this.storage.transactionSync(() => {
      for (const [groupName, type, names] of groups) {
        const parentId = crypto.randomUUID();
        this.insertSystemAccount(parentId, null, groupName, type, "CAD", now);
        for (const name of names) {
          this.insertSystemAccount(crypto.randomUUID(), parentId, name, type, "CAD", now);
        }
      }
    });
  }

  private insertSystemAccount(
    id: string,
    parentId: string | null,
    name: string,
    type: LedgerAccount["type"],
    currency: string,
    now: string,
  ): void {
    this.storage.sql.exec(
      "INSERT INTO accounts (id,parent_id,name,type,currency,is_system,created_at,updated_at,version) VALUES (?,?,?,?,?,1,?,?,1)",
      id,
      parentId,
      name,
      type,
      currency,
      now,
      now,
    );
  }

  private ensureParentAccount(name: string, type: LedgerAccount["type"], currency: string, now: string): string {
    const existing = this.storage.sql.exec(
      "SELECT id FROM accounts WHERE parent_id IS NULL AND name=? AND type=? AND currency=? LIMIT 1",
      name,
      type,
      currency,
    ).toArray()[0];
    if (existing) return String(existing.id);
    const id = crypto.randomUUID();
    this.insertSystemAccount(id, null, name, type, currency, now);
    return id;
  }

  private ensureOpeningEquity(currency: string, now: string): string {
    const existing = this.storage.sql.exec(
      "SELECT id FROM accounts WHERE name='Opening Balances' AND currency=? AND type='equity' LIMIT 1",
      currency,
    ).toArray()[0];
    if (existing) return String(existing.id);
    const parentId = this.ensureParentAccount("Equity", "equity", currency, now);
    const id = crypto.randomUUID();
    this.insertSystemAccount(id, parentId, "Opening Balances", "equity", currency, now);
    return id;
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
       (id,occurred_on,description,kind,status,clearing_status,source,external_id,notes,created_by,version,created_at,updated_at)
       VALUES (?,?,?,?,'posted','uncleared',?,?,?,?,1,?,?)`,
      id,
      input.occurredOn,
      input.description,
      input.kind,
      input.source,
      input.externalId,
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

function nullableString(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function parsePostings(value: unknown): Posting[] {
  if (typeof value !== "string") return [];
  const parsed = JSON.parse(value) as Array<{
    accountId: string;
    amountMinor: number;
    currency: string;
    memo?: string | null;
  }>;
  return parsed.map((posting) => ({
    accountId: posting.accountId,
    amountMinor: minorUnits(posting.amountMinor),
    currency: posting.currency,
    ...(posting.memo ? { memo: posting.memo } : {}),
  }));
}
