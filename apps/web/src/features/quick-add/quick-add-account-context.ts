import type { Account, Person } from "../../app/api";
import type { QuickKind } from "./quick-add-model";

export type QuickAccountRole = "source" | "destination" | "none";

export function quickKindAccountRole(kind: QuickKind): QuickAccountRole {
  if (kind === "income" || kind === "borrow" || kind === "repayment_in") return "destination";
  if (kind === "debt_forgiveness") return "none";
  return "source";
}

export function resolveQuickAccountContext({
  kind,
  contextAccount,
  currentDestinationId,
  fundingAccounts,
  assetAccounts,
  personAssetAccounts,
}: {
  kind: QuickKind;
  contextAccount: Account | undefined;
  currentDestinationId: string;
  fundingAccounts: Account[];
  assetAccounts: Account[];
  personAssetAccounts: Account[];
}): { fromAccountId?: string; toAccountId?: string; contextApplied: boolean } {
  if (!contextAccount || quickKindAccountRole(kind) === "none") return { contextApplied: false };
  const role = quickKindAccountRole(kind);
  const sourceAccounts = kind === "expense" ? fundingAccounts : personAssetAccounts;
  const destinationAccounts = kind === "income" ? assetAccounts : personAssetAccounts;

  if (role === "source" && sourceAccounts.some((account) => account.id === contextAccount.id)) {
    if (kind === "transfer") {
      const destinationId = currentDestinationId !== contextAccount.id
        && assetAccounts.some((account) => account.id === currentDestinationId)
        ? currentDestinationId
        : assetAccounts.find((account) => account.id !== contextAccount.id)?.id;
      return {
        fromAccountId: contextAccount.id,
        toAccountId: destinationId ?? "",
        contextApplied: true,
      };
    }
    return { fromAccountId: contextAccount.id, contextApplied: true };
  }
  if (role === "destination" && destinationAccounts.some((account) => account.id === contextAccount.id)) {
    return { toAccountId: contextAccount.id, contextApplied: true };
  }
  return { contextApplied: false };
}

export function filterPeopleForAccountContext(people: readonly Person[], account: Account | undefined): Person[] {
  return account ? people.filter((person) => person.currency === account.currency) : [...people];
}
