export type MembershipRole = "owner" | "editor" | "viewer";

export type UserLedger = {
  tenantId: string;
  tenantName: string;
  role: MembershipRole;
  ledgerId: string;
  ledgerName: string;
  reportingCurrency: string;
  timezone: string;
};

export type LedgerSchedule = {
  id: string;
  timezone: string;
};

export type AdminPeriod = "week" | "month" | "year";

export type AdminDashboard = {
  period: AdminPeriod;
  generatedAt: string;
  totalUsers: number;
  activeUsers: number;
  totalInvitations: number;
  activeInvitations: number;
  ledgers: number;
  newUsers: Record<AdminPeriod, number>;
  invitations: Record<AdminPeriod, number>;
  acceptedInvitations: Record<AdminPeriod, number>;
  series: Array<{
    key: string;
    label: string;
    users: number;
    invitations: number;
  }>;
};

export class D1ControlPlaneRepository {
  private readonly database: D1Database;

  constructor(database: D1Database) {
    this.database = database;
  }

  async provisionPersonalLedger(userId: string, userName: string): Promise<void> {
    const tenantId = crypto.randomUUID();
    const ledgerId = crypto.randomUUID();
    const membershipId = crypto.randomUUID();
    const now = new Date().toISOString();
    const slug = `personal-${userId}`;
    await this.database.batch([
      this.database.prepare(
        "INSERT INTO tenants (id,name,slug,created_by,created_at) VALUES (?,?,?,?,?) ON CONFLICT(slug) DO NOTHING",
      ).bind(tenantId, `${userName}'s workspace`, slug, userId, now),
      this.database.prepare(
        `INSERT INTO memberships (id,tenant_id,user_id,role,created_at)
         SELECT ?,id,?,'owner',? FROM tenants WHERE slug=?
         ON CONFLICT(tenant_id,user_id) DO NOTHING`,
      ).bind(membershipId, userId, now, slug),
      this.database.prepare(
        `INSERT INTO ledgers (id,tenant_id,name,reporting_currency,timezone,created_at)
        SELECT ?,tenant.id,'Personal','USD','America/Toronto',?
         FROM tenants tenant
         WHERE tenant.slug=?
           AND NOT EXISTS (SELECT 1 FROM ledgers WHERE tenant_id=tenant.id)`,
      ).bind(ledgerId, now, slug),
    ]);
  }

  async listLedgersForUser(userId: string): Promise<UserLedger[]> {
    const result = await this.database.prepare(
      `SELECT tenant.id AS tenantId,tenant.name AS tenantName,membership.role,
              ledger.id AS ledgerId,ledger.name AS ledgerName,
              ledger.reporting_currency AS reportingCurrency,ledger.timezone
       FROM memberships membership
       JOIN tenants tenant ON tenant.id=membership.tenant_id AND tenant.deleted_at IS NULL
       JOIN ledgers ledger ON ledger.tenant_id=tenant.id AND ledger.deleted_at IS NULL
       WHERE membership.user_id=?
       ORDER BY ledger.created_at`,
    ).bind(userId).all<UserLedger>();
    return result.results;
  }

  async roleForLedger(userId: string, ledgerId: string): Promise<MembershipRole | null> {
    const row = await this.database.prepare(
      `SELECT membership.role
       FROM memberships membership
       JOIN ledgers ledger ON ledger.tenant_id=membership.tenant_id
       JOIN tenants tenant ON tenant.id=ledger.tenant_id
       WHERE membership.user_id=? AND ledger.id=?
         AND ledger.deleted_at IS NULL AND tenant.deleted_at IS NULL
       LIMIT 1`,
    ).bind(userId, ledgerId).first<{ role: string }>();
    if (!row) return null;
    if (row.role === "owner" || row.role === "editor" || row.role === "viewer") return row.role;
    throw new Error("Membership role in D1 is invalid");
  }

  async listLedgerSchedules(): Promise<LedgerSchedule[]> {
    const result = await this.database.prepare(
      `SELECT ledger.id,ledger.timezone
       FROM ledgers ledger
       JOIN tenants tenant ON tenant.id=ledger.tenant_id
       WHERE ledger.deleted_at IS NULL AND tenant.deleted_at IS NULL`,
    ).all<LedgerSchedule>();
    return result.results;
  }

  async adminDashboard(period: AdminPeriod): Promise<AdminDashboard> {
    const now = new Date();
    const starts = periodStarts(now);
    const row = await this.database.prepare(
      `SELECT
         (SELECT COUNT(*) FROM user) AS totalUsers,
         (SELECT COUNT(*) FROM ledgers WHERE deleted_at IS NULL) AS ledgers,
         (SELECT COUNT(DISTINCT user_id) FROM session WHERE expires_at > ?) AS activeUsers,
         (SELECT COUNT(*) FROM invitations) AS totalInvitations,
         (SELECT COUNT(*) FROM invitations WHERE accepted_at IS NULL AND expires_at > ?) AS activeInvitations,
         (SELECT COUNT(*) FROM user WHERE created_at >= ?) AS newUsersWeek,
         (SELECT COUNT(*) FROM user WHERE created_at >= ?) AS newUsersMonth,
         (SELECT COUNT(*) FROM user WHERE created_at >= ?) AS newUsersYear,
         (SELECT COUNT(*) FROM invitations WHERE created_at >= ?) AS invitesWeek,
         (SELECT COUNT(*) FROM invitations WHERE created_at >= ?) AS invitesMonth,
         (SELECT COUNT(*) FROM invitations WHERE created_at >= ?) AS invitesYear,
         (SELECT COUNT(*) FROM invitations WHERE accepted_at >= ?) AS acceptedWeek,
         (SELECT COUNT(*) FROM invitations WHERE accepted_at >= ?) AS acceptedMonth,
         (SELECT COUNT(*) FROM invitations WHERE accepted_at >= ?) AS acceptedYear`,
    ).bind(
      now.getTime(),
      now.toISOString(),
      starts.week.getTime(),
      starts.month.getTime(),
      starts.year.getTime(),
      starts.week.toISOString(),
      starts.month.toISOString(),
      starts.year.toISOString(),
      starts.week.toISOString(),
      starts.month.toISOString(),
      starts.year.toISOString(),
    ).first<Record<string, number>>();

    const seriesStart = seriesStartFor(period, now);
    const userBucket = period === "week"
      ? "strftime('%Y-%m-%d',created_at / 1000,'unixepoch')"
      : period === "month"
        ? "strftime('%Y-%m',created_at / 1000,'unixepoch')"
        : "strftime('%Y',created_at / 1000,'unixepoch')";
    const inviteLength = period === "week" ? 10 : period === "month" ? 7 : 4;
    const [userRows, inviteRows] = await Promise.all([
      this.database.prepare(
        `SELECT ${userBucket} AS bucket,COUNT(*) AS count
         FROM user WHERE created_at>=? GROUP BY bucket`,
      ).bind(seriesStart.getTime()).all<{ bucket: string; count: number }>(),
      this.database.prepare(
        `SELECT substr(created_at,1,?) AS bucket,COUNT(*) AS count
         FROM invitations WHERE created_at>=? GROUP BY bucket`,
      ).bind(inviteLength, seriesStart.toISOString()).all<{ bucket: string; count: number }>(),
    ]);
    const userCounts = new Map(userRows.results.map((item) => [item.bucket, Number(item.count)]));
    const inviteCounts = new Map(inviteRows.results.map((item) => [item.bucket, Number(item.count)]));
    const buckets = periodBuckets(period, now);

    return {
      period,
      generatedAt: now.toISOString(),
      totalUsers: Number(row?.totalUsers ?? 0),
      activeUsers: Number(row?.activeUsers ?? 0),
      totalInvitations: Number(row?.totalInvitations ?? 0),
      activeInvitations: Number(row?.activeInvitations ?? 0),
      ledgers: Number(row?.ledgers ?? 0),
      newUsers: {
        week: Number(row?.newUsersWeek ?? 0),
        month: Number(row?.newUsersMonth ?? 0),
        year: Number(row?.newUsersYear ?? 0),
      },
      invitations: {
        week: Number(row?.invitesWeek ?? 0),
        month: Number(row?.invitesMonth ?? 0),
        year: Number(row?.invitesYear ?? 0),
      },
      acceptedInvitations: {
        week: Number(row?.acceptedWeek ?? 0),
        month: Number(row?.acceptedMonth ?? 0),
        year: Number(row?.acceptedYear ?? 0),
      },
      series: buckets.map((bucket) => ({
        ...bucket,
        users: userCounts.get(bucket.key) ?? 0,
        invitations: inviteCounts.get(bucket.key) ?? 0,
      })),
    };
  }
}

function periodStarts(now: Date): Record<AdminPeriod, Date> {
  const day = now.getUTCDay();
  const mondayOffset = day === 0 ? 6 : day - 1;
  const week = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - mondayOffset));
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const year = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  return { week, month, year };
}

function seriesStartFor(period: AdminPeriod, now: Date): Date {
  if (period === "week") {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6));
  }
  if (period === "month") {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  }
  return new Date(Date.UTC(now.getUTCFullYear() - 4, 0, 1));
}

function periodBuckets(period: AdminPeriod, now: Date): Array<{ key: string; label: string }> {
  if (period === "week") {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6 + index));
      return {
        key: date.toISOString().slice(0, 10),
        label: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(date),
      };
    });
  }
  if (period === "month") {
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1));
      return {
        key: date.toISOString().slice(0, 7),
        label: new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(date),
      };
    });
  }
  return Array.from({ length: 5 }, (_, index) => {
    const year = String(now.getUTCFullYear() - 4 + index);
    return { key: year, label: year };
  });
}
