import { useState } from "react";
import { HandCoins, HeartHandshake } from "lucide-react";
import type { Person } from "../../app/api";
import { MoneyValue } from "../../components/money";
import type { FxRateSnapshot } from "../../lib/currency";
import { CreatePersonSheet } from "./CreatePersonSheet";
import { usePeople } from "./hooks/use-people";

export function People({
  ledgerId,
  displayCurrency,
  fxSnapshot,
  onRecordRepayment,
  onForgiveDebt,
}: {
  ledgerId: string;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
  onRecordRepayment: (person: Person, direction: "owed_to_me" | "i_owe") => void;
  onForgiveDebt: (person: Person, direction: "owed_to_me" | "i_owe") => void;
}) {
  const people = usePeople(ledgerId);
  const [formOpen, setFormOpen] = useState(false);
  const rates = fxSnapshot?.rates ?? {};
  return (
    <section className="screen">
      <header className="page-heading"><div><p className="eyebrow">Shared money</p><h1>People</h1></div><button className="outline-button" onClick={() => setFormOpen(true)}>Add person</button></header>
      {people.error && <p className="form-error" role="alert">Could not load people: {people.error.message}</p>}
      <div className="list-card">
        {people.data?.map((person) => {
          const balance = person.owedToYouMinor - person.youOweMinor;
          const direction = balance >= 0 ? "owed_to_me" : "i_owe";
          return (
            <div className="list-row person-row" key={person.id}>
              <span className="icon-disc person-icon">{person.displayName.slice(0, 1)}</span>
              <span className="row-name"><b>{person.displayName}</b><small>{balance >= 0 ? "Owes you" : "You owe"}</small></span>
              <MoneyValue amountMinor={balance} currency={person.currency} displayCurrency={displayCurrency} rates={rates} />
              {balance !== 0 && (
                <span className="person-actions">
                  <button onClick={() => onRecordRepayment(person, direction)}><HandCoins /> Repay</button>
                  <button onClick={() => onForgiveDebt(person, direction)}><HeartHandshake /> Forgive</button>
                </span>
              )}
            </div>
          );
        })}
        {!people.isLoading && !people.error && !people.data?.length && <p className="empty">Add someone to track money you lend or borrow.</p>}
      </div>
      {formOpen && <CreatePersonSheet ledgerId={ledgerId} onClose={() => setFormOpen(false)} />}
    </section>
  );
}
