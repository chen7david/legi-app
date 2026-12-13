import {
  addDays,
  minorUnits,
  quickTransactionTemplate,
  recurringDatesThrough,
  type RecurringOccurrence,
  validatePostings,
} from "@legi/domain";
import type {
  AccountCreateInput,
  AccountUpdateInput,
  BudgetCreateInput,
  PersonCreateInput,
  QuickTransactionInput,
  RecurringPaymentCreateInput,
  TransactionCreateInput,
} from "@legi/shared";
import {
  type CreateTransactionRecord,
  type LedgerRepository,
} from "../ports/ledger.repository";

export class LedgerApplicationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(
    code: string,
    message: string,
    status = 400,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.code = code;
    this.status = status;
    this.name = "LedgerApplicationError";
  }
}

export function createLedgerService(repository: LedgerRepository) {
  return {
    dashboard: () => repository.dashboard(),
    listAccounts: () => repository.listAccounts(),
    ensureCurrencyExchangeAccount: (currency: string) => repository.ensureCurrencyExchangeAccount(currency),
    ensureCategoryAccount: (type: "income" | "expense", name: string, currency: string) =>
      repository.ensureCategoryAccount(type, name, currency.toUpperCase()),
    createAccount: (input: AccountCreateInput) => repository.createAccount(input),
    updateAccount: (id: string, input: AccountUpdateInput) =>
      repository.updateAccount(id, {
        ...(input.name === undefined ? {} : { name: input.name.trim() }),
        ...(input.currency === undefined ? {} : { currency: input.currency.toUpperCase() }),
      }),
    archiveAccount: (id: string) => repository.archiveAccount(id),
    listPeople: () => repository.listPeople(),
    createPerson: (input: PersonCreateInput) => repository.createPerson({
      ...input,
      currency: input.currency ?? "USD",
    }),
    listTransactions: () => repository.listTransactions(),
    reverseTransaction: (id: string, notes: string, actorId: string) => repository.reverseTransaction(id, notes, actorId),
    listRecurringPayments: () => repository.listRecurringPayments(),
    listBudgets: (asOf: string) => repository.listBudgets(asOf),

    async planning(asOf: string) {
      const [recurringPayments, budgets] = await Promise.all([
        repository.listRecurringPayments(),
        repository.listBudgets(asOf),
      ]);
      const horizonEnd = addDays(asOf, 30);
      const upcomingPayments: RecurringOccurrence[] = recurringPayments.flatMap((rule) =>
        recurringDatesThrough(rule.nextDueOn, rule.cadence, rule.anchorDay, horizonEnd, rule.endOn)
          .map((dueOn) => ({
            dueOn,
            description: rule.description,
            amountMinor: rule.amountMinor,
            currency: rule.currency,
            categoryAccountId: rule.categoryAccountId,
            categoryName: rule.categoryName,
            recurrenceId: rule.id,
            autoPost: rule.autoPost,
          })),
      ).sort((left, right) => left.dueOn.localeCompare(right.dueOn));
      const forecastByCurrency: Record<string, number> = {};
      for (const payment of upcomingPayments) {
        forecastByCurrency[payment.currency] = (forecastByCurrency[payment.currency] ?? 0) + payment.amountMinor;
      }
      return {
        asOf,
        horizonEnd,
        recurringPayments,
        upcomingPayments,
        budgets,
        forecastByCurrency,
      };
    },

    createRecurringPayment: (input: RecurringPaymentCreateInput, actorId: string) =>
      repository.createRecurringPayment({
        ...input,
        currency: input.currency.toUpperCase(),
      }, actorId),
    archiveRecurringPayment: (id: string) => repository.archiveRecurringPayment(id),
    postRecurringPayment: (id: string, actorId: string) => repository.postRecurringPayment(id, actorId),
    processDueRecurringPayments: (asOf: string, actorId: string) =>
      repository.processDueRecurringPayments(asOf, actorId),
    createBudget: (input: BudgetCreateInput, actorId: string) =>
      repository.createBudget({
        ...input,
        currency: input.currency.toUpperCase(),
      }, actorId),
    archiveBudget: (id: string) => repository.archiveBudget(id),

    async createQuickTransaction(input: QuickTransactionInput, actorId: string): Promise<{ id: string }> {
      const accounts = await repository.listAccounts();
      const accountById = new Map(accounts.map((account) => [account.id, account]));
      const additionalAccountCurrencies = new Map<string, string>();
      let postings: CreateTransactionRecord["postings"];
      let expenseAccountId = input.expenseAccountId;
      let incomeAccountId = input.incomeAccountId;
      let forgivenessAccountId: string | undefined;

      if (input.kind === "expense" && !expenseAccountId
        && !findDefaultAccount(accountById, "expense", "Other", input.currency)) {
        expenseAccountId = (await repository.ensureCategoryAccount("expense", "Other", input.currency)).id;
        accountById.set(expenseAccountId, {
          id: expenseAccountId,
          parentId: "",
          name: "Other",
          type: "expense",
          currency: input.currency,
          personId: null,
          isSystem: true,
          archivedAt: null,
          balanceMinor: 0,
        });
        additionalAccountCurrencies.set(expenseAccountId, input.currency);
      }
      if (input.kind === "income" && !incomeAccountId
        && !findDefaultAccount(accountById, "income", "Other Income", input.currency)) {
        incomeAccountId = (await repository.ensureCategoryAccount("income", "Other Income", input.currency)).id;
        accountById.set(incomeAccountId, {
          id: incomeAccountId,
          parentId: "",
          name: "Other Income",
          type: "income",
          currency: input.currency,
          personId: null,
          isSystem: true,
          archivedAt: null,
          balanceMinor: 0,
        });
        additionalAccountCurrencies.set(incomeAccountId, input.currency);
      }
      if (input.kind === "debt_forgiveness") {
        const categoryType = input.forgivenessDirection === "i_owe" ? "income" : "expense";
        forgivenessAccountId = (await repository.ensureCategoryAccount(
          categoryType,
          "Debt Forgiveness",
          input.currency,
        )).id;
        if (forgivenessAccountId) {
          accountById.set(forgivenessAccountId, {
            id: forgivenessAccountId,
            parentId: "",
            name: "Debt Forgiveness",
            type: categoryType,
            currency: input.currency,
            personId: null,
            isSystem: true,
            archivedAt: null,
            balanceMinor: 0,
          });
          additionalAccountCurrencies.set(forgivenessAccountId, input.currency);
        }
      }

      if (input.kind === "debt_forgiveness") {
        if (!forgivenessAccountId || !input.forgivenessDirection) {
          throw new LedgerApplicationError("FORGIVENESS_DIRECTION_REQUIRED", "Choose which debt is being forgiven");
        }
        if (input.forgivenessDirection === "owed_to_me") {
          const receivable = requireAccount(accountById, input.receivableAccountId, "Choose the person's receivable account");
          postings = [
            { accountId: forgivenessAccountId, amountMinor: minorUnits(input.amountMinor), currency: input.currency },
            { accountId: receivable.id, amountMinor: minorUnits(-input.amountMinor), currency: input.currency },
          ];
        } else {
          const payable = requireAccount(accountById, input.payableAccountId, "Choose the person's payable account");
          postings = [
            { accountId: payable.id, amountMinor: minorUnits(input.amountMinor), currency: input.currency },
            { accountId: forgivenessAccountId, amountMinor: minorUnits(-input.amountMinor), currency: input.currency },
          ];
        }
      } else if (input.kind === "opening_balance") {
        const account = requireAccount(accountById, input.accountId, "Choose an account for the opening balance");
        const equity = accounts.find((item) =>
          item.type === "equity"
          && item.name === "Opening Balances"
          && item.currency === input.currency
          && item.isSystem,
        );
        if (!equity) {
          throw new LedgerApplicationError("OPENING_EQUITY_MISSING", "Opening balance account is unavailable", 409);
        }
        const accountAmount = account.type === "liability"
          ? minorUnits(-input.amountMinor)
          : minorUnits(input.amountMinor);
        postings = [
          { accountId: account.id, amountMinor: accountAmount, currency: input.currency },
          { accountId: equity.id, amountMinor: minorUnits(-accountAmount), currency: input.currency },
        ];
      } else {
        const source = input.fromAccountId ? accountById.get(input.fromAccountId) : undefined;
        const destination = input.toAccountId ? accountById.get(input.toAccountId) : undefined;
        if (input.kind === "transfer" && source && destination && source.currency !== destination.currency) {
          if (!input.destinationAmountMinor) {
            throw new LedgerApplicationError("DESTINATION_AMOUNT_REQUIRED", "Choose an amount to convert", 400);
          }
          const [sourceExchange, destinationExchange] = await Promise.all([
            repository.ensureCurrencyExchangeAccount(source.currency),
            repository.ensureCurrencyExchangeAccount(destination.currency),
          ]);
          additionalAccountCurrencies.set(sourceExchange.id, source.currency);
          additionalAccountCurrencies.set(destinationExchange.id, destination.currency);
          postings = [
            { accountId: source.id, amountMinor: minorUnits(-input.amountMinor), currency: source.currency },
            { accountId: sourceExchange.id, amountMinor: minorUnits(input.amountMinor), currency: source.currency },
            { accountId: destinationExchange.id, amountMinor: minorUnits(-input.destinationAmountMinor), currency: destination.currency },
            { accountId: destination.id, amountMinor: minorUnits(input.destinationAmountMinor), currency: destination.currency },
          ];
        } else {
          const templateInput = templateInputFor({
            ...input,
            ...(expenseAccountId ? { expenseAccountId } : {}),
            ...(incomeAccountId ? { incomeAccountId } : {}),
          }, accountById);
          postings = quickTransactionTemplate(templateInput).postings;
        }
      }

      validatePostings(postings, new Map([
        ...accounts.map((account) => [account.id, account.currency] as const),
        ...additionalAccountCurrencies,
      ]));
      const source = input.externalId?.startsWith("api:") ? "api" : "manual";
      return repository.createTransaction({
        occurredOn: input.occurredOn,
        description: input.description,
        kind: input.kind,
        postings,
        source,
        externalId: input.externalId ?? null,
        ...(input.dueOn === undefined ? {} : { dueOn: input.dueOn }),
        ...(input.loanInterestBps === undefined ? {} : { loanInterestBps: input.loanInterestBps }),
        ...(input.loanFeeMinor === undefined ? {} : { loanFeeMinor: input.loanFeeMinor }),
        ...(input.notes === undefined ? {} : { notes: input.notes }),
        createdBy: actorId,
      });
    },

    async createTransaction(input: TransactionCreateInput, actorId: string): Promise<{ id: string }> {
      const accounts = await repository.listAccounts();
      const postings = input.postings.map((posting) => ({
        accountId: posting.accountId,
        amountMinor: minorUnits(posting.amountMinor),
        currency: posting.currency,
        ...(posting.memo === undefined ? {} : { memo: posting.memo }),
      }));
      validatePostings(postings, new Map(accounts.map((account) => [account.id, account.currency])));
      return repository.createTransaction({
        occurredOn: input.occurredOn,
        description: input.description,
        kind: input.kind,
        postings,
        source: "manual",
        externalId: input.externalId ?? null,
        ...(input.dueOn === undefined ? {} : { dueOn: input.dueOn }),
        ...(input.loanInterestBps === undefined ? {} : { loanInterestBps: input.loanInterestBps }),
        ...(input.loanFeeMinor === undefined ? {} : { loanFeeMinor: input.loanFeeMinor }),
        ...(input.notes === undefined ? {} : { notes: input.notes }),
        createdBy: actorId,
      });
    },
  };
}

function requireAccount(
  accounts: ReadonlyMap<string, Awaited<ReturnType<LedgerRepository["listAccounts"]>>[number]>,
  id: string | undefined,
  message: string,
) {
  const account = id ? accounts.get(id) : undefined;
  if (!account) throw new LedgerApplicationError("ACCOUNT_NOT_FOUND", message, 404);
  if (account.archivedAt) throw new LedgerApplicationError("ACCOUNT_ARCHIVED", "Archived accounts cannot receive new postings", 409);
  return account;
}

function templateInputFor(
  input: QuickTransactionInput,
  accounts: ReadonlyMap<string, Awaited<ReturnType<LedgerRepository["listAccounts"]>>[number]>,
) {
  const common = { amountMinor: minorUnits(input.amountMinor), currency: input.currency };

  switch (input.kind) {
    case "expense":
      return {
        kind: "expense" as const,
        ...common,
        expenseAccountId: requireAccount(
          accounts,
          input.expenseAccountId ?? findDefaultAccount(accounts, "expense", "Other", input.currency),
          "Choose an expense category",
        ).id,
        fundingAccountId: requireAccount(
          accounts,
          input.cardAccountId ?? input.fromAccountId,
          "Choose the account used to pay",
        ).id,
      };
    case "income":
      return {
        kind: "income" as const,
        ...common,
        incomeAccountId: requireAccount(
          accounts,
          input.incomeAccountId ?? findDefaultAccount(accounts, "income", "Other Income", input.currency),
          "Choose an income source",
        ).id,
        destinationAccountId: requireAccount(
          accounts,
          input.toAccountId ?? input.fromAccountId,
          "Choose where the income was received",
        ).id,
      };
    case "transfer":
      return {
        kind: "transfer" as const,
        ...common,
        fromAccountId: requireAccount(accounts, input.fromAccountId, "Choose the source account").id,
        toAccountId: requireAccount(accounts, input.toAccountId, "Choose the destination account").id,
      };
    case "lend":
      return {
        kind: "lend" as const,
        ...common,
        fromAccountId: requireAccount(accounts, input.fromAccountId, "Choose the funding account").id,
        receivableAccountId: requireAccount(accounts, input.receivableAccountId, "Choose the person's receivable account").id,
      };
    case "borrow":
      return {
        kind: "borrow" as const,
        ...common,
        intoAccountId: requireAccount(accounts, input.toAccountId ?? input.fromAccountId, "Choose where the borrowed money went").id,
        payableAccountId: requireAccount(accounts, input.payableAccountId, "Choose the person's payable account").id,
      };
    case "repayment_in":
      return {
        kind: "repayment_in" as const,
        ...common,
        intoAccountId: requireAccount(accounts, input.toAccountId ?? input.fromAccountId, "Choose where repayment was received").id,
        receivableAccountId: requireAccount(accounts, input.receivableAccountId, "Choose the person's receivable account").id,
      };
    case "repayment_out":
      return {
        kind: "repayment_out" as const,
        ...common,
        fromAccountId: requireAccount(accounts, input.fromAccountId, "Choose the account used for repayment").id,
        payableAccountId: requireAccount(accounts, input.payableAccountId, "Choose the person's payable account").id,
      };
    case "card_payment":
      return {
        kind: "card_payment" as const,
        ...common,
        fromAccountId: requireAccount(accounts, input.fromAccountId, "Choose the payment account").id,
        cardAccountId: requireAccount(accounts, input.cardAccountId, "Choose the credit card").id,
      };
    case "opening_balance":
      throw new LedgerApplicationError("INVALID_TRANSACTION_KIND", "Opening balances use the opening-balance flow");
    case "debt_forgiveness":
      throw new LedgerApplicationError("INVALID_TRANSACTION_KIND", "Debt forgiveness uses the forgiveness flow");
  }
}

function findDefaultAccount(
  accounts: ReadonlyMap<string, Awaited<ReturnType<LedgerRepository["listAccounts"]>>[number]>,
  type: "expense" | "income",
  name: string,
  currency: string,
): string | undefined {
  return [...accounts.values()].find((account) =>
    account.type === type && account.name === name && account.currency === currency,
  )?.id;
}
