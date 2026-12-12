export function initializeLedgerSchema(storage: DurableObjectStorage): void {
  storage.sql.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
  storage.sql.exec(`CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,parent_id TEXT REFERENCES accounts(id),name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('asset','liability','income','expense','equity')),
    currency TEXT NOT NULL,person_id TEXT,is_system INTEGER NOT NULL DEFAULT 0,
    subtype TEXT,credit_limit_minor INTEGER,statement_day INTEGER,payment_due_day INTEGER,
    archived_at TEXT,version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL
  )`);
  storage.sql.exec(`CREATE TABLE IF NOT EXISTS people (
    id TEXT PRIMARY KEY,display_name TEXT NOT NULL,email TEXT,phone TEXT,notes TEXT,
    linked_user_id TEXT,connection_id TEXT,archived_at TEXT,version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,updated_at TEXT NOT NULL
  )`);
  storage.sql.exec(`CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,occurred_on TEXT NOT NULL,description TEXT NOT NULL,kind TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'posted' CHECK(status IN ('draft','posted','void')),
    clearing_status TEXT NOT NULL DEFAULT 'uncleared',payee TEXT,tags_json TEXT,due_on TEXT,
    source TEXT NOT NULL DEFAULT 'manual',external_id TEXT,reverses_transaction_id TEXT,
    linked_transfer_id TEXT,fx_rate_to_reporting TEXT,notes TEXT,created_by TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL
  )`);
  storage.sql.exec(`CREATE TABLE IF NOT EXISTS postings (
    id TEXT PRIMARY KEY,transaction_id TEXT NOT NULL REFERENCES transactions(id),
    account_id TEXT NOT NULL REFERENCES accounts(id),amount_minor INTEGER NOT NULL CHECK(amount_minor<>0),
    currency TEXT NOT NULL,memo TEXT
  )`);
  storage.sql.exec(`CREATE TABLE IF NOT EXISTS recurring_payments (
    id TEXT PRIMARY KEY,description TEXT NOT NULL,amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
    currency TEXT NOT NULL,cadence TEXT NOT NULL CHECK(cadence IN ('weekly','biweekly','monthly','yearly')),
    next_due_on TEXT NOT NULL,end_on TEXT,anchor_day INTEGER NOT NULL CHECK(anchor_day BETWEEN 1 AND 31),
    category_account_id TEXT NOT NULL REFERENCES accounts(id),
    funding_account_id TEXT NOT NULL REFERENCES accounts(id),auto_post INTEGER NOT NULL DEFAULT 0,
    archived_at TEXT,created_by TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,updated_at TEXT NOT NULL
  )`);
  storage.sql.exec(`CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,category_account_id TEXT NOT NULL REFERENCES accounts(id),
    amount_minor INTEGER NOT NULL CHECK(amount_minor>0),currency TEXT NOT NULL,
    starts_on TEXT NOT NULL,ends_on TEXT,archived_at TEXT,created_by TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL
  )`);
  const transactionColumns = new Set(
    storage.sql.exec("PRAGMA table_info(transactions)").toArray().map((column) => String(column.name)),
  );
  if (!transactionColumns.has("loan_interest_bps")) {
    storage.sql.exec("ALTER TABLE transactions ADD COLUMN loan_interest_bps INTEGER");
  }
  if (!transactionColumns.has("loan_fee_minor")) {
    storage.sql.exec("ALTER TABLE transactions ADD COLUMN loan_fee_minor INTEGER");
  }
  storage.sql.exec("CREATE UNIQUE INDEX IF NOT EXISTS account_name_currency_idx ON accounts(parent_id,name,currency)");
  storage.sql.exec("CREATE UNIQUE INDEX IF NOT EXISTS transaction_external_id_idx ON transactions(source,external_id) WHERE external_id IS NOT NULL");
  storage.sql.exec("CREATE INDEX IF NOT EXISTS postings_account_idx ON postings(account_id)");
  storage.sql.exec("CREATE INDEX IF NOT EXISTS postings_transaction_idx ON postings(transaction_id)");
  storage.sql.exec("CREATE INDEX IF NOT EXISTS recurring_due_idx ON recurring_payments(next_due_on,archived_at,auto_post)");
  storage.sql.exec("CREATE INDEX IF NOT EXISTS budget_category_idx ON budgets(category_account_id,starts_on)");
  storage.sql.exec("CREATE UNIQUE INDEX IF NOT EXISTS budget_category_start_idx ON budgets(category_account_id,starts_on) WHERE archived_at IS NULL");
  storage.sql.exec("INSERT OR IGNORE INTO schema_migrations (version,applied_at) VALUES (1,?)", new Date().toISOString());
  storage.sql.exec("INSERT OR IGNORE INTO schema_migrations (version,applied_at) VALUES (2,?)", new Date().toISOString());
  storage.sql.exec("INSERT OR IGNORE INTO schema_migrations (version,applied_at) VALUES (3,?)", new Date().toISOString());
}
