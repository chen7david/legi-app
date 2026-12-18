import { useState } from "react";
import type { ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  ChartNoAxesColumnIncreasing,
  Mail,
  ShieldCheck,
  Users,
  WalletCards,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AdminPeriod } from "../../app/api";
import { BrandMark, ThemeToggle } from "../../components/brand";
import type { Theme } from "../../lib/theme";
import { useAdminDashboard } from "./hooks/use-admin-dashboard";

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: "1px solid var(--line)",
  background: "var(--paper)",
  color: "var(--ink)",
  fontSize: 11,
};

export function AdminDashboard({
  theme,
  onToggleTheme,
  onExit,
}: {
  theme: Theme;
  onToggleTheme: () => void;
  onExit: () => void;
}) {
  const [period, setPeriod] = useState<AdminPeriod>("month");
  const dashboard = useAdminDashboard(period);
  const data = dashboard.data;

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <span className="admin-brand"><BrandMark compact /><span><b>Legi</b><small>Admin console</small></span></span>
        <div>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button className="admin-exit" onClick={onExit}><ArrowLeft /> Back to ledger</button>
        </div>
      </header>
      <section className="admin-content">
        <div className="admin-heading">
          <div><p className="eyebrow">Private operations</p><h1>Clarity for the business.</h1></div>
          <span className="admin-chip"><ShieldCheck /> Admin only</span>
        </div>
        {dashboard.error && <p className="form-error" role="alert">{dashboard.error.message}</p>}
        <div className="admin-metrics">
          <Metric icon={<Activity />} label="Active users" value={data?.activeUsers} note="Active sessions now" />
          <Metric icon={<Users />} label="Total users" value={data?.totalUsers} note={`+${data?.newUsers.month ?? 0} this month`} />
          <Metric icon={<Mail />} label="Active invitations" value={data?.activeInvitations} note={`${data?.invitations.week ?? 0} sent this week`} />
          <Metric icon={<WalletCards />} label="Ledgers" value={data?.ledgers} note="Personal workspaces" />
        </div>
        <div className="admin-period-row">
          <div><h2>Reporting period</h2><p>Compare account and invitation momentum.</p></div>
          <div className="segments admin-segments">
            {(["week", "month", "year"] as const).map((item) => (
              <button key={item} className={period === item ? "active" : ""} onClick={() => setPeriod(item)}>{item}</button>
            ))}
          </div>
        </div>
        <div className="admin-chart-grid">
          <article className="admin-chart-card">
            <div className="admin-card-head"><span><Users /></span><div><h3>User growth</h3><p>New accounts over time</p></div></div>
            <div className="admin-chart admin-chart-users">
              <ResponsiveContainer width="100%" height={235}>
                <AreaChart data={data?.series ?? []} margin={{ top: 12, right: 4, left: -25, bottom: 0 }}>
                  <defs><linearGradient id="usersFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity={.32} /><stop offset="100%" stopColor="currentColor" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid strokeOpacity={.08} vertical={false} />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area type="monotone" dataKey="users" name="New users" stroke="currentColor" strokeWidth={2.5} fill="url(#usersFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </article>
          <article className="admin-chart-card">
            <div className="admin-card-head"><span><Mail /></span><div><h3>Invitation activity</h3><p>Invitations created over time</p></div></div>
            <div className="admin-chart admin-chart-invitations">
              <ResponsiveContainer width="100%" height={235}>
                <BarChart data={data?.series ?? []} margin={{ top: 12, right: 4, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeOpacity={.08} vertical={false} />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--accent-soft)", fillOpacity: .5 }} />
                  <Bar dataKey="invitations" name="Invitations" fill="currentColor" radius={[7, 7, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>
        </div>
        <article className="admin-report-table">
          <div className="admin-card-head"><span><ChartNoAxesColumnIncreasing /></span><div><h3>Period summary</h3><p>Activity across week, month, and year</p></div></div>
          <div className="admin-table-scroll">
            <table>
              <thead><tr><th>Metric</th><th>This week</th><th>This month</th><th>This year</th></tr></thead>
              <tbody>
                <tr><td>New users</td><td>{data?.newUsers.week ?? 0}</td><td>{data?.newUsers.month ?? 0}</td><td>{data?.newUsers.year ?? 0}</td></tr>
                <tr><td>Invitations sent</td><td>{data?.invitations.week ?? 0}</td><td>{data?.invitations.month ?? 0}</td><td>{data?.invitations.year ?? 0}</td></tr>
                <tr><td>Invitations accepted</td><td>{data?.acceptedInvitations.week ?? 0}</td><td>{data?.acceptedInvitations.month ?? 0}</td><td>{data?.acceptedInvitations.year ?? 0}</td></tr>
              </tbody>
            </table>
          </div>
        </article>
        <footer className="admin-footer">Updated from live control-plane data · {data ? new Date(data.generatedAt).toLocaleString() : "Loading"}</footer>
      </section>
    </main>
  );
}

function Metric({ icon, label, value, note }: {
  icon: ReactNode;
  label: string;
  value: number | undefined;
  note: string;
}) {
  return (
    <article className="admin-metric">
      <span>{icon}</span>
      <p>{label}</p>
      <strong>{value ?? "—"}</strong>
      <small>{note}</small>
    </article>
  );
}
