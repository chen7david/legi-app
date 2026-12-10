import { sqliteTable, text, integer, unique } from "drizzle-orm/sqlite-core";

export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(),
  parentId: text("parent_id"),
  name: text("name").notNull(),
  type: text("type").notNull(),
  currency: text("currency").notNull(),
  personId: text("person_id"),
  isSystem: integer("is_system").notNull().default(0),
  subtype: text("subtype"),
  creditLimitMinor: integer("credit_limit_minor"),
  statementDay: integer("statement_day"),
  paymentDueDay: integer("payment_due_day"),
  archivedAt: text("archived_at"),
  version: integer("version").notNull().default(1),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [unique().on(table.parentId, table.name, table.currency)]);

export const people = sqliteTable("people", {
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  notes: text("notes"),
  linkedUserId: text("linked_user_id"),
  connectionId: text("connection_id"),
  archivedAt: text("archived_at"),
  version: integer("version").notNull().default(1),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const transactions = sqliteTable("transactions", {
  id: text("id").primaryKey(),
  occurredOn: text("occurred_on").notNull(),
  description: text("description").notNull(),
  kind: text("kind").notNull(),
  status: text("status").notNull().default("posted"),
  clearingStatus: text("clearing_status").notNull().default("uncleared"),
  payee: text("payee"),
  tagsJson: text("tags_json"),
  dueOn: text("due_on"),
  source: text("source").notNull().default("manual"),
  externalId: text("external_id"),
  reversesTransactionId: text("reverses_transaction_id"),
  linkedTransferId: text("linked_transfer_id"),
  fxRateToReporting: text("fx_rate_to_reporting"),
  notes: text("notes"),
  createdBy: text("created_by").notNull(),
  version: integer("version").notNull().default(1),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const postings = sqliteTable("postings", {
  id: text("id").primaryKey(),
  transactionId: text("transaction_id").notNull(),
  accountId: text("account_id").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  currency: text("currency").notNull(),
  memo: text("memo"),
});
