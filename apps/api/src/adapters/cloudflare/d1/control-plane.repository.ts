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
         SELECT ?,tenant.id,'Personal','CAD','America/Toronto',?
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
}
