import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChartNoAxesColumnIncreasing,
  Ellipsis,
  House,
  Plus,
  Users,
} from "lucide-react";
import { api } from "./api";
import { authClient } from "./auth-client";
import { BrandMark, ThemeToggle } from "../components/brand";
import { CreateAccountSheet } from "../features/accounts/CreateAccountSheet";
import { Activity } from "../features/activity/Activity";
import { Welcome } from "../features/auth/Welcome";
import { Home } from "../features/dashboard/Home";
import { Onboarding } from "../features/onboarding/Onboarding";
import { People } from "../features/people/People";
import { QuickAdd } from "../features/quick-add/QuickAdd";
import { More } from "../features/settings/More";
import { useFxRates } from "../hooks/use-fx-rates";
import { initialTheme, type Theme } from "../lib/theme";

type Tab = "home" | "activity" | "people" | "more";

export function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [quickOpen, setQuickOpen] = useState(false);
  const [accountFormOpen, setAccountFormOpen] = useState(false);
  const [authError, setAuthError] = useState("");
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [displayCurrency, setDisplayCurrency] = useState("CAD");
  const queryClient = useQueryClient();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("legi-theme", theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "light" ? "#0b5d4b" : "#08110e",
    );
  }, [theme]);

  const sessionQuery = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const result = await authClient.getSession();
      if (result.error) throw new Error(result.error.message);
      return result.data;
    },
    retry: false,
  });
  const user = sessionQuery.data?.user;
  const meQuery = useQuery({
    queryKey: ["me", user?.id],
    queryFn: api.me,
    enabled: Boolean(user),
  });
  const ledger = meQuery.data?.ledgers[0];
  const dashboard = useQuery({
    queryKey: ["dashboard", ledger?.ledgerId],
    queryFn: () => api.dashboard(ledger!.ledgerId),
    enabled: Boolean(ledger),
  });
  const onboardingFlag = user ? localStorage.getItem(`legi-onboarded:${user.id}`) !== "true" : false;
  const transactionHistory = useQuery({
    queryKey: ["transactions", ledger?.ledgerId],
    queryFn: () => api.transactions(ledger!.ledgerId),
    enabled: Boolean(onboardingFlag && ledger),
  });
  const fxRates = useFxRates(displayCurrency);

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

  const toggleTheme = () => setTheme((current) => current === "light" ? "dark" : "light");

  async function signOut(): Promise<void> {
    setAuthError("");
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setAuthError(result.error.message ?? "Unable to sign out.");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["session"] });
    } catch (caught) {
      setAuthError(caught instanceof Error ? caught.message : "Unable to sign out.");
    }
  }

  if (sessionQuery.isLoading) {
    return <main className="auth-screen"><div className="skeleton auth-skeleton" /></main>;
  }
  if (!user) {
    return <Welcome
      theme={theme}
      onToggleTheme={toggleTheme}
      onSuccess={() => queryClient.invalidateQueries({ queryKey: ["session"] })}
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
      onDone={(openQuickAdd) => {
        localStorage.setItem(`legi-onboarded:${user.id}`, "true");
        if (openQuickAdd) setQuickOpen(true);
        void queryClient.invalidateQueries();
      }}
    />;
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
        {tab === "home" && <Home
          userName={user.name}
          {...(dashboard.data ? { data: dashboard.data } : {})}
          loading={dashboard.isLoading}
          error={dashboard.error instanceof Error ? dashboard.error.message : ""}
          displayCurrency={displayCurrency}
          fxSnapshot={fxRates.data}
          onViewAccounts={() => setAccountFormOpen(true)}
          onViewActivity={() => setTab("activity")}
        />}
        {tab === "activity" && <Activity ledgerId={ledger.ledgerId} displayCurrency={displayCurrency} fxSnapshot={fxRates.data} />}
        {tab === "people" && <People ledgerId={ledger.ledgerId} displayCurrency={displayCurrency} fxSnapshot={fxRates.data} />}
        {tab === "more" && <More
          displayCurrency={displayCurrency}
          onChangeDisplayCurrency={changeDisplayCurrency}
          fxSnapshot={fxRates.data}
          onAddAccount={() => setAccountFormOpen(true)}
          onSignOut={() => { void signOut(); }}
          error={authError}
        />}
      </main>
      <nav className="bottom-nav" aria-label="Primary navigation">
        <div className="nav-brand"><BrandMark compact /><span>Legi</span></div>
        <button className={tab === "home" ? "active" : ""} onClick={() => setTab("home")}><House /><span>Overview</span></button>
        <button className={tab === "activity" ? "active" : ""} onClick={() => setTab("activity")}><ChartNoAxesColumnIncreasing /><span>Activity</span></button>
        <button className="add-button" aria-label="Add transaction" onClick={() => setQuickOpen(true)}><Plus /></button>
        <button className={tab === "people" ? "active" : ""} onClick={() => setTab("people")}><Users /><span>People</span></button>
        <button className={tab === "more" ? "active" : ""} onClick={() => setTab("more")}><Ellipsis /><span>More</span></button>
      </nav>
      {quickOpen && <QuickAdd ledgerId={ledger.ledgerId} displayCurrency={displayCurrency} fxSnapshot={fxRates.data} onClose={() => setQuickOpen(false)} />}
      {accountFormOpen && <CreateAccountSheet ledgerId={ledger.ledgerId} onClose={() => setAccountFormOpen(false)} />}
    </div>
  );
}
