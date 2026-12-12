import { minorUnits, type Posting } from "@legi/domain";

export function nullableString(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

export function parsePostings(value: unknown): Posting[] {
  if (typeof value !== "string") return [];
  const parsed = JSON.parse(value) as Array<{
    accountId: string;
    amountMinor: number;
    currency: string;
    memo?: string | null;
  }>;
  return parsed.map((posting) => ({
    accountId: posting.accountId,
    amountMinor: minorUnits(posting.amountMinor),
    currency: posting.currency,
    ...(posting.memo ? { memo: posting.memo } : {}),
  }));
}
