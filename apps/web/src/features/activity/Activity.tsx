import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { api } from "../../app/api";
import { MoneyValue } from "../../components/money";
import type { FxRateSnapshot } from "../../lib/currency";
import { transactionDisplayAmount } from "../../lib/currency";

export function Activity({
  ledgerId,
  displayCurrency,
  fxSnapshot,
}: {
  ledgerId: string;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
}) {
  const transactions = useQuery({
    queryKey: ["transactions", ledgerId],
    queryFn: () => api.transactions(ledgerId),
  });
  const rates = fxSnapshot?.rates ?? {};
  return (
    <section className="screen">
      <header className="page-heading"><div><p className="eyebrow">Ledger history</p><h1>Activity</h1></div></header>
      {transactions.error && <p className="form-error" role="alert">Could not load activity: {transactions.error.message}</p>}
      <div className="list-card">
        {transactions.data?.map((item) => {
          const amount = transactionDisplayAmount(item);
          return (
            <div className="list-row" key={item.id}>
              <span className="icon-disc activity-icon"><ArrowRight /></span>
              <span className="row-name"><b>{item.description}</b><small>{item.occurredOn} · {item.kind.replaceAll("_", " ")}</small></span>
              {amount && <MoneyValue amountMinor={amount.amountMinor} currency={amount.currency} displayCurrency={displayCurrency} rates={rates} />}
            </div>
          );
        })}
        {!transactions.isLoading && !transactions.error && !transactions.data?.length && <p className="empty">No transactions yet.</p>}
      </div>
    </section>
  );
}
