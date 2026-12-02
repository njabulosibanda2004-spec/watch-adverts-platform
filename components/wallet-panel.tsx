"use client";

import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { ArrowDownToLine, ArrowUpRight, Clock3 } from "lucide-react";
import { BalanceCard } from "@/components/balance-card";
import { Notice } from "@/components/notice";
import { db, functions } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { formatMoney, toMillis } from "@/lib/format";

interface Transaction {
  id: string;
  title: string;
  amount: number;
  createdAt: number;
  status?: string;
}

export function WalletPanel() {
  const { user, profile, reloadProfile } = useAuth();
  const [items, setItems] = useState<Transaction[]>([]);
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [amount, setAmount] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    const earningsQuery = query(collection(db, "earnings"), where("userId", "==", user.uid));
    const withdrawalsQuery = query(collection(db, "withdrawals"), where("userId", "==", user.uid));
    const earningsUnsub = onSnapshot(earningsQuery, (snapshot) => {
      const earnings = snapshot.docs.map((item) => ({
        id: item.id,
        title: `Watched ${item.data().videoTitle ?? "sponsored video"}`,
        amount: Number(item.data().amount),
        createdAt: toMillis(item.data().createdAt),
      }));
      setItems((current) => [...current.filter((item) => !item.id.startsWith("withdrawal-")), ...earnings].sort((a, b) => b.createdAt - a.createdAt));
    });
    const withdrawalsUnsub = onSnapshot(withdrawalsQuery, (snapshot) => {
      const withdrawals = snapshot.docs.map((item) => ({
        id: `withdrawal-${item.id}`,
        title: `EcoCash withdrawal${item.data().status ? ` · ${item.data().status}` : ""}`,
        amount: -Number(item.data().amount),
        createdAt: toMillis(item.data().createdAt),
        status: item.data().status as string,
      }));
      setItems((current) => [...current.filter((item) => !item.id.startsWith("withdrawal-")), ...withdrawals].sort((a, b) => b.createdAt - a.createdAt));
    });
    return () => { earningsUnsub(); withdrawalsUnsub(); };
  }, [user]);

  async function requestWithdrawal(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const request = httpsCallable<{ amount: number; phone: string }, { message: string }>(functions, "requestWithdrawal");
      const result = await request({ amount: Number(amount), phone: phone.trim() });
      setNotice(result.data.message);
      setShowForm(false);
      setAmount("");
      await reloadProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the withdrawal request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <BalanceCard balance={profile?.balance ?? 0} onWithdraw={() => { setShowForm((open) => !open); setError(""); setNotice(""); }} />
      {notice && <Notice tone="success">{notice}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      {showForm && (
        <form onSubmit={requestWithdrawal} className="rounded-2xl bg-white p-4 shadow-card">
          <h2 className="font-extrabold">Request EcoCash cash out</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">Minimum $5. Your request will be reviewed by the JB_Advert_link team.</p>
          <label className="mt-4 block text-sm font-bold">EcoCash number
            <input required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+263 77 123 4567" className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-nust" />
          </label>
          <label className="mt-3 block text-sm font-bold">Amount in USD
            <input required type="number" step="0.01" min="5" max={profile?.balance ?? 0} value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="5.00" className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-nust" />
          </label>
          <button disabled={busy || Number(amount) > (profile?.balance ?? 0)} className="mt-4 min-h-11 w-full rounded-xl bg-money font-bold text-white disabled:opacity-50">{busy ? "Sending request…" : "Request withdrawal"}</button>
        </form>
      )}
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold">Recent activity</h2>
          <span className="text-xs text-slate-400">Your wallet</span>
        </div>
        <div className="mt-2 divide-y divide-slate-100">
          {items.length ? items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 py-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-green-50 text-money">
                {item.amount > 0 ? <ArrowUpRight size={17} /> : item.status === "pending" ? <Clock3 size={17} /> : <ArrowDownToLine size={17} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{item.title}</span>
                <span className="text-xs text-slate-400">{new Date(item.createdAt).toLocaleDateString()}</span>
              </span>
              <span className="text-sm font-extrabold text-slate-700">{item.amount > 0 ? "+" : ""}{formatMoney(item.amount)}</span>
            </div>
          )) : <p className="py-8 text-center text-sm text-slate-400">Your watch rewards and cash outs will show here.</p>}
        </div>
      </section>
    </div>
  );
}