import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BanknoteArrowDown,
  CircleDollarSign,
  CreditCard,
  HandCoins,
  HeartHandshake,
  Landmark,
  RefreshCw,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";

type TransactionTone = "inflow" | "outflow" | "transfer" | "personal" | "neutral";

const VISUALS: Record<string, { icon: LucideIcon; tone: TransactionTone; label: string }> = {
  income: { icon: ArrowDownLeft, tone: "inflow", label: "Money in" },
  opening_balance: { icon: Landmark, tone: "inflow", label: "Opening balance" },
  repayment_in: { icon: ArrowDownLeft, tone: "inflow", label: "Repayment received" },
  expense: { icon: ArrowUpRight, tone: "outflow", label: "Money out" },
  repayment_out: { icon: ArrowUpRight, tone: "outflow", label: "Repayment sent" },
  card_payment: { icon: CreditCard, tone: "outflow", label: "Card payment" },
  transfer: { icon: ArrowLeftRight, tone: "transfer", label: "Account transfer" },
  exchange: { icon: RefreshCw, tone: "transfer", label: "Currency exchange" },
  lend: { icon: HandCoins, tone: "personal", label: "Money lent" },
  borrow: { icon: BanknoteArrowDown, tone: "personal", label: "Money borrowed" },
  debt_forgiveness: { icon: HeartHandshake, tone: "personal", label: "Debt forgiven" },
  reversal: { icon: RotateCcw, tone: "neutral", label: "Transaction reversed" },
  adjustment: { icon: CircleDollarSign, tone: "neutral", label: "Ledger adjustment" },
};

const FALLBACK = { icon: CircleDollarSign, tone: "neutral" as const, label: "Transaction" };

export function TransactionIcon({ kind }: { kind: string }) {
  const visual = VISUALS[kind] ?? FALLBACK;
  const Icon = visual.icon;
  return (
    <span
      className={`icon-disc transaction-icon transaction-icon-${visual.tone}`}
      title={visual.label}
      aria-hidden="true"
    >
      <Icon />
    </span>
  );
}
