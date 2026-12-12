import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  Check,
  ShieldCheck,
  Sparkles,
  WalletCards,
} from "lucide-react";
import { api } from "../../app/api";
import { authClient } from "../../app/auth-client";
import { BrandMark, GoogleIcon, ThemeToggle } from "../../components/brand";
import type { Theme } from "../../lib/theme";

export function Welcome({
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
            <div className="preview-balance"><strong>CA$24,860.40</strong><span>+8.4% this month</span></div>
            <div className="preview-chart">
              {[32, 45, 38, 58, 54, 72, 66, 86, 79, 94, 88, 100].map((height, index) => (
                <i key={index} style={{ height: `${height}%` }} />
              ))}
            </div>
            <div className="preview-accounts">
              <span><b>Everyday</b><small>CA$6,420.18</small></span>
              <span><b>Savings</b><small>CA$18,440.22</small></span>
              <span><b>Owed to you</b><small>US$871.00</small></span>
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
