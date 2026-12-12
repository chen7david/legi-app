import { CircleUserRound, LayoutDashboard, Shapes, Users } from "lucide-react";
import { CurrencySelect } from "../../components/currency-select";
import { RateStatus } from "../../components/money";
import type { FxRateSnapshot } from "../../lib/currency";

export function More({
  displayCurrency,
  userName,
  userEmail,
  onChangeDisplayCurrency,
  fxSnapshot,
  onAddAccount,
  onOpenPlanning,
  onOpenPeople,
  onOpenCategories,
  isAdmin,
  onOpenAdmin,
  onSignOut,
  error,
}: {
  displayCurrency: string;
  userName: string;
  userEmail: string;
  onChangeDisplayCurrency: (currency: string) => void;
  fxSnapshot?: FxRateSnapshot | undefined;
  onAddAccount: () => void;
  onOpenPlanning: () => void;
  onOpenPeople: () => void;
  onOpenCategories: () => void;
  isAdmin: boolean;
  onOpenAdmin: () => void;
  onSignOut: () => void;
  error: string;
}) {
  return (
    <section className="screen">
      <header className="page-heading"><div><p className="eyebrow">Preferences</p><h1>Settings</h1></div></header>
      <div className="profile-card">
        <span className="profile-avatar"><CircleUserRound /></span>
        <span><b>{userName}</b><small>{userEmail}</small></span>
      </div>
      {isAdmin && <button className="admin-switch" onClick={onOpenAdmin}><span><LayoutDashboard /></span><span><b>Admin dashboard</b><small>Users, invitations, and reporting</small></span></button>}
      <div className="settings-section">
        <div><h2>Display currency</h2><p>Original amounts stay in their account currency. This only changes the quiet converted view.</p></div>
        <CurrencySelect value={displayCurrency} onChange={onChangeDisplayCurrency} />
        <RateStatus snapshot={fxSnapshot} />
      </div>
      <div className="list-card settings-card">
        <button className="list-row simple-row" onClick={onOpenPeople}><span className="row-name"><b><Users /> People</b><small>Shared balances and people</small></span></button>
        <button className="list-row simple-row" onClick={onOpenCategories}><span className="row-name"><b><Shapes /> Categories</b><small>Manage income and expense categories</small></span></button>
        <button className="list-row simple-row" onClick={onOpenPlanning}><span className="row-name"><b>Recurring payments & budgets</b><small>Plan bills and set monthly limits</small></span></button>
        <button className="list-row simple-row" onClick={onAddAccount}><span className="row-name"><b>Add account</b><small>Bring another account into view</small></span></button>
        <div className="list-row simple-row"><span className="row-name"><b>Reports</b><small>Coming in the next release</small></span></div>
        <button className="list-row simple-row" onClick={onSignOut}><span className="row-name"><b>Sign out</b><small>End this session securely</small></span></button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="settings-footnote">Display conversions use cached reference rates and are never written to your ledger.</p>
    </section>
  );
}
