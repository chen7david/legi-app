import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { House, ChartNoAxesColumnIncreasing, Plus, Users, Ellipsis, X } from "lucide-react";
import { api, type Dashboard } from "./api";
import { QuickAdd } from "../features/quick-add";
import { authClient } from "./auth-client";

type Tab = "home" | "activity" | "people" | "more";

function money(value: number, currency = "CAD") {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency }).format(value / 100);
}

export function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [quickOpen, setQuickOpen] = useState(false);
  const [accountFormOpen, setAccountFormOpen] = useState(false);
  const [authError, setAuthError] = useState("");
  const queryClient = useQueryClient();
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
  const onboarding = user ? localStorage.getItem(`legi-onboarded:${user.id}`) !== "true" : false;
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
  if (onboarding) {
    return <Onboarding ledgerId={ledger.ledgerId} onDone={(openQuickAdd) => {
      localStorage.setItem(`legi-onboarded:${user.id}`, "true");
      if (openQuickAdd) setQuickOpen(true);
      void queryClient.invalidateQueries();
    }} />;
  }

  return (
    <div className="app-shell">
      <main className="content">
        {tab === "home" && <Home
          {...(dashboard.data ? { data: dashboard.data } : {})}
          loading={dashboard.isLoading}
          error={dashboard.error instanceof Error ? dashboard.error.message : ""}
          onOpenProfile={() => setTab("more")}
          onViewAccounts={() => setAccountFormOpen(true)}
          onViewActivity={() => setTab("activity")}
        />}
        {tab === "activity" && <Activity ledgerId={ledger.ledgerId} />}
        {tab === "people" && <People ledgerId={ledger.ledgerId} />}
        {tab === "more" && <More onAddAccount={() => setAccountFormOpen(true)} onSignOut={() => void signOut()} error={authError} />}
      </main>
      <nav className="bottom-nav" aria-label="Primary navigation">
        <button className={tab === "home" ? "active" : ""} onClick={() => setTab("home")}><House /><span>Home</span></button>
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

function Welcome({ onSuccess, initialError }: { onSuccess: () => void; initialError: string }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const queryClient = useQueryClient();
  const providers = useQuery({ queryKey: ["auth-providers"], queryFn: api.authProviders });

  async function submitEmail(): Promise<void> {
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

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="brand-mark">L</div>
        <p className="eyebrow">Legi</p>
        <h1>{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
        <p className="auth-tagline">Know where your money stands.</p>
        <button className="google-button" onClick={signInWithGoogle} disabled={providers.isLoading || !providers.data?.google}>
          Continue with Google
        </button>
        {providers.error && <p className="form-error" role="alert">Could not load sign-in providers: {providers.error.message}</p>}
        {!providers.error && !providers.data?.google && <p className="helper-text">Google sign-in needs OAuth credentials in the Worker environment.</p>}
        {mode === "signup" && <label className="text-field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" /></label>}
        <label className="text-field"><span>Email</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" /></label>
        <label className="text-field"><span>Password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "signin" ? "current-password" : "new-password"} /></label>
        {(error || initialError) && <p className="form-error" role="alert">{error || initialError}</p>}
        <button className="save-button" onClick={submitEmail} disabled={submitting}>
          {submitting ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
        <button className="link-button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
          {mode === "signin" ? "Create account" : "Already have an account? Sign in"}
        </button>
      </section>
    </main>
  );
}

function Onboarding({ ledgerId, onDone }: { ledgerId: string; onDone: (openQuickAdd?: boolean) => void }) {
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
        for (const [name, amountText] of Object.entries(balances)) {
          if (!amountText.trim()) continue;
          const amountMinor = Math.round(Number(amountText) * 100);
          if (!Number.isSafeInteger(amountMinor)) {
            throw new Error(`Enter a valid ${name} starting balance.`);
          }
          if (amountMinor === 0) continue;
          const account = accounts.data?.find((item) => item.name === name && item.isSystem);
          if (!account) throw new Error(`${name} account is unavailable.`);
          await api.quickTransaction(ledgerId, {
            kind: "opening_balance",
            accountId: account.id,
            occurredOn: new Date().toISOString().slice(0, 10),
            description: `${name} starting balance`,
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
    <main className="auth-screen">
      <section className="auth-card onboarding-card">
        <p className="eyebrow">Step {step} of 3</p>
        <h1>{step === 1 ? "Where is your money?" : step === 2 ? "Does anyone owe you money?" : "You are ready"}</h1>
        {step === 1 && <div className="onboarding-accounts">
          {["Chequing", "Savings", "Cash", "Credit Card"].map((name) => (
            <label key={name}><span>{name}</span><input aria-label={`${name} starting balance`} inputMode="decimal" value={balances[name] ?? ""} onChange={(event) => setBalances({ ...balances, [name]: event.target.value })} placeholder="$0.00" /></label>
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
  data,
  loading,
  error,
  onOpenProfile,
  onViewAccounts,
  onViewActivity,
}: {
  data?: Dashboard;
  loading: boolean;
  error: string;
  onOpenProfile: () => void;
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
  return (
    <section className="screen">
      <header className="screen-header">
        <div><p className="eyebrow">Personal ledger</p><h1>Home</h1></div>
        <button className="avatar" aria-label="Open profile" onClick={onOpenProfile}>L</button>
      </header>
      <article className="net-card">
        <p>Net worth</p>
        <strong>{money(data?.netWorthMinor ?? 0)}</strong>
        <span>{error ? "Unable to refresh" : "Synced"}</span>
      </article>
      {error && <p className="form-error" role="alert">Could not load your ledger: {error}</p>}
      <div className="summary-grid">
        <article><p>Owed to you</p><strong>{money(data?.people.reduce((sum, person) => sum + person.owedToYouMinor, 0) ?? 0)}</strong></article>
        <article><p>You owe</p><strong>{money(data?.people.reduce((sum, person) => sum + person.youOweMinor, 0) ?? 0)}</strong></article>
      </div>
      <SectionTitle title="Accounts" action="Add account" onClick={onViewAccounts} />
      <div className="list-card">
        {visibleAccounts.slice(0, 6).map((account) => (
          <div className="list-row" key={account.id}>
            <span className="icon-disc">{account.name[0]}</span>
            <span className="row-name">{account.name}</span>
            <strong>{money(account.balanceMinor, account.currency)}</strong>
          </div>
        ))}
        {!visibleAccounts.length && <p className="empty">Add an account to get started.</p>}
      </div>
      <SectionTitle title="Recent activity" action="See all" onClick={onViewActivity} />
      <div className="list-card">
        {(data?.transactions ?? []).map((transaction) => (
          <div className="list-row" key={transaction.id}>
            <span className="icon-disc">↗</span>
            <span className="row-name">{transaction.description}<small>{transaction.occurredOn}</small></span>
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
      <h1>Activity</h1>
      {transactions.error && <p className="form-error" role="alert">Could not load activity: {transactions.error.message}</p>}
      <div className="list-card">
        {transactions.data?.map((item) => <div className="list-row" key={item.id}><span className="icon-disc">↗</span><span className="row-name">{item.description}<small>{item.occurredOn}</small></span></div>)}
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
      <header className="screen-header"><h1>People</h1><button className="link-button" onClick={() => setFormOpen(true)}>Add person</button></header>
      {people.error && <p className="form-error" role="alert">Could not load people: {people.error.message}</p>}
      <div className="list-card">
        {people.data?.map((person) => (
          <div className="list-row" key={person.id}>
            <span className="icon-disc">{person.displayName[0]}</span>
            <span className="row-name">{person.displayName}</span>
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
      <h1>More</h1>
      <div className="list-card">
        <button className="list-row simple-row" onClick={onAddAccount}><span className="row-name">Add account</span></button>
        <div className="list-row simple-row"><span className="row-name">Reports are not included in this phase.</span></div>
        <button className="list-row simple-row" onClick={onSignOut}><span className="row-name">Sign out</span></button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}

function SectionTitle({ title, action, onClick }: { title: string; action: string; onClick?: () => void }) {
  return <div className="section-title"><h2>{title}</h2><button onClick={onClick}>{action}</button></div>;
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
        <header><h2 id="account-title">Add account</h2><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <label className="text-field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} autoFocus /></label>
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
        <header><h2 id="person-title">Add person</h2><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <label className="text-field"><span>Name</span><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} autoFocus /></label>
        <label className="text-field"><span>Email (optional)</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label className="text-field"><span>Currency</span><input maxLength={3} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Add person"}</button>
      </section>
    </div>
  );
}
