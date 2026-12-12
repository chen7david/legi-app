import type { LedgerAccount } from "../../../ports/ledger.repository";

export function seedStarterChart(storage: DurableObjectStorage): void {
  if (Number(storage.sql.exec("SELECT COUNT(*) AS count FROM accounts").toArray()[0]?.count ?? 0) > 0) return;
  const now = new Date().toISOString();
  const groups: Array<[string, LedgerAccount["type"], string[]]> = [
    ["Assets", "asset", []],
    ["Liabilities", "liability", []],
    ["Income", "income", ["Salary", "Other Income", "Exchange Gain"]],
    ["Expenses", "expense", ["Housing", "Groceries", "Dining", "Transport", "Utilities", "Subscriptions", "Health", "Entertainment", "Shopping", "Other", "Exchange Loss"]],
    ["Equity", "equity", ["Opening Balances"]],
  ];
  storage.transactionSync(() => {
    for (const [groupName, type, names] of groups) {
      const parentId = crypto.randomUUID();
      insertSystemAccount(storage, parentId, null, groupName, type, "USD", now);
      for (const name of names) {
        insertSystemAccount(storage, crypto.randomUUID(), parentId, name, type, "USD", now);
      }
    }
  });
}

export function ensureParentAccount(
  storage: DurableObjectStorage,
  name: string,
  type: LedgerAccount["type"],
  currency: string,
  now: string,
): string {
  const existing = storage.sql.exec(
    "SELECT id FROM accounts WHERE parent_id IS NULL AND name=? AND type=? AND currency=? LIMIT 1",
    name,
    type,
    currency,
  ).toArray()[0];
  if (existing) return String(existing.id);
  const id = crypto.randomUUID();
  insertSystemAccount(storage, id, null, name, type, currency, now);
  return id;
}

export function ensureOpeningEquity(storage: DurableObjectStorage, currency: string, now: string): string {
  const existing = storage.sql.exec(
    "SELECT id FROM accounts WHERE name='Opening Balances' AND currency=? AND type='equity' LIMIT 1",
    currency,
  ).toArray()[0];
  if (existing) return String(existing.id);
  const parentId = ensureParentAccount(storage, "Equity", "equity", currency, now);
  const id = crypto.randomUUID();
  insertSystemAccount(storage, id, parentId, "Opening Balances", "equity", currency, now);
  return id;
}

export function insertSystemAccount(
  storage: DurableObjectStorage,
  id: string,
  parentId: string | null,
  name: string,
  type: LedgerAccount["type"],
  currency: string,
  now: string,
): void {
  storage.sql.exec(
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
