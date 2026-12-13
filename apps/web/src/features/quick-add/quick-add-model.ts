import type { Account } from "../../app/api";
import type { QuickTransactionInput } from "@legi/shared";

export type QuickKind = Extract<
  QuickTransactionInput["kind"],
  | "expense"
  | "income"
  | "transfer"
  | "lend"
  | "borrow"
  | "repayment_in"
  | "repayment_out"
  | "debt_forgiveness"
>;

export const quickKinds: QuickKind[] = ["expense", "income", "transfer", "lend", "borrow"];

export function defaultDescription(kind: QuickKind): string {
  switch (kind) {
    case "expense": return "Expense";
    case "income": return "Income";
    case "transfer": return "Transfer";
    case "lend": return "Loan";
    case "borrow": return "Borrowed";
    case "repayment_in": return "Loan repayment received";
    case "repayment_out": return "Loan repayment sent";
    case "debt_forgiveness": return "Debt forgiveness";
  }
}

export function labelForKind(kind: QuickKind): string {
  return kind === "lend" ? "Lend" : `${kind[0]!.toUpperCase()}${kind.slice(1)}`;
}

export function titleForKind(kind: QuickKind): string {
  switch (kind) {
    case "expense": return "Record payment";
    case "income": return "Record income";
    case "transfer": return "Move money";
    case "lend": return "Lend money";
    case "borrow": return "Record borrowing";
    case "repayment_in": return "Record repayment";
    case "repayment_out": return "Record repayment";
    case "debt_forgiveness": return "Forgive debt";
  }
}

export function accountOptions(accounts: readonly Account[], types: readonly string[]): Account[] {
  return accounts.filter((account) =>
    types.includes(account.type)
    && account.parentId !== null
    && account.personId === null
    && account.archivedAt === null,
  );
}

export function descriptionLabel(kind: QuickKind): string {
  if (kind === "income") return "Paid by / note";
  if (kind === "expense") return "Merchant / note";
  if (kind === "repayment_in" || kind === "repayment_out") return "Repayment note";
  if (kind === "debt_forgiveness") return "Forgiveness note";
  return "Note";
}

export function descriptionPlaceholder(kind: QuickKind): string {
  if (kind === "income") return "Who paid you? e.g. Acme Corp or payroll";
  if (kind === "expense") return "Who did you pay?";
  if (kind === "repayment_in" || kind === "repayment_out") return "Reference or payment note";
  if (kind === "debt_forgiveness") return "Why is this balance being forgiven?";
  return "What was it for?";
}
