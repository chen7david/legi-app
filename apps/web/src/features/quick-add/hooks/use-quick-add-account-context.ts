import type { Account } from "../../../app/api";
import { quickKindAccountRole, resolveQuickAccountContext } from "../quick-add-account-context";
import type { QuickKind } from "../quick-add-model";

export function useQuickAddAccountContext({
  kind,
  contextAccount,
  fromAccountId,
  toAccountId,
  fundingAccounts,
  assetAccounts,
  personAssetAccounts,
  personFundingAccounts,
  onKindChange,
  onFromAccountChange,
  onToAccountChange,
  onClearError,
}: {
  kind: QuickKind;
  contextAccount: Account | undefined;
  fromAccountId: string;
  toAccountId: string;
  fundingAccounts: Account[];
  assetAccounts: Account[];
  personAssetAccounts: Account[];
  personFundingAccounts: Account[];
  onKindChange: (kind: QuickKind) => void;
  onFromAccountChange: (id: string) => void;
  onToAccountChange: (id: string) => void;
  onClearError: () => void;
}) {
  const fundingCandidates = kind === "expense" ? personFundingAccounts : personAssetAccounts;
  const defaultFunding = fundingCandidates.find((account) => account.name === "Chequing") ?? fundingCandidates[0];
  const selectedFundingId = fromAccountId || defaultFunding?.id || "";
  const destinationCandidate = personAssetAccounts.find((account) => account.name === "Chequing") ?? personAssetAccounts[0];
  const defaultDestination = kind === "transfer" && destinationCandidate?.id === selectedFundingId
    ? personAssetAccounts.find((account) => account.id !== selectedFundingId)
    : destinationCandidate;
  const selectedDestinationId = toAccountId || defaultDestination?.id || "";
  const selection = resolveQuickAccountContext({
    kind,
    contextAccount,
    currentDestinationId: toAccountId,
    fundingAccounts,
    assetAccounts,
    personAssetAccounts,
  });
  const contextUnavailable = Boolean(contextAccount && quickKindAccountRole(kind) !== "none" && !selection.contextApplied);

  function changeKind(next: QuickKind): void {
    onKindChange(next);
    onClearError();
    if (!contextAccount) return;
    const nextSelection = resolveQuickAccountContext({
      kind: next,
      contextAccount,
      currentDestinationId: toAccountId,
      fundingAccounts,
      assetAccounts,
      personAssetAccounts,
    });
    if (!nextSelection.contextApplied) {
      if (quickKindAccountRole(next) === "source") onFromAccountChange("");
      if (quickKindAccountRole(next) === "destination") onToAccountChange("");
      return;
    }
    if (nextSelection.fromAccountId !== undefined) onFromAccountChange(nextSelection.fromAccountId);
    if (nextSelection.toAccountId !== undefined) onToAccountChange(nextSelection.toAccountId);
  }

  return { selectedFundingId, selectedDestinationId, contextUnavailable, changeKind };
}
