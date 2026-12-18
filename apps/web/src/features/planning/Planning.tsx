import { useState } from "react";
import type { ReactNode } from "react";
import { CalendarClock, Check, Plus, Repeat2, Target, Trash2 } from "lucide-react";
import type { Budget, RecurringPayment } from "../../app/api";
import { ConfirmSheet } from "../../components/confirm-sheet";
import { MoneyValue } from "../../components/money";
import type { FxRateSnapshot } from "../../lib/currency";
import { formatMoney } from "../../lib/currency";
import { CreateBudgetSheet } from "./CreateBudgetSheet";
import { CreateRecurringSheet } from "./CreateRecurringSheet";
import {
  useArchiveBudget,
  useArchiveRecurringPayment,
  usePlanning,
  usePostRecurringPayment,
} from "./hooks/use-planning";

export function Planning({
  ledgerId,
  displayCurrency,
  fxSnapshot,
}: {
  ledgerId: string;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
}) {
  const planning = usePlanning(ledgerId);
  const postPayment = usePostRecurringPayment(ledgerId);
  const archivePayment = useArchiveRecurringPayment(ledgerId);
  const archiveBudget = useArchiveBudget(ledgerId);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [removingRule, setRemovingRule] = useState<RecurringPayment | null>(null);
  const [removingBudget, setRemovingBudget] = useState<Budget | null>(null);
  const rates = fxSnapshot?.rates ?? {};
  const data = planning.data;
  const forecast = Object.entries(data?.forecastByCurrency ?? {});
  const upcoming = (data?.upcomingPayments ?? []).slice(0, 6);

  return (
    <section className="screen planning-screen">
      <header className="page-heading">
        <div><p className="eyebrow">What is coming</p><h1>Plan ahead.</h1></div>
        <span className="privacy-chip"><CalendarClock /> 30 days</span>
      </header>

      <article className="forecast-card">
        <div className="forecast-heading">
          <span className="forecast-icon"><CalendarClock /></span>
          <div><p>Upcoming payments</p><small>Next 30 days · estimates from your schedule</small></div>
        </div>
        <div className="forecast-values">
          {forecast.length ? forecast.map(([currency, amountMinor]) => (
            <MoneyValue
              key={currency}
              amountMinor={amountMinor}
              currency={currency}
              displayCurrency={displayCurrency}
              rates={rates}
            />
          )) : <strong>No payments scheduled</strong>}
        </div>
        <span className="forecast-note">Conversions are display-only. Scheduled native amounts remain unchanged.</span>
      </article>

      {planning.error && <p className="form-error" role="alert">Could not load your plan: {planning.error.message}</p>}

      <SectionHeading
        icon={<CalendarClock />}
        title="Coming up"
        action="Add payment"
        onAction={() => setRecurringOpen(true)}
      />
      <div className="list-card">
        {upcoming.map((payment) => (
          <div className="list-row" key={`${payment.recurrenceId}:${payment.dueOn}`}>
            <span className="icon-disc planning-icon"><CalendarClock /></span>
            <span className="row-name">
              <b>{payment.description}</b>
              <small>{shortDate(payment.dueOn)} · {payment.categoryName}{payment.autoPost ? " · auto" : ""}</small>
            </span>
            <MoneyValue
              amountMinor={payment.amountMinor}
              currency={payment.currency}
              displayCurrency={displayCurrency}
              rates={rates}
            />
          </div>
        ))}
        {!planning.isLoading && !upcoming.length && (
          <div className="empty planning-empty"><Repeat2 /><p>Add rent, utilities, or any regular bill to see it here.</p></div>
        )}
      </div>

      <SectionHeading icon={<Repeat2 />} title="Recurring payments" action="New rule" onAction={() => setRecurringOpen(true)} />
      <div className="planning-card-grid">
        {(data?.recurringPayments ?? []).map((rule) => (
          <article className="planning-item" key={rule.id}>
            <div className="planning-item-top">
              <span className="icon-disc planning-icon"><Repeat2 /></span>
              <button className="subtle-icon-button" aria-label={`Remove ${rule.description}`} onClick={() => setRemovingRule(rule)}>
                <Trash2 />
              </button>
            </div>
            <h3>{rule.description}</h3>
            <MoneyValue amountMinor={rule.amountMinor} currency={rule.currency} displayCurrency={displayCurrency} rates={rates} />
            <p>{cadenceLabel(rule.cadence)} · next {shortDate(rule.nextDueOn)}</p>
            <div className="planning-item-footer">
              <span className={rule.autoPost ? "status-chip active" : "status-chip"}>{rule.autoPost ? "Auto-post" : "Manual"}</span>
              <button className="small-action" disabled={postPayment.isPending} onClick={() => postPayment.mutate(rule.id)}>
                <Check /> Record now
              </button>
            </div>
          </article>
        ))}
        {!data?.recurringPayments.length && !planning.isLoading && <p className="empty">No recurring payments yet.</p>}
      </div>

      <SectionHeading icon={<Target />} title="Monthly budgets" action="Add budget" onAction={() => setBudgetOpen(true)} />
      <div className="budget-grid">
        {(data?.budgets ?? []).map((budget) => {
          const ratio = budget.amountMinor > 0 ? budget.spentMinor / budget.amountMinor : 0;
          const progress = Math.min(100, Math.max(0, ratio * 100));
          const over = budget.remainingMinor < 0;
          return (
            <article className={`budget-card ${over ? "over-budget" : ""}`} key={budget.id}>
              <div className="budget-card-head">
                <div><span>{budget.categoryName}</span><strong>{Math.round(ratio * 100)}%</strong></div>
                <button className="subtle-icon-button" aria-label={`Remove ${budget.categoryName} budget`} onClick={() => setRemovingBudget(budget)}><Trash2 /></button>
              </div>
              <div className="budget-track"><i style={{ width: `${progress}%` }} /></div>
              <div className="budget-values">
                <span>{formatMoney(budget.spentMinor, budget.currency)} spent</span>
                <span>{formatMoney(budget.amountMinor, budget.currency)} limit</span>
              </div>
              <p>{over ? `${formatMoney(Math.abs(budget.remainingMinor), budget.currency)} over` : `${formatMoney(budget.remainingMinor, budget.currency)} left`} this month</p>
            </article>
          );
        })}
        {!data?.budgets.length && !planning.isLoading && <div className="empty budget-empty"><Target /><p>Create a monthly limit for groceries, dining, or another category.</p></div>}
      </div>

      {recurringOpen && <CreateRecurringSheet ledgerId={ledgerId} onClose={() => setRecurringOpen(false)} />}
      {budgetOpen && <CreateBudgetSheet ledgerId={ledgerId} onClose={() => setBudgetOpen(false)} />}
      {removingRule && <ConfirmSheet
        title={`Remove ${removingRule.description}?`}
        message="Future payments stop being scheduled. Payments already recorded stay in your ledger."
        confirmLabel="Remove recurring payment"
        pendingLabel="Removing…"
        pending={archivePayment.isPending}
        onConfirm={() => archivePayment.mutate(removingRule.id, { onSettled: () => setRemovingRule(null) })}
        onCancel={() => setRemovingRule(null)}
      />}
      {removingBudget && <ConfirmSheet
        title={`Remove the ${removingBudget.categoryName} budget?`}
        message="The monthly limit is removed. Spending already recorded in this category is not affected."
        confirmLabel="Remove budget"
        pendingLabel="Removing…"
        pending={archiveBudget.isPending}
        onConfirm={() => archiveBudget.mutate(removingBudget.id, { onSettled: () => setRemovingBudget(null) })}
        onCancel={() => setRemovingBudget(null)}
      />}
    </section>
  );
}

function SectionHeading({ icon, title, action, onAction }: {
  icon: ReactNode;
  title: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="section-title planning-title">
      <h2>{icon}{title}</h2>
      <button onClick={onAction}><Plus />{action}</button>
    </div>
  );
}

function shortDate(value: string): string {
  return new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric" }).format(
    new Date(`${value}T12:00:00`),
  );
}

function cadenceLabel(cadence: string): string {
  return ({ weekly: "Every week", biweekly: "Every 2 weeks", monthly: "Monthly", yearly: "Yearly" } as Record<string, string>)[cadence] ?? cadence;
}