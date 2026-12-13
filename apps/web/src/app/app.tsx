import { lazy, Suspense, useEffect, useState } from "react";
import {
  CalendarClock,
  ChartNoAxesColumnIncreasing,
  CircleUserRound,
  House,
  Plus,
} from "lucide-react";
import { BrandMark, ThemeToggle } from "../components/brand";
import { CreateAccountSheet } from "../features/accounts/CreateAccountSheet";
import { EditAccountSheet } from "../features/accounts/EditAccountSheet";
import { AccountHistory } from "../features/accounts/AccountHistory";
import { Activity } from "../features/activity/Activity";
import { Welcome } from "../features/auth/Welcome";
import { Categories } from "../features/categories/Categories";
import { useSession, useSignOut } from "../features/auth/hooks/use-session";
import { Home } from "../features/dashboard/Home";
import { useDashboard, useMe, useTransactions } from "../features/ledger/hooks/use-ledger-data";
import { Onboarding } from "../features/onboarding/Onboarding";
import { People } from "../features/people/People";
import { Planning } from "../features/planning/Planning";
import { QuickAdd, type QuickKind } from "../features/quick-add/QuickAdd";
import { More } from "../features/settings/More";
import { useFxRates } from "../hooks/use-fx-rates";
import { initialTheme, type Theme } from "../lib/theme";
import type { Account } from "./api";

type Tab = "home" | "activity" | "people" | "planning" | "categories" | "more" | "admin";

const AdminDashboard = lazy(() =>
  import("../features/admin/AdminDashboard").then((module) => ({ default: module.AdminDashboard })),
);

export function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickKind, setQuickKind] = useState<QuickKind>("expense");
  const [quickAccountId, setQuickAccountId] = useState("");
  const [quickPersonId, setQuickPersonId] = useState("");
  const [quickForgivenessDirection, setQuickForgivenessDirection] = useState<"owed_to_me" | "i_owe">("owed_to_me");
  const [accountFormOpen, setAccountFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [historyAccount, setHistoryAccount] = useState<Account | null>(null);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [displayCurrency, setDisplayCurrency] = useState("USD");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("legi-theme", theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "light" ? "#0b5d4b" : "#08110e",
    );
  }, [theme]);

  const sessionQuery = useSession();
  const user = sessionQuery.data?.user;
  const meQuery = useMe(user?.id);
  const ledger = meQuery.data?.ledgers[0];
  const dashboard = useDashboard(ledger?.ledgerId);
  const onboardingFlag = user ? localStorage.getItem(`legi-onboarded:${user.id}`) !== "true" : false;
  const transactionHistory = useTransactions(ledger?.ledgerId, onboardingFlag);
  const fxRates = useFxRates(displayCurrency);
  const signOut = useSignOut();

  useEffect(() => {
    if (!ledger) return;
    const saved = localStorage.getItem(`legi-display-currency:${ledger.ledgerId}`);
    setDisplayCurrency(saved && /^[A-Z]{3}$/.test(saved) ? saved : ledger.reportingCurrency);
  }, [ledger?.ledgerId, ledger?.reportingCurrency]);

  function changeDisplayCurrency(currency: string): void {
    if (!ledger) return;
    setDisplayCurrency(currency);
    localStorage.setItem(`legi-display-currency:${ledger.ledgerId}`, currency);
  }

  function openQuickAdd(
    kind: QuickKind,
    accountId = "",
    personId = "",
    forgivenessDirection: "owed_to_me" | "i_owe" = "owed_to_me",
  ): void {
    setQuickKind(kind);
    setQuickAccountId(accountId);
    setQuickPersonId(personId);
    setQuickForgivenessDirection(forgivenessDirection);
    setQuickOpen(true);
  }

  const toggleTheme = () => setTheme((current) => current === "light" ? "dark" : "light");

  if (sessionQuery.isLoading) {
    return <main className="auth-screen"><div className="skeleton auth-skeleton" /></main>;
  }
  if (!user) {
    return <Welcome
      theme={theme}
      onToggleTheme={toggleTheme}
      initialError={sessionQuery.error instanceof Error ? sessionQuery.error.message : ""}
    />;
  }
  if (meQuery.isLoading) {
    return <main className="auth-screen"><div className="skeleton auth-skeleton" /></main>;
  }
  if (meQuery.error || !ledger) {
    return <main className="auth-screen"><p role="alert">{meQuery.error instanceof Error ? meQuery.error.message : "Your account has no available ledger. Contact support."}</p></main>;
  }
  if (onboardingFlag && transactionHistory.isLoading) {
    return <main className="auth-screen"><div className="skeleton auth-skeleton" /></main>;
  }
  if (onboardingFlag && transactionHistory.data?.length === 0) {
    return <Onboarding
      ledgerId={ledger.ledgerId}
      theme={theme}
      onToggleTheme={toggleTheme}
      onDone={(shouldOpenQuickAdd) => {
        localStorage.setItem(`legi-onboarded:${user.id}`, "true");
        if (shouldOpenQuickAdd) openQuickAdd("expense");
      }}
    />;
  }
  if (tab === "admin" && meQuery.data?.isAdmin) {
    return <Suspense fallback={<main className="admin-shell"><div className="skeleton admin-loading" /></main>}>
      <AdminDashboard theme={theme} onToggleTheme={toggleTheme} onExit={() => setTab("more")} />
    </Suspense>;
  }

  return (
    <div className="app-shell">
      <main className="content">
        <header className="app-topbar">
          <div className="app-identity">
            <BrandMark compact />
            <div><strong>Legi</strong><span>{user.name.split(" ")[0]}&apos;s ledger · {displayCurrency}</span></div>
          </div>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </header>
        {tab === "home" && historyAccount && <AccountHistory
          ledgerId={ledger.ledgerId}
          account={historyAccount}
          displayCurrency={displayCurrency}
          fxSnapshot={fxRates.data}
          onBack={() => setHistoryAccount(null)}
        />}
        {tab === "home" && !historyAccount && <Home
          userName={user.name}
          {...(dashboard.data ? { data: dashboard.data } : {})}
          loading={dashboard.isLoading}
          error={dashboard.error instanceof Error ? dashboard.error.message : ""}
          displayCurrency={displayCurrency}
          fxSnapshot={fxRates.data}
          onAddAccount={() => setAccountFormOpen(true)}
          onRecordExpense={() => openQuickAdd("expense")}
          onRecordIncome={() => openQuickAdd("income")}
          onRecordPaymentForAccount={(accountId) => openQuickAdd("expense", accountId)}
          onEditAccount={setEditingAccount}
          onViewAccountHistory={setHistoryAccount}
          onViewActivity={() => setTab("activity")}
        />}
        {tab === "activity" && <Activity ledgerId={ledger.ledgerId} displayCurrency={displayCurrency} fxSnapshot={fxRates.data} />}
        {tab === "people" && <People
          ledgerId={ledger.ledgerId}
          displayCurrency={displayCurrency}
          fxSnapshot={fxRates.data}
          onRecordRepayment={(person, direction) =>
            openQuickAdd(direction === "owed_to_me" ? "repayment_in" : "repayment_out", "", person.id)}
          onForgiveDebt={(person, direction) =>
            openQuickAdd("debt_forgiveness", "", person.id, direction)}
        />}
        {tab === "planning" && <Planning ledgerId={ledger.ledgerId} displayCurrency={displayCurrency} fxSnapshot={fxRates.data} />}
        {tab === "categories" && <Categories ledgerId={ledger.ledgerId} onEditAccount={setEditingAccount} />}
        {tab === "more" && <More
          userName={user.name}
          userEmail={user.email}
          displayCurrency={displayCurrency}
          onChangeDisplayCurrency={changeDisplayCurrency}
          fxSnapshot={fxRates.data}
          onAddAccount={() => setAccountFormOpen(true)}
          onOpenPlanning={() => setTab("planning")}
          onOpenPeople={() => setTab("people")}
          onOpenCategories={() => setTab("categories")}
          isAdmin={meQuery.data?.isAdmin ?? false}
          onOpenAdmin={() => setTab("admin")}
          onSignOut={() => signOut.mutate()}
          error={signOut.error instanceof Error ? signOut.error.message : ""}
        />}
      </main>
      <nav className="bottom-nav" aria-label="Primary navigation">
        <div className="nav-brand"><BrandMark compact /><span>Legi</span></div>
        <button className={tab === "home" ? "active" : ""} onClick={() => { setTab("home"); setHistoryAccount(null); }}><House /><span>Overview</span></button>
        <button className={tab === "activity" ? "active" : ""} onClick={() => setTab("activity")}><ChartNoAxesColumnIncreasing /><span>Activity</span></button>
        <button className="add-button" aria-label="Add transaction" onClick={() => openQuickAdd("expense")}><Plus /></button>
        <button className={tab === "planning" ? "active" : ""} onClick={() => setTab("planning")}><CalendarClock /><span>Plan</span></button>
        <button className={["more", "people", "categories"].includes(tab) ? "active" : ""} onClick={() => setTab("more")}><CircleUserRound /><span>Settings</span></button>
      </nav>
      {quickOpen && <QuickAdd
        ledgerId={ledger.ledgerId}
        displayCurrency={displayCurrency}
        fxSnapshot={fxRates.data}
        initialKind={quickKind}
        initialAccountId={quickAccountId}
        initialPersonId={quickPersonId}
        initialForgivenessDirection={quickForgivenessDirection}
        onClose={() => setQuickOpen(false)}
      />}
      {accountFormOpen && <CreateAccountSheet ledgerId={ledger.ledgerId} onClose={() => setAccountFormOpen(false)} />}
      {editingAccount && <EditAccountSheet ledgerId={ledger.ledgerId} account={editingAccount} onClose={() => setEditingAccount(null)} />}
    </div>
  );
}
