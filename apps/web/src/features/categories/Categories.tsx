import { useState } from "react";
import { Pencil, Plus, Shapes, Sparkles } from "lucide-react";
import type { Account } from "../../app/api";
import { CurrencyBadge } from "../../components/money";
import { useAccounts } from "../accounts/hooks/use-accounts";
import { CreateAccountSheet } from "../accounts/CreateAccountSheet";

type CategoryType = "expense" | "income";

export function Categories({
  ledgerId,
  onEditAccount,
}: {
  ledgerId: string;
  onEditAccount: (account: Account) => void;
}) {
  const accounts = useAccounts(ledgerId);
  const [type, setType] = useState<CategoryType>("expense");
  const [createOpen, setCreateOpen] = useState(false);
  const categories = (accounts.data ?? []).filter((account) =>
    account.type === type
    && account.parentId !== null
    && account.personId === null
    && account.archivedAt === null,
  );

  return (
    <section className="screen categories-screen">
      <header className="page-heading">
        <div><p className="eyebrow">Classification</p><h1>Categories</h1></div>
        <span className="privacy-chip"><Shapes /> Your structure</span>
      </header>
      <article className="category-explainer">
        <Sparkles />
        <div><b>Categories describe what moved.</b><p>Use expense categories for payments and income categories for money received. They are internal labels, not external bank accounts.</p></div>
      </article>
      <div className="category-toolbar">
        <div className="segments category-segments" aria-label="Category type">
          <button className={type === "expense" ? "active" : ""} onClick={() => setType("expense")}>Expense</button>
          <button className={type === "income" ? "active" : ""} onClick={() => setType("income")}>Income</button>
        </div>
        <button className="add-account-button" onClick={() => setCreateOpen(true)}><Plus /> Add {type} category</button>
      </div>
      {accounts.error && <p className="form-error" role="alert">Could not load categories: {accounts.error.message}</p>}
      <div className="list-card category-list">
        {categories.map((category) => (
          <button className="list-row category-row" key={category.id} onClick={() => onEditAccount(category)}>
            <span className="icon-disc category-icon"><Shapes /></span>
            <span className="row-name"><b>{category.name}</b><small>{category.isSystem ? "Built-in category" : "Custom category"}</small></span>
            <CurrencyBadge currency={category.currency} />
            <Pencil className="category-edit-icon" />
          </button>
        ))}
        {!accounts.isLoading && !categories.length && (
          <div className="empty category-empty">
            <Shapes />
            <p>No {type} categories yet.</p>
            <button className="outline-button" onClick={() => setCreateOpen(true)}><Plus /> Add one</button>
          </div>
        )}
      </div>
      {createOpen && <CreateAccountSheet
        ledgerId={ledgerId}
        initialType={type}
        lockType
        onClose={() => setCreateOpen(false)}
      />}
    </section>
  );
}
