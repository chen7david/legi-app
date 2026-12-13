import { z } from "zod";

export const postingSchema = z.object({
  accountId: z.string().min(1),
  amountMinor: z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER),
  currency: z.string().length(3),
  memo: z.string().optional(),
});

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDate);

export const quickTransactionSchema = z.object({
  kind: z.enum(["expense", "income", "transfer", "lend", "borrow", "repayment_in", "repayment_out", "debt_forgiveness", "card_payment", "opening_balance"]),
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
  dueOn: isoDateSchema.optional(),
  loanInterestBps: z.number().int().min(0).max(100_000).optional(),
  loanFeeMinor: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  forgivenessDirection: z.enum(["owed_to_me", "i_owe"]).optional(),
});

export const accountCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  type: z.enum(["asset", "liability", "income", "expense", "equity"]),
  currency: z.string().length(3),
  parentId: z.string().optional(),
  subtype: z.enum(["bank", "cash", "card", "wallet", "investment", "loan", "other"]).optional(),
  openingBalanceMinor: z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER).optional(),
});

export const accountUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  currency: z.string().length(3).optional(),
}).refine((value) => value.name !== undefined || value.currency !== undefined, {
  message: "Provide an account name or currency",
});

export const personCreateSchema = z.object({
  displayName: z.string().trim().min(1).max(150),
  email: z.string().email().optional(),
  phone: z.string().max(50).optional(),
  notes: z.string().max(5000).optional(),
  currency: z.string().length(3).optional(),
});

export const recurringCadenceSchema = z.enum(["weekly", "biweekly", "monthly", "yearly"]);

export const recurringPaymentCreateSchema = z.object({
  description: z.string().trim().min(1).max(150),
  amountMinor: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  currency: z.string().length(3),
  cadence: recurringCadenceSchema,
  nextDueOn: isoDateSchema,
  endOn: isoDateSchema.optional(),
  categoryAccountId: z.string().min(1),
  fundingAccountId: z.string().min(1),
  autoPost: z.boolean().default(false),
}).refine((value) => !value.endOn || value.endOn >= value.nextDueOn, {
  message: "The end date must be on or after the next due date",
  path: ["endOn"],
});

export const budgetCreateSchema = z.object({
  categoryAccountId: z.string().min(1),
  amountMinor: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  currency: z.string().length(3),
  startsOn: isoDateSchema,
  endsOn: isoDateSchema.optional(),
}).refine((value) => !value.endsOn || value.endsOn >= value.startsOn, {
  message: "The end date must be on or after the start date",
  path: ["endsOn"],
});

export const transactionCreateSchema = z.object({
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDate),
  description: z.string().trim().min(1).max(500),
  kind: z.enum(["expense", "income", "transfer", "lend", "borrow", "repayment_in", "repayment_out", "debt_forgiveness", "card_payment", "opening_balance", "adjustment", "exchange", "reversal", "other"]),
  postings: z.array(postingSchema).min(2),
  externalId: z.string().min(1).max(200).optional(),
  notes: z.string().max(5000).optional(),
  dueOn: isoDateSchema.optional(),
  loanInterestBps: z.number().int().min(0).max(100_000).optional(),
  loanFeeMinor: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
});

export const reverseTransactionSchema = z.object({
  notes: z.string().trim().min(3).max(5000),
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
export type AccountUpdateInput = z.infer<typeof accountUpdateSchema>;
export type PersonCreateInput = z.infer<typeof personCreateSchema>;
export type TransactionCreateInput = z.infer<typeof transactionCreateSchema>;
export type RecurringCadence = z.infer<typeof recurringCadenceSchema>;
export type RecurringPaymentCreateInput = z.infer<typeof recurringPaymentCreateSchema>;
export type BudgetCreateInput = z.infer<typeof budgetCreateSchema>;

function isValidDate(value: string): boolean {
  const [year, month, day] = value.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}
