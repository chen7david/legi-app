import { minorUnits, sumMinorUnits, type MinorUnits } from "./money";

export type Posting = {
  accountId: string;
  amountMinor: MinorUnits;
  currency: string;
  memo?: string;
};

export type TransactionTemplate = {
  id: string;
  kind: "expense" | "income" | "transfer" | "lend" | "borrow" | "repayment_in" | "repayment_out" | "opening_balance" | "card_payment";
  occurredOn: string;
  description: string;
  postings: Posting[];
};

export type LedgerInvariantErrorCode =
  | "TRANSACTION_TOO_SMALL"
  | "ZERO_POSTING"
  | "INVALID_AMOUNT"
  | "UNKNOWN_ACCOUNT"
  | "UNBALANCED_CURRENCY"
  | "CURRENCY_ACCOUNT_MISMATCH";

export class LedgerInvariantError extends Error {
  readonly code: LedgerInvariantErrorCode;

  constructor(
    code: LedgerInvariantErrorCode,
    message: string,
  ) {
    super(message);
    this.code = code;
  }
}

export function validatePostings(
  postings: readonly Posting[],
  accountCurrencies: ReadonlyMap<string, string>,
): void {
  if (postings.length < 2) {
    throw new LedgerInvariantError("TRANSACTION_TOO_SMALL", "A transaction needs at least two postings");
  }

  const totals = new Map<string, number>();
  for (const posting of postings) {
    if (posting.amountMinor === 0) {
      throw new LedgerInvariantError("ZERO_POSTING", "Posting amounts cannot be zero");
    }
    if (!Number.isSafeInteger(posting.amountMinor)) {
      throw new LedgerInvariantError("INVALID_AMOUNT", "Posting amounts must be safe integers");
    }
    const accountCurrency = accountCurrencies.get(posting.accountId);
    if (accountCurrency === undefined) {
      throw new LedgerInvariantError("UNKNOWN_ACCOUNT", "Posting account does not exist");
    }
    if (accountCurrency !== posting.currency) {
      throw new LedgerInvariantError("CURRENCY_ACCOUNT_MISMATCH", "Posting currency must match account currency");
    }
    totals.set(posting.currency, (totals.get(posting.currency) ?? 0) + posting.amountMinor);
  }

  for (const [currency, total] of totals) {
    if (!Number.isSafeInteger(total) || total !== 0) {
      throw new LedgerInvariantError("UNBALANCED_CURRENCY", `Postings do not balance for ${currency}`);
    }
  }
}

export function validateTransaction(
  transaction: TransactionTemplate,
  accountCurrencies: ReadonlyMap<string, string>,
): void {
  validatePostings(transaction.postings, accountCurrencies);
}

export function reversedPostings(postings: readonly Posting[]): Posting[] {
  return postings.map((posting) => ({
    ...posting,
    amountMinor: minorUnits(-posting.amountMinor),
  }));
}

export type QuickTemplateInput =
  | { kind: "expense"; amountMinor: MinorUnits; currency: string; expenseAccountId: string; fundingAccountId: string }
  | { kind: "income"; amountMinor: MinorUnits; currency: string; incomeAccountId: string; destinationAccountId: string }
  | { kind: "transfer"; amountMinor: MinorUnits; currency: string; fromAccountId: string; toAccountId: string }
  | { kind: "lend"; amountMinor: MinorUnits; currency: string; fromAccountId: string; receivableAccountId: string }
  | { kind: "borrow"; amountMinor: MinorUnits; currency: string; intoAccountId: string; payableAccountId: string }
  | { kind: "repayment_in"; amountMinor: MinorUnits; currency: string; intoAccountId: string; receivableAccountId: string }
  | { kind: "repayment_out"; amountMinor: MinorUnits; currency: string; fromAccountId: string; payableAccountId: string }
  | { kind: "card_payment"; amountMinor: MinorUnits; currency: string; fromAccountId: string; cardAccountId: string };

export function quickTransactionTemplate(input: QuickTemplateInput): Omit<TransactionTemplate, "id" | "occurredOn" | "description"> & {
  totalMinor: MinorUnits;
} {
  let postings: Posting[];
  switch (input.kind) {
    case "expense":
      postings = [
        { accountId: input.expenseAccountId, amountMinor: input.amountMinor, currency: input.currency },
        { accountId: input.fundingAccountId, amountMinor: minorUnits(-input.amountMinor), currency: input.currency },
      ];
      break;
    case "income":
      postings = [
        { accountId: input.destinationAccountId, amountMinor: input.amountMinor, currency: input.currency },
        { accountId: input.incomeAccountId, amountMinor: minorUnits(-input.amountMinor), currency: input.currency },
      ];
      break;
    case "transfer":
      postings = [
        { accountId: input.toAccountId, amountMinor: input.amountMinor, currency: input.currency },
        { accountId: input.fromAccountId, amountMinor: minorUnits(-input.amountMinor), currency: input.currency },
      ];
      break;
    case "lend":
      postings = [
        { accountId: input.receivableAccountId, amountMinor: input.amountMinor, currency: input.currency },
        { accountId: input.fromAccountId, amountMinor: minorUnits(-input.amountMinor), currency: input.currency },
      ];
      break;
    case "borrow":
      postings = [
        { accountId: input.intoAccountId, amountMinor: input.amountMinor, currency: input.currency },
        { accountId: input.payableAccountId, amountMinor: minorUnits(-input.amountMinor), currency: input.currency },
      ];
      break;
    case "repayment_in":
      postings = [
        { accountId: input.intoAccountId, amountMinor: input.amountMinor, currency: input.currency },
        { accountId: input.receivableAccountId, amountMinor: minorUnits(-input.amountMinor), currency: input.currency },
      ];
      break;
    case "repayment_out":
      postings = [
        { accountId: input.payableAccountId, amountMinor: input.amountMinor, currency: input.currency },
        { accountId: input.fromAccountId, amountMinor: minorUnits(-input.amountMinor), currency: input.currency },
      ];
      break;
    case "card_payment":
      postings = [
        { accountId: input.cardAccountId, amountMinor: input.amountMinor, currency: input.currency },
        { accountId: input.fromAccountId, amountMinor: minorUnits(-input.amountMinor), currency: input.currency },
      ];
      break;
  }

  return { kind: input.kind, postings, totalMinor: sumMinorUnits(postings.map((posting) => posting.amountMinor)) };
}
