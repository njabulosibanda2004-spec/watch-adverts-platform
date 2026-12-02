import Link from "next/link";
import { ArrowDownToLine, Wallet } from "lucide-react";
import { formatMoney } from "@/lib/format";

export function BalanceCard({
  balance,
  onWithdraw,
}: {
  balance: number;
  onWithdraw?: () => void;
}) {
  return (
    <section className="rounded-2xl bg-nust p-5 text-white shadow-card">
      <div className="flex items-start justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm text-blue-100">
            <Wallet size={16} /> Your wallet balance
          </p>
          <p className="mt-2 text-4xl font-extrabold tracking-tight">{formatMoney(balance)}</p>
          <p className="mt-1 text-xs text-blue-100">Minimum cash out: $5.00</p>
        </div>
        {onWithdraw ? (
          <button
            onClick={onWithdraw}
            className="flex min-h-11 items-center gap-2 rounded-xl bg-money px-4 text-sm font-bold text-white transition hover:bg-green-700"
          >
            <ArrowDownToLine size={17} /> Cash out
          </button>
        ) : (
          <Link
            href="/dashboard/nust?tab=wallet"
            className="flex min-h-11 items-center gap-2 rounded-xl bg-money px-4 text-sm font-bold text-white"
          >
            Cash out
          </Link>
        )}
      </div>
      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(balance * 20, 100)}%` }} />
      </div>
      <p className="mt-2 text-right text-xs text-blue-100">{balance < 5 ? `${formatMoney(5 - balance)} to withdraw` : "Ready to cash out"}</p>
    </section>
  );
}
