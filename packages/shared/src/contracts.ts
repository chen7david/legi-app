import { z } from "zod";

export const postingSchema = z.object({
  accountId: z.string().min(1),
  amountMinor: z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER),
  currency: z.string().length(3),
  memo: z.string().optional(),
});

export const quickTransactionSchema = z.object({
  kind: z.enum(["expense", "income", "transfer", "lend", "borrow", "repayment_in", "repayment_out", "card_payment", "opening_balance"]),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDate),
  description: z.string().trim().min(1).max(500),
  amountMinor: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  destinationAmountMinor: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  currency: z.string().length(3),
  fromAccountId: z.string().optional(),
  toAccountId: z.string().optional(),
  expenseAccountId: z.string().optional(),
  incomeAccountId: z.string().optional(),
  receivableAccountId: z.string().optional(),
  payableAccountId: z.string().optional(),
  cardAccountId: z.string().optional(),
  accountId: z.string().optional(),
  personId: z.string().optional(),
  externalId: z.string().min(1).max(200).optional(),
  notes: z.string().max(5000).optional(),
});

export const accountCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  type: z.enum(["asset", "liability", "income", "expense", "equity"]),
  currency: z.string().length(3),
  parentId: z.string().optional(),
  subtype: z.enum(["bank", "cash", "card", "wallet", "investment", "loan", "other"]).optional(),
  openingBalanceMinor: z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER).optional(),
});

export const personCreateSchema = z.object({
  displayName: z.string().trim().min(1).max(150),
  email: z.string().email().optional(),
  phone: z.string().max(50).optional(),
  notes: z.string().max(5000).optional(),
  currency: z.string().length(3).optional(),
});

export const transactionCreateSchema = z.object({
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDate),
  description: z.string().trim().min(1).max(500),
  kind: z.enum(["expense", "income", "transfer", "lend", "borrow", "repayment_in", "repayment_out", "opening_balance", "adjustment", "exchange", "other"]),
  postings: z.array(postingSchema).min(2),
  externalId: z.string().min(1).max(200).optional(),
  notes: z.string().max(5000).optional(),
});

export const errorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});

export type QuickTransactionInput = z.infer<typeof quickTransactionSchema>;
export type AccountCreateInput = z.infer<typeof accountCreateSchema>;
export type PersonCreateInput = z.infer<typeof personCreateSchema>;
export type TransactionCreateInput = z.infer<typeof transactionCreateSchema>;

function isValidDate(value: string): boolean {
  const [year, month, day] = value.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}
