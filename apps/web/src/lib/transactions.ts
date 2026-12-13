import type { Account, Transaction } from "../app/api";

const KIND_LABELS: Record<string, string> = {
  expense: "Expense",
  income: "Income",
  transfer: "Transfer",
  lend: "Lent",
  borrow: "Borrowed",
  repayment_in: "Repayment received",
  repayment_out: "Repayment sent",
  debt_forgiveness: "Debt forgiven",
  card_payment: "Card payment",
  opening_balance: "Opening balance",
  adjustment: "Adjustment",
  exchange: "Currency exchange",
  reversal: "Reversal",
  other: "Other",
};

export function transactionKindLabel(kind: string): string {
  return KIND_LABELS[kind] ?? kind.replaceAll("_", " ");
}

export function transactionFlowLabel(
  transaction: Transaction,
  accounts: readonly Account[],
): string {
  const byId = new Map(accounts.map((account) => [account.id, account]));
  const visible = transaction.postings.filter((posting) => {
    const account = byId.get(posting.accountId);
    return account?.name !== "Currency Exchange";
  });
  const outgoing = visible.find((posting) => posting.amountMinor < 0);
  const incoming = visible.find((posting) => posting.amountMinor > 0);
  const source = outgoing ? accountName(outgoing.accountId, byId) : "Outside ledger";
  const destination = incoming ? accountName(incoming.accountId, byId) : "Outside ledger";

  switch (transaction.kind) {
    case "transfer":
      return `From ${source} to ${destination}`;
    case "expense":
      return `Paid from ${source} · ${destination}`;
    case "income":
      return `${source} → ${destination}`;
    case "lend":
      return `From ${source} · loan to ${destination}`;
    case "borrow":
      return `Borrowed from ${source} into ${destination}`;
    case "repayment_in":
      return `Repaid from ${source} into ${destination}`;
    case "repayment_out":
      return `Repaid from ${source} · ${destination}`;
    case "card_payment":
      return `Card payment from ${source} to ${destination}`;
    case "reversal":
      return `Reversal across ${source} and ${destination}`;
    case "opening_balance":
      return `Opening balance for ${incoming ? destination : source}`;
    default:
      return `${source} → ${destination}`;
  }
}

function accountName(accountId: string, accounts: ReadonlyMap<string, Account>): string {
  const account = accounts.get(accountId);
  if (!account) return "Unknown account";
  if (account.personId) return `${account.name} · person`;
  return account.name;
}
