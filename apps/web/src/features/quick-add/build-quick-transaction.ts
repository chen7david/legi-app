import type { QuickTransactionInput } from "@legi/shared";
import type { Account, Person } from "../../app/api";
import { majorToMinor } from "../../lib/currency";
import { localISODate } from "../../lib/dates";
import { defaultDescription, type QuickKind } from "./quick-add-model";
import type { LoanChargeType } from "./LoanTermsFields";

export type QuickAddDraft = {
  kind: QuickKind;
  amount: string;
  description: string;
  accounts: Account[];
  people: Person[];
  selectedFundingId: string;
  selectedDestinationId: string;
  selectedCategoryId: string;
  selectedIncomeId: string;
  personId: string;
  forgivenessDirection: "owed_to_me" | "i_owe";
  loanDueOn: string;
  loanChargeType: LoanChargeType;
  loanInterestRate: string;
  loanFee: string;
  convertedPreview: number | null;
};

export function buildQuickTransaction(draft: QuickAddDraft): { error: string } | { input: QuickTransactionInput } {
  const parsedAmount = Number(draft.amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return { error: "Enter a valid amount greater than zero." };
  }
  if (!navigator.onLine) {
    return { error: "You need to be online to save in this phase." };
  }

  const person = draft.people.find((item) => item.id === draft.personId);
  const sourceAccount = draft.accounts.find((item) => item.id === draft.selectedFundingId);
  const destinationAccount = draft.accounts.find((item) => item.id === draft.selectedDestinationId);
  const currency = draft.kind === "debt_forgiveness"
    ? person?.currency
    : draft.kind === "income" || draft.kind === "borrow" || draft.kind === "repayment_in"
      ? destinationAccount?.currency
      : sourceAccount?.currency;
  if (!currency) return { error: "Add or choose an account first." };

  const amountMinor = majorToMinor(parsedAmount, currency);
  if (amountMinor === null || amountMinor <= 0) {
    return { error: `Enter a valid amount in ${currency}.` };
  }

  const input: QuickTransactionInput = {
    kind: draft.kind,
    occurredOn: localISODate(),
    description: draft.description.trim() || `${defaultDescription(draft.kind)}${person ? ` — ${person.displayName}` : ""}`,
    amountMinor,
    currency,
  };

  if (draft.kind === "expense") {
    if (!draft.selectedFundingId) return { error: "Choose the account you paid from." };
    if (draft.selectedCategoryId) input.expenseAccountId = draft.selectedCategoryId;
    input.fromAccountId = draft.selectedFundingId;
  } else if (draft.kind === "income") {
    if (!draft.selectedDestinationId) return { error: "Choose where the income landed." };
    if (draft.selectedIncomeId) input.incomeAccountId = draft.selectedIncomeId;
    input.toAccountId = draft.selectedDestinationId;
  } else if (draft.kind === "transfer") {
    if (!draft.selectedFundingId || !draft.selectedDestinationId || draft.selectedFundingId === draft.selectedDestinationId) {
      return { error: "Choose two different accounts for the transfer." };
    }
    if (destinationAccount?.type === "liability") {
      if (sourceAccount?.currency !== destinationAccount.currency) {
        return { error: `Pay ${destinationAccount.name} from an account in ${destinationAccount.currency}.` };
      }
      input.kind = "card_payment";
      input.fromAccountId = draft.selectedFundingId;
      input.cardAccountId = draft.selectedDestinationId;
      if (!draft.description.trim()) input.description = `Payment to ${destinationAccount.name}`;
    } else if (sourceAccount?.currency !== destinationAccount?.currency) {
      if (draft.convertedPreview === null) {
        return { error: "An exchange rate is required to save this transfer." };
      }
      input.destinationAmountMinor = draft.convertedPreview;
    }
    input.fromAccountId = draft.selectedFundingId;
    input.toAccountId = draft.selectedDestinationId;
  } else {
    if (!person) return { error: "Choose a person." };
    input.personId = person.id;
    if (draft.kind === "lend") {
      input.fromAccountId = draft.selectedFundingId;
      input.receivableAccountId = person.receivableAccountId;
      if (draft.loanDueOn) input.dueOn = draft.loanDueOn;
      if (draft.loanChargeType === "interest") {
        const rate = Number(draft.loanInterestRate);
        if (!Number.isFinite(rate) || rate <= 0) {
          return { error: "Enter a valid interest percentage." };
        }
        input.loanInterestBps = Math.round(rate * 100);
      }
      if (draft.loanChargeType === "flat") {
        const feeMinor = sourceAccount
          ? majorToMinor(Number(draft.loanFee), sourceAccount.currency)
          : null;
        if (feeMinor === null || feeMinor <= 0) {
          return { error: "Enter a valid flat fee." };
        }
        input.loanFeeMinor = feeMinor;
      }
    } else if (draft.kind === "borrow") {
      input.toAccountId = draft.selectedDestinationId;
      input.payableAccountId = person.payableAccountId;
    } else if (draft.kind === "repayment_in") {
      if (!draft.selectedDestinationId) return { error: "Choose where the repayment was deposited." };
      if (amountMinor > person.owedToYouMinor) {
        return { error: "Repayment cannot exceed the amount this person owes you." };
      }
      input.toAccountId = draft.selectedDestinationId;
      input.receivableAccountId = person.receivableAccountId;
    } else if (draft.kind === "repayment_out") {
      if (!draft.selectedFundingId) return { error: "Choose the account used for repayment." };
      if (amountMinor > person.youOweMinor) {
        return { error: "Repayment cannot exceed the amount you owe this person." };
      }
      input.fromAccountId = draft.selectedFundingId;
      input.payableAccountId = person.payableAccountId;
    } else {
      const outstanding = draft.forgivenessDirection === "owed_to_me" ? person.owedToYouMinor : person.youOweMinor;
      if (amountMinor > outstanding) return { error: "Forgiveness cannot exceed the outstanding balance." };
      input.forgivenessDirection = draft.forgivenessDirection;
      input.receivableAccountId = person.receivableAccountId;
      input.payableAccountId = person.payableAccountId;
    }
  }

  return { input };
}

export function quickAddSaveLabel(kind: QuickKind, isCardPayment: boolean): string {
  if (isCardPayment) return "Record card payment";
  if (kind === "transfer") return "Transfer money";
  if (kind === "income") return "Record income";
  if (kind === "expense") return "Record payment";
  if (kind === "repayment_in" || kind === "repayment_out") return "Record repayment";
  if (kind === "debt_forgiveness") return "Forgive debt";
  return "Save";
}
