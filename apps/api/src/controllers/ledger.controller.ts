import type {
  AccountCreateInput,
  PersonCreateInput,
  QuickTransactionInput,
  TransactionCreateInput,
} from "@legi/shared";

type LedgerService = ReturnType<typeof import("../services/ledger.service").createLedgerService>;

export function createLedgerController(service: LedgerService, actorId: string) {
  return {
    dashboard: () => service.dashboard(),
    listAccounts: () => service.listAccounts(),
    ensureCurrencyExchangeAccount: (currency: string) => service.ensureCurrencyExchangeAccount(currency),
    createAccount: (input: AccountCreateInput) => service.createAccount(input),
    listPeople: () => service.listPeople(),
    createPerson: (input: PersonCreateInput) => service.createPerson(input),
    listTransactions: () => service.listTransactions(),
    createQuickTransaction: (input: QuickTransactionInput) =>
      service.createQuickTransaction(input, actorId),
    createTransaction: (input: TransactionCreateInput) =>
      service.createTransaction(input, actorId),
  };
}
