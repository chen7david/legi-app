import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  Check,
  Ellipsis,
  House,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { api, type Dashboard } from "./api";
import { QuickAdd } from "../features/quick-add";
import { authClient } from "./auth-client";

type Tab = "home" | "activity" | "people" | "more";
type Theme = "light" | "dark";

function money(value: number, currency = "CAD") {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency }).format(value / 100);
}

function initialTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "brand-mark compact" : "brand-mark"} aria-hidden="true">
      <span>L</span>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      <path fill="#4285F4" d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.482h4.844a4.14 4.14 0 0 1-1.797 2.715v2.258h2.909c1.702-1.567 2.684-3.874 2.684-6.614Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.181l-2.909-2.258c-.806.54-1.835.859-3.047.859-2.344 0-4.328-1.584-5.037-3.71H.956v2.332A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.963 10.71A5.41 5.41 0 0 1 3.681 9c0-.593.102-1.17.282-1.71V4.958H.956A9 9 0 0 0 0 9c0 1.452.347 2.827.956 4.042l3.007-2.332Z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.507.454 3.441 1.346l2.581-2.581C13.463.892 11.43 0 9 0A9 9 0 0 0 .956 4.958L3.963 7.29C4.672 5.164 6.656 3.58 9 3.58Z" />
    </svg>
  );
}

function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const nextTheme = theme === "light" ? "dark" : "light";
  return (
    <button className="theme-toggle" onClick={onToggle} aria-label={`Switch to ${nextTheme} mode`}>
      {theme === "light" ? <Moon /> : <Sun />}
      <span>{theme === "light" ? "Dark" : "Light"}</span>
    </button>
  );
}

export function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [quickOpen, setQuickOpen] = useState(false);
  const [accountFormOpen, setAccountFormOpen] = useState(false);
  const [authError, setAuthError] = useState("");
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const queryClient = useQueryClient();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("legi-theme", theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "light" ? "#f4f0e7" : "#0b1512",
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
    return <Onboarding ledgerId={ledger.ledgerId} theme={theme} onToggleTheme={toggleTheme} onDone={(openQuickAdd) => {
      localStorage.setItem(`legi-onboarded:${user.id}`, "true");
      if (openQuickAdd) setQuickOpen(true);
      void queryClient.invalidateQueries();
    }} />;
  }

  return (
    <div className="app-shell">
      <main className="content">
        <header className="app-topbar">
          <div className="app-identity">
            <BrandMark compact />
            <div><strong>Legi</strong><span>{user.name.split(" ")[0]}&apos;s ledger</span></div>
          </div>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </header>
        {tab === "home" && <Home
          userName={user.name}
          {...(dashboard.data ? { data: dashboard.data } : {})}
          loading={dashboard.isLoading}
          error={dashboard.error instanceof Error ? dashboard.error.message : ""}
          onViewAccounts={() => setAccountFormOpen(true)}
          onViewActivity={() => setTab("activity")}
        />}
        {tab === "activity" && <Activity ledgerId={ledger.ledgerId} />}
        {tab === "people" && <People ledgerId={ledger.ledgerId} />}
        {tab === "more" && <More onAddAccount={() => setAccountFormOpen(true)} onSignOut={() => void signOut()} error={authError} />}
      </main>
      <nav className="bottom-nav" aria-label="Primary navigation">
        <div className="nav-brand"><BrandMark compact /><span>Legi</span></div>
        <button className={tab === "home" ? "active" : ""} onClick={() => setTab("home")}><House /><span>Overview</span></button>
        <button className={tab === "activity" ? "active" : ""} onClick={() => setTab("activity")}><ChartNoAxesColumnIncreasing /><span>Activity</span></button>
        <button className="add-button" aria-label="Add transaction" onClick={() => setQuickOpen(true)}><Plus /></button>
        <button className={tab === "people" ? "active" : ""} onClick={() => setTab("people")}><Users /><span>People</span></button>
        <button className={tab === "more" ? "active" : ""} onClick={() => setTab("more")}><Ellipsis /><span>More</span></button>
      </nav>
      {quickOpen && <QuickAdd ledgerId={ledger.ledgerId} onClose={() => setQuickOpen(false)} />}
      {accountFormOpen && <CreateAccountSheet ledgerId={ledger.ledgerId} onClose={() => setAccountFormOpen(false)} />}
    </div>
  );
}

function Welcome({
  theme,
  onToggleTheme,
  onSuccess,
  initialError,
}: {
  theme: Theme;
  onToggleTheme: () => void;
  onSuccess: () => void;
  initialError: string;
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const queryClient = useQueryClient();
  const providers = useQuery({ queryKey: ["auth-providers"], queryFn: api.authProviders });

  async function submitEmail(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const result = mode === "signin"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ name, email, password });
      if (result.error) {
        setError(result.error.message ?? "Unable to sign in.");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["session"] });
      onSuccess();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function signInWithGoogle(): Promise<void> {
    setError("");
    try {
      const result = await authClient.signIn.social({ provider: "google", callbackURL: "/" });
      if (result.error) setError(result.error.message ?? "Google sign-in failed.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Google sign-in failed.");
    }
  }

  function beginSignup(): void {
    setMode("signup");
    document.getElementById("access")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <main className="landing-shell">
      <header className="landing-nav">
        <a className="wordmark" href="#top" aria-label="Legi home"><BrandMark compact /><span>Legi</span></a>
        <div className="landing-nav-actions">
          <span className="status-pill"><span /> Private beta</span>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button className="nav-signin" onClick={() => document.getElementById("access")?.scrollIntoView({ behavior: "smooth" })}>Sign in</button>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="hero-kicker"><Sparkles /> A clearer financial life</p>
          <h1>Every dollar.<br /><span>One clear picture.</span></h1>
          <p className="hero-lede">
            Legi turns scattered accounts, shared money, and everyday spending into one calm, precise view of where you stand.
          </p>
          <div className="hero-actions">
            <button className="primary-cta" onClick={beginSignup}>Start your ledger <ArrowRight /></button>
            <a className="secondary-cta" href="#how-it-works">See how it works</a>
          </div>
          <div className="trust-row">
            <span><Check /> Balanced by design</span>
            <span><ShieldCheck /> Private by default</span>
            <span><Sparkles /> Effortlessly clear</span>
          </div>
          <div className="hero-preview" aria-hidden="true">
            <div className="preview-head"><span>Your financial position</span><span className="live-dot" /></div>
            <div className="preview-balance"><strong>$24,860.40</strong><span>+8.4% this month</span></div>
            <div className="preview-chart">
              {[32, 45, 38, 58, 54, 72, 66, 86, 79, 94, 88, 100].map((height, index) => (
                <i key={index} style={{ height: `${height}%` }} />
              ))}
            </div>
            <div className="preview-accounts">
              <span><b>Everyday</b><small>$6,420.18</small></span>
              <span><b>Savings</b><small>$18,440.22</small></span>
              <span><b>Owed to you</b><small>$1,250.00</small></span>
            </div>
          </div>
        </div>

        <section className="auth-panel" id="access" aria-labelledby="auth-title">
          <div className="auth-panel-head">
            <span className="mini-label">Your private beta access</span>
            <h2 id="auth-title">{mode === "signin" ? "Welcome back." : "Start with clarity."}</h2>
            <p>{mode === "signin" ? "Sign in to continue to your ledger." : "Create your personal ledger in under a minute."}</p>
          </div>
          {providers.data?.google && <>
            <button className="google-button" onClick={() => void signInWithGoogle()}>
              <GoogleIcon />
              Continue with Google
            </button>
            <div className="auth-divider"><span>or continue with email</span></div>
          </>}
          <form onSubmit={(event) => void submitEmail(event)}>
            {mode === "signup" && <label className="text-field"><span>Name</span><input required value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder="Your name" /></label>}
            <label className="text-field"><span>Email</span><input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" /></label>
            <label className="text-field"><span>Password</span><input required type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "signin" ? "current-password" : "new-password"} placeholder="At least 8 characters" /></label>
            {providers.error && <p className="form-error" role="alert">Could not load sign-in providers: {providers.error.message}</p>}
            {(error || initialError) && <p className="form-error" role="alert">{error || initialError}</p>}
            <button className="save-button auth-submit" type="submit" disabled={submitting}>
              {submitting ? "Please wait…" : mode === "signin" ? "Sign in to Legi" : "Create my ledger"}
              {!submitting && <ArrowRight />}
            </button>
          </form>
          <button className="link-button auth-switch" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
            {mode === "signin" ? "New to Legi? Create an account" : "Already have an account? Sign in"}
          </button>
          <p className="auth-footnote"><ShieldCheck /> Your financial data stays yours.</p>
        </section>
      </section>

      <section className="feature-section" id="how-it-works">
        <div className="section-intro">
          <span className="mini-label">Built for the whole picture</span>
          <h2>Less spreadsheet.<br />More confidence.</h2>
        </div>
        <div className="feature-grid">
          <article>
            <span className="feature-icon"><WalletCards /></span>
            <h3>A living balance</h3>
            <p>Cash, savings, cards, and money owed come together in one current view.</p>
          </article>
          <article>
            <span className="feature-icon"><ShieldCheck /></span>
            <h3>Balanced by design</h3>
            <p>Every entry is recorded with accounting-grade precision, so your totals add up.</p>
          </article>
          <article>
            <span className="feature-icon"><ChartNoAxesColumnIncreasing /></span>
            <h3>Clarity you can feel</h3>
            <p>Quick entry and thoughtful summaries keep the signal high and the noise low.</p>
          </article>
        </div>
      </section>
      <footer className="landing-footer">
        <span><BrandMark compact /> Legi</span>
        <span>Know where your money stands.</span>
      </footer>
    </main>
  );
}

function Onboarding({
  ledgerId,
  theme,
  onToggleTheme,
  onDone,
}: {
  ledgerId: string;
  theme: Theme;
  onToggleTheme: () => void;
  onDone: (openQuickAdd?: boolean) => void;
}) {
  const [step, setStep] = useState(1);
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const accounts = useQuery({ queryKey: ["accounts", ledgerId], queryFn: () => api.accounts(ledgerId) });
  const queryClient = useQueryClient();

  async function continueSetup(): Promise<void> {
    if (step === 1) {
      setSaving(true);
      setError("");
      try {
        for (const [accountName, amountText] of Object.entries(balances)) {
          if (!amountText.trim()) continue;
          const amountMinor = Math.round(Number(amountText) * 100);
          if (!Number.isSafeInteger(amountMinor)) {
            throw new Error(`Enter a valid ${accountName} starting balance.`);
          }
          if (amountMinor === 0) continue;
          const account = accounts.data?.find((item) => item.name === accountName && item.isSystem);
          if (!account) throw new Error(`${accountName} account is unavailable.`);
          await api.quickTransaction(ledgerId, {
            kind: "opening_balance",
            accountId: account.id,
            occurredOn: new Date().toISOString().slice(0, 10),
            description: `${accountName} starting balance`,
            amountMinor: Math.abs(amountMinor),
            currency: account.currency,
          });
        }
        await queryClient.invalidateQueries();
        setStep(2);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to save starting balances.");
      } finally {
        setSaving(false);
      }
      return;
    }
    if (step < 3) setStep(step + 1);
    else onDone(true);
  }

  return (
    <main className="auth-screen onboarding-screen">
      <div className="onboarding-topbar"><span className="wordmark"><BrandMark compact /><span>Legi</span></span><ThemeToggle theme={theme} onToggle={onToggleTheme} /></div>
      <section className="auth-card onboarding-card">
        <p className="eyebrow">Step {step} of 3</p>
        <h1>{step === 1 ? "Where is your money?" : step === 2 ? "Does anyone owe you money?" : "You are ready."}</h1>
        {step === 1 && <div className="onboarding-accounts">
          {["Chequing", "Savings", "Cash", "Credit Card"].map((accountName) => (
            <label key={accountName}><span>{accountName}</span><input aria-label={`${accountName} starting balance`} inputMode="decimal" value={balances[accountName] ?? ""} onChange={(event) => setBalances({ ...balances, [accountName]: event.target.value })} placeholder="$0.00" /></label>
          ))}
        </div>}
        {step === 2 && <p className="auth-tagline">Add people later, or skip this step for now.</p>}
        {step === 3 && <p className="auth-tagline">Your ledger is ready for its first expense.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={saving || accounts.isLoading} onClick={() => void continueSetup()}>
          {saving ? "Saving…" : step === 3 ? "Add my first expense" : "Continue"}
        </button>
        {step === 2 && <button className="link-button" onClick={() => setStep(3)}>Skip for now</button>}
      </section>
    </main>
  );
}

function Home({
  userName,
  data,
  loading,
  error,
  onViewAccounts,
  onViewActivity,
}: {
  userName: string;
  data?: Dashboard;
  loading: boolean;
  error: string;
  onViewAccounts: () => void;
  onViewActivity: () => void;
}) {
  if (loading) return <section className="screen"><div className="skeleton" /></section>;
  const visibleAccounts = (data?.accounts ?? []).filter((account) =>
    (account.type === "asset" || account.type === "liability")
    && account.parentId !== null
    && account.personId === null
    && account.archivedAt === null
    && !["Payables", "Receivables", "Currency Exchange"].includes(account.name),
  );
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return (
    <section className="screen dashboard-screen">
      <header className="page-heading">
        <div><p className="eyebrow">{greeting}, {userName.split(" ")[0]}</p><h1>Your money, in focus.</h1></div>
        <span className="privacy-chip"><ShieldCheck /> Private</span>
      </header>
      <article className="net-card">
        <div className="net-card-head"><span>Total net worth</span><span className="live-pill"><i /> Live</span></div>
        <strong>{money(data?.netWorthMinor ?? 0)}</strong>
        <div className="net-card-foot"><span>All accounts included</span><span className="net-spark" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></span></div>
      </article>
      {error && <p className="form-error" role="alert">Could not load your ledger: {error}</p>}
      <div className="summary-grid">
        <article><span className="summary-icon positive"><WalletCards /></span><div><p>Owed to you</p><strong>{money(data?.people.reduce((sum, person) => sum + person.owedToYouMinor, 0) ?? 0)}</strong></div></article>
        <article><span className="summary-icon neutral"><Users /></span><div><p>You owe</p><strong>{money(data?.people.reduce((sum, person) => sum + person.youOweMinor, 0) ?? 0)}</strong></div></article>
      </div>
      <SectionTitle title="Accounts" action="Add account" onClick={onViewAccounts} />
      <div className="list-card">
        {visibleAccounts.slice(0, 6).map((account) => (
          <div className="list-row" key={account.id}>
            <span className="icon-disc account-icon">{account.name.slice(0, 1)}</span>
            <span className="row-name"><b>{account.name}</b><small>{account.type === "asset" ? "Asset account" : "Liability account"}</small></span>
            <strong className={account.balanceMinor < 0 ? "money-negative" : ""}>{money(account.balanceMinor, account.currency)}</strong>
          </div>
        ))}
        {!visibleAccounts.length && <p className="empty">Add an account to get started.</p>}
      </div>
      <SectionTitle title="Recent activity" action="See all" onClick={onViewActivity} />
      <div className="list-card">
        {(data?.transactions ?? []).map((transaction) => (
          <div className="list-row" key={transaction.id}>
            <span className="icon-disc activity-icon"><ArrowRight /></span>
            <span className="row-name"><b>{transaction.description}</b><small>{transaction.occurredOn}</small></span>
            <span className="row-meta">{transaction.kind.replaceAll("_", " ")}</span>
          </div>
        ))}
        {!data?.transactions?.length && <p className="empty">Your activity will appear here.</p>}
      </div>
    </section>
  );
}

function Activity({ ledgerId }: { ledgerId: string }) {
  const transactions = useQuery({ queryKey: ["transactions", ledgerId], queryFn: () => api.transactions(ledgerId) });
  return (
    <section className="screen">
      <header className="page-heading"><div><p className="eyebrow">Ledger history</p><h1>Activity</h1></div></header>
      {transactions.error && <p className="form-error" role="alert">Could not load activity: {transactions.error.message}</p>}
      <div className="list-card">
        {transactions.data?.map((item) => (
          <div className="list-row" key={item.id}>
            <span className="icon-disc activity-icon"><ArrowRight /></span>
            <span className="row-name"><b>{item.description}</b><small>{item.occurredOn}</small></span>
            <span className="row-meta">{item.kind.replaceAll("_", " ")}</span>
          </div>
        ))}
        {!transactions.isLoading && !transactions.error && !transactions.data?.length && <p className="empty">No transactions yet.</p>}
      </div>
    </section>
  );
}

function People({ ledgerId }: { ledgerId: string }) {
  const people = useQuery({ queryKey: ["people", ledgerId], queryFn: () => api.people(ledgerId) });
  const [formOpen, setFormOpen] = useState(false);
  return (
    <section className="screen">
      <header className="page-heading"><div><p className="eyebrow">Shared money</p><h1>People</h1></div><button className="outline-button" onClick={() => setFormOpen(true)}>Add person</button></header>
      {people.error && <p className="form-error" role="alert">Could not load people: {people.error.message}</p>}
      <div className="list-card">
        {people.data?.map((person) => (
          <div className="list-row" key={person.id}>
            <span className="icon-disc person-icon">{person.displayName.slice(0, 1)}</span>
            <span className="row-name"><b>{person.displayName}</b><small>{person.owedToYouMinor - person.youOweMinor >= 0 ? "Owes you" : "You owe"}</small></span>
            <strong>{money(person.owedToYouMinor - person.youOweMinor)}</strong>
          </div>
        ))}
        {!people.isLoading && !people.error && !people.data?.length && <p className="empty">Add someone to track money you lend or borrow.</p>}
      </div>
      {formOpen && <CreatePersonSheet ledgerId={ledgerId} onClose={() => setFormOpen(false)} />}
    </section>
  );
}

function More({ onAddAccount, onSignOut, error }: { onAddAccount: () => void; onSignOut: () => void; error: string }) {
  return (
    <section className="screen">
      <header className="page-heading"><div><p className="eyebrow">Preferences</p><h1>More</h1></div></header>
      <div className="list-card settings-card">
        <button className="list-row simple-row" onClick={onAddAccount}><span className="row-name"><b>Add account</b><small>Bring another account into view</small></span></button>
        <div className="list-row simple-row"><span className="row-name"><b>Reports</b><small>Coming in the next release</small></span></div>
        <button className="list-row simple-row" onClick={onSignOut}><span className="row-name"><b>Sign out</b><small>End this session securely</small></span></button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}

function SectionTitle({ title, action, onClick }: { title: string; action: string; onClick?: () => void }) {
  return <div className="section-title"><h2>{title}</h2><button onClick={onClick}>{action}<ArrowRight /></button></div>;
}

function CreateAccountSheet({ ledgerId, onClose }: { ledgerId: string; onClose: () => void }) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"asset" | "liability" | "income" | "expense">("asset");
  const [currency, setCurrency] = useState("CAD");
  const [openingBalance, setOpeningBalance] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const accounts = useQuery({ queryKey: ["accounts", ledgerId], queryFn: () => api.accounts(ledgerId) });
  const queryClient = useQueryClient();

  async function save(): Promise<void> {
    const parent = accounts.data?.find((account) => account.parentId === null && account.type === type);
    if (!name.trim() || !parent) {
      setError(!name.trim() ? "Enter an account name." : "The account group is unavailable.");
      return;
    }
    const amountMinor = openingBalance.trim() ? Math.round(Number(openingBalance) * 100) : undefined;
    if (amountMinor !== undefined && (!Number.isSafeInteger(amountMinor) || !Number.isFinite(amountMinor))) {
      setError("Enter a valid opening balance.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await api.createAccount(ledgerId, {
        name: name.trim(),
        type,
        currency: currency.trim().toUpperCase(),
        parentId: parent.id,
        ...(amountMinor === undefined || amountMinor === 0 ? {} : { openingBalanceMinor: amountMinor }),
      });
      await queryClient.invalidateQueries();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create account.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="quick-sheet" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <header><div><p className="eyebrow">New account</p><h2 id="account-title">Bring it into view</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <label className="text-field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} autoFocus placeholder="Everyday account" /></label>
        <label className="text-field"><span>Type</span>
          <select className="select-field" value={type} onChange={(event) => {
            const value = event.target.value;
            if (value === "asset" || value === "liability" || value === "income" || value === "expense") setType(value);
          }}>
            <option value="asset">Asset</option><option value="liability">Liability</option><option value="income">Income</option><option value="expense">Expense</option>
          </select>
        </label>
        <label className="text-field"><span>Currency</span><input maxLength={3} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} /></label>
        {(type === "asset" || type === "liability") && <label className="text-field"><span>Opening balance (optional)</span><input inputMode="decimal" value={openingBalance} onChange={(event) => setOpeningBalance(event.target.value)} placeholder="0.00" /></label>}
        {accounts.error && <p className="form-error" role="alert">Could not load account groups: {accounts.error.message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={saving || accounts.isLoading} onClick={() => void save()}>{saving ? "Saving…" : "Create account"}</button>
      </section>
    </div>
  );
}

function CreatePersonSheet({ ledgerId, onClose }: { ledgerId: string; onClose: () => void }) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [currency, setCurrency] = useState("CAD");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  async function save(): Promise<void> {
    if (!displayName.trim()) {
      setError("Enter a name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api.createPerson(ledgerId, {
        displayName: displayName.trim(),
        currency: currency.trim().toUpperCase(),
        ...(email.trim() ? { email: email.trim() } : {}),
      });
      await queryClient.invalidateQueries();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add person.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="quick-sheet" role="dialog" aria-modal="true" aria-labelledby="person-title">
        <header><div><p className="eyebrow">Shared money</p><h2 id="person-title">Add person</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <label className="text-field"><span>Name</span><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} autoFocus placeholder="Their name" /></label>
        <label className="text-field"><span>Email (optional)</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" /></label>
        <label className="text-field"><span>Currency</span><input maxLength={3} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Add person"}</button>
      </section>
    </div>
  );
}
