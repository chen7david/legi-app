import { ArrowRight, CreditCard } from "lucide-react";
import type { Account } from "../../app/api";
import { CurrencyBadge, TransferRate } from "../../components/money";
import type { FxRateSnapshot } from "../../lib/currency";
import { formatMoney } from "../../lib/currency";
import { AccountBalanceHint, AccountSelect } from "./quick-add-fields";

export function TransferFields({
  sourceAccounts,
  destinationAccounts,
  fromAccountId,
  toAccountId,
  source,
  destination,
  onFromAccountChange,
  onToAccountChange,
  previewMinor,
  convertedPreview,
  rates,
  baseCurrency,
  displayCurrency,
}: {
  sourceAccounts: Account[];
  destinationAccounts: Account[];
  fromAccountId: string;
  toAccountId: string;
  source: Account | undefined;
  destination: Account | undefined;
  onFromAccountChange: (id: string) => void;
  onToAccountChange: (id: string) => void;
  previewMinor: number | null;
  convertedPreview: number | null;
  rates: FxRateSnapshot["rates"];
  baseCurrency: string;
  displayCurrency: string;
}) {
  const isCardPayment = destination?.type === "liability";

  return (
    <>
      <div className="transfer-panels">
        <div><span>From</span><AccountSelect label="" value={fromAccountId} accounts={sourceAccounts} onChange={onFromAccountChange} hideLabel />{source && <AccountBalanceHint account={source} compact />}</div>
        <ArrowRight />
        <div><span>To</span><AccountSelect label="" value={toAccountId} accounts={destinationAccounts} onChange={onToAccountChange} hideLabel />{destination && <AccountBalanceHint account={destination} compact />}</div>
      </div>
      {isCardPayment && (
        <div className="transaction-explainer">
          <CreditCard />
          <div><b>Paying down {destination.name}</b><p>This reduces what you owe and is not counted as spending. The original purchases were already recorded as expenses.</p></div>
        </div>
      )}
      {isCardPayment && source && source.currency !== destination.currency && (
        <p className="field-hint">Pay {destination.name} from an account in {destination.currency}.</p>
      )}
      {source && destination && !isCardPayment && (
        <div className="transfer-preview">
          <div><small>You send</small><strong>{previewMinor === null ? "—" : formatMoney(previewMinor, source.currency)}</strong><CurrencyBadge currency={source.currency} /></div>
          <ArrowRight />
          <div><small>Arrives as</small><strong>{convertedPreview === null ? "—" : formatMoney(convertedPreview, destination.currency)}</strong><CurrencyBadge currency={destination.currency} /></div>
          {convertedPreview !== null && <TransferRate fromCurrency={source.currency} toCurrency={destination.currency} rates={rates} baseCurrency={baseCurrency} />}
          <span className="transfer-source">Display estimate in {displayCurrency} · no fee calculated</span>
        </div>
      )}
    </>
  );
}
