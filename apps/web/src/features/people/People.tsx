import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../app/api";
import { MoneyValue } from "../../components/money";
import type { FxRateSnapshot } from "../../lib/currency";
import { CreatePersonSheet } from "./CreatePersonSheet";

export function People({
  ledgerId,
  displayCurrency,
  fxSnapshot,
}: {
  ledgerId: string;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
}) {
  const people = useQuery({ queryKey: ["people", ledgerId], queryFn: () => api.people(ledgerId) });
  const [formOpen, setFormOpen] = useState(false);
  const rates = fxSnapshot?.rates ?? {};
  return (
    <section className="screen">
      <header className="page-heading"><div><p className="eyebrow">Shared money</p><h1>People</h1></div><button className="outline-button" onClick={() => setFormOpen(true)}>Add person</button></header>
      {people.error && <p className="form-error" role="alert">Could not load people: {people.error.message}</p>}
      <div className="list-card">
        {people.data?.map((person) => {
          const balance = person.owedToYouMinor - person.youOweMinor;
          return (
            <div className="list-row" key={person.id}>
              <span className="icon-disc person-icon">{person.displayName.slice(0, 1)}</span>
              <span className="row-name"><b>{person.displayName}</b><small>{balance >= 0 ? "Owes you" : "You owe"}</small></span>
              <MoneyValue amountMinor={balance} currency={person.currency} displayCurrency={displayCurrency} rates={rates} />
            </div>
          );
        })}
        {!people.isLoading && !people.error && !people.data?.length && <p className="empty">Add someone to track money you lend or borrow.</p>}
      </div>
      {formOpen && <CreatePersonSheet ledgerId={ledgerId} onClose={() => setFormOpen(false)} />}
    </section>
  );
}
