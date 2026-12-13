import type {
  AccountCreateInput,
  AccountUpdateInput,
  BudgetCreateInput,
  PersonCreateInput,
  QuickTransactionInput,
  RecurringPaymentCreateInput,
  TransactionCreateInput,
} from "@legi/shared";

type LedgerService = ReturnType<typeof import("../services/ledger.service").createLedgerService>;

export function createLedgerController(service: LedgerService, actorId: string) {
  return {
    dashboard: () => service.dashboard(),
    listAccounts: () => service.listAccounts(),
    ensureCurrencyExchangeAccount: (currency: string) => service.ensureCurrencyExchangeAccount(currency),
    ensureCategoryAccount: (type: "income" | "expense", name: string, currency: string) =>
      service.ensureCategoryAccount(type, name, currency),
    createAccount: (input: AccountCreateInput) => service.createAccount(input),
    updateAccount: (id: string, input: AccountUpdateInput) => service.updateAccount(id, input),
    archiveAccount: (id: string) => service.archiveAccount(id),
    listPeople: () => service.listPeople(),
    createPerson: (input: PersonCreateInput) => service.createPerson(input),
    listTransactions: () => service.listTransactions(),
    planning: (asOf: string) => service.planning(asOf),
    listRecurringPayments: () => service.listRecurringPayments(),
    createRecurringPayment: (input: RecurringPaymentCreateInput) =>
      service.createRecurringPayment(input, actorId),
    archiveRecurringPayment: (id: string) => service.archiveRecurringPayment(id),
    postRecurringPayment: (id: string) => service.postRecurringPayment(id, actorId),
    processDueRecurringPayments: (asOf: string) => service.processDueRecurringPayments(asOf, actorId),
    listBudgets: (asOf: string) => service.listBudgets(asOf),
    createBudget: (input: BudgetCreateInput) => service.createBudget(input, actorId),
    archiveBudget: (id: string) => service.archiveBudget(id),
    createQuickTransaction: (input: QuickTransactionInput) =>
      service.createQuickTransaction(input, actorId),
    createTransaction: (input: TransactionCreateInput) =>
      service.createTransaction(input, actorId),
    reverseTransaction: (id: string, notes: string) => service.reverseTransaction(id, notes, actorId),
  };
}
