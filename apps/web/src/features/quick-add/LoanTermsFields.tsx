import { CurrencyAmountInput } from "../../components/currency-amount-input";
import { localISODate } from "../../lib/dates";

export type LoanChargeType = "none" | "interest" | "flat";

export function LoanTermsFields({
  dueOn,
  chargeType,
  interestRate,
  fee,
  currency,
  onDueOnChange,
  onChargeTypeChange,
  onInterestRateChange,
  onFeeChange,
}: {
  dueOn: string;
  chargeType: LoanChargeType;
  interestRate: string;
  fee: string;
  currency: string;
  onDueOnChange: (value: string) => void;
  onChargeTypeChange: (value: LoanChargeType) => void;
  onInterestRateChange: (value: string) => void;
  onFeeChange: (value: string) => void;
}) {
  return (
    <section className="loan-terms">
      <div className="loan-terms-heading"><p className="eyebrow">Return terms</p><h3>When should it come back?</h3></div>
      <label className="text-field"><span>Expected return date</span><input type="date" min={localISODate()} value={dueOn} onChange={(event) => onDueOnChange(event.target.value)} /></label>
      <label className="text-field"><span>Agreed charge</span>
        <select className="select-field" value={chargeType} onChange={(event) => onChargeTypeChange(event.target.value as LoanChargeType)}>
          <option value="none">No interest or fee</option>
          <option value="interest">Interest percentage</option>
          <option value="flat">Flat fee</option>
        </select>
      </label>
      {chargeType === "interest" && <label className="text-field"><span>Interest for this loan (%)</span><input inputMode="decimal" value={interestRate} onChange={(event) => onInterestRateChange(event.target.value.replace(/[^0-9.]/g, ""))} placeholder="5.00" /></label>}
      {chargeType === "flat" && <CurrencyAmountInput currency={currency} value={fee} onChange={onFeeChange} label="Flat fee" />}
      <p className="helper-text">These terms are attached to the loan for reference. The cash movement records the principal you lend now.</p>
    </section>
  );
}
