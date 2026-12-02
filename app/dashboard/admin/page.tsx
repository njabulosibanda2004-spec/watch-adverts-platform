"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { httpsCallable } from "firebase/functions";
import { collection, getDocs, updateDoc, doc } from "firebase/firestore";
import { BadgeCheck, CircleDollarSign, Clapperboard, Eye, Users, WalletCards } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { Notice } from "@/components/notice";
import { RoleGuard } from "@/components/role-guard";
import { SectionHeading } from "@/components/section-heading";
import { db, functions } from "@/lib/firebase";
import type { UserProfile, Video, Withdrawal } from "@/lib/types";
import { freeServiceTiers } from "@/lib/free-services";

type Tab = "overview" | "videos" | "withdrawals" | "users";
interface CompletedView {
  userId: string;
  videoId: string;
}

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [videos, setVideos] = useState<Video[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [completedViews, setCompletedViews] = useState<CompletedView[]>([]);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    try {
      const [videoSnapshot, withdrawalSnapshot, userSnapshot, viewSnapshot] = await Promise.all([
        getDocs(collection(db, "videos")),
        getDocs(collection(db, "withdrawals")),
        getDocs(collection(db, "users")),
        getDocs(collection(db, "earnings")),
      ]);
      const loadedVideos = videoSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Video);
      setVideos(loadedVideos);
      await Promise.all(loadedVideos
        .filter((video) => video.status === "approved"
          && (video.targetAudience !== "all_customers" || video.visibleToCustomer !== true))
        .map((video) => updateDoc(doc(db, "videos", video.id), {
          targetAudience: "all_customers",
          visibleToCustomer: true,
        })));
      setVideos((current) => current.map((video) =>
        video.status === "approved"
          ? { ...video, targetAudience: "all_customers", visibleToCustomer: true }
          : video));
      setWithdrawals(withdrawalSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Withdrawal));
      setUsers(userSnapshot.docs.map((item) => item.data() as UserProfile));
      setCompletedViews(viewSnapshot.docs.map((item) => ({
        userId: String(item.data().userId ?? ""),
        videoId: String(item.data().videoId ?? ""),
      })));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load admin data.");
    }
  }

  useEffect(() => { void loadData(); }, []);

  async function reviewVideo(video: Video, status: "approved" | "rejected") {
    const showTestVideo = status === "approved" && canPromoteTestVideo(video);
    if (video.localTestUpload && !showTestVideo) {
      setError("Local test drafts can only be shown in the customer test feed.");
      return;
    }
    if (status === "approved" && !showTestVideo && video.paymentStatus !== "paid" && video.paymentStatus !== "test") {
      setError("Confirm payment before approving this campaign. Use the test-feed action to preview an unpaid upload.");
      return;
    }
    setBusy(video.id);
    setError("");
    try {
      const testPromotion = showTestVideo
        ? {
          localTestUpload: true,
          paymentStatus: "test" as const,
          totalViewsPaid: video.requestedViews ?? 0,
          pricePaid: 0,
          ecocashNumber: "TEST",
        }
        : {};
      await updateDoc(doc(db, "videos", video.id), {
        status,
        targetAudience: "all_customers",
        visibleToCustomer: status === "approved",
        ...testPromotion,
      });
      setVideos((current) => current.map((item) => item.id === video.id
        ? { ...item, status, targetAudience: "all_customers", visibleToCustomer: status === "approved", ...testPromotion }
        : item));
      setNotice(showTestVideo
        ? "Test video is visible to customers. The reward is simulated; no money is credited."
        : status === "approved" ? "Video approved and live for all customers." : "Video rejected.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update video status.");
    } finally { setBusy(""); }
  }

  async function processWithdrawal(withdrawal: Withdrawal, status: "approved" | "rejected") {
    setBusy(withdrawal.id);
    setError("");
    try {
      const update = httpsCallable<{ withdrawalId: string; status: "approved" | "rejected" }, { message: string }>(functions, "reviewWithdrawal");
      const result = await update({ withdrawalId: withdrawal.id, status });
      setNotice(result.data.message);
      setWithdrawals((current) => current.filter((item) => item.id !== withdrawal.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not review withdrawal.");
    } finally { setBusy(""); }
  }

  async function markAsPaid(withdrawal: Withdrawal) {
    setBusy(withdrawal.id);
    setError("");
    try {
      const markPaid = httpsCallable<{ withdrawalId: string }, { message: string }>(functions, "markWithdrawalPaid");
      const result = await markPaid({ withdrawalId: withdrawal.id });
      setNotice(result.data.message);
      setWithdrawals((current) => current.map((item) => item.id === withdrawal.id ? { ...item, status: "paid" } : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark withdrawal as paid.");
    } finally { setBusy(""); }
  }

  async function verifyStudent(student: UserProfile) {
    setBusy(student.uid);
    setError("");
    try {
      await updateDoc(doc(db, "users", student.uid), { verificationStatus: "active" });
      setUsers((current) => current.map((item) => item.uid === student.uid ? { ...item, verificationStatus: "active" } : item));
      setNotice(`Student account for ${student.name} verified.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify student.");
    } finally { setBusy(""); }
  }

  const tabs: { id: Tab; label: string; icon: typeof Clapperboard; count: number }[] = [
    { id: "overview", label: "Overview", icon: Eye, count: 0 },
    { id: "videos", label: "Videos", icon: Clapperboard, count: videos.length },
    { id: "withdrawals", label: "Cash outs", icon: WalletCards, count: withdrawals.length },
    { id: "users", label: "Users", icon: Users, count: users.length },
  ];
  const totalViews = videos.reduce((total, video) => total + Math.max(0, Number(video.viewsUsed) || 0), 0);
  const totalCompanies = users.filter((item) => item.role === "company").length;
  const viewsByCustomer = new Map<string, number>();
  for (const view of completedViews) {
    viewsByCustomer.set(view.userId, (viewsByCustomer.get(view.userId) ?? 0) + 1);
  }
  const customersById = new Map(users.map((item) => [item.uid, item]));
  const topVideos = [...videos].sort((a, b) => Number(b.viewsUsed ?? 0) - Number(a.viewsUsed ?? 0)).slice(0, 5);
  const topCustomers = [...viewsByCustomer.entries()]
    .map(([uid, views]) => ({ user: customersById.get(uid), uid, views }))
    .filter(({ user }) => user?.role === "customer" || user?.role === "nust_student" || user?.role === "form56")
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  return (
    <PageFrame wide>
      <RoleGuard role="admin">
        <SectionHeading title="Admin dashboard" description="Review campaigns, withdrawals and accounts." />
        <Link href="/dashboard/company" className="mb-4 flex min-h-11 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-nust">Open test upload</Link>
        {notice && <div className="mb-4"><Notice tone="success">{notice}</Notice></div>}
        {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
        <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Platform totals">
          {[
            ["Total Users", users.length.toLocaleString()],
            ["Total Companies", totalCompanies.toLocaleString()],
            ["Total Videos", videos.length.toLocaleString()],
            ["Total Views (All Time)", totalViews.toLocaleString()],
          ].map(([label, value]) => (
            <article key={label} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
              <p className="text-xs font-medium text-slate-400">{label}</p>
              <p className="mt-2 text-2xl font-black text-white">{value}</p>
            </article>
          ))}
        </section>
        <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {tabs.map(({ id, label, icon: Icon, count }) => <button key={id} onClick={() => setTab(id)} className={`flex min-h-12 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold ${tab === id ? "bg-nust text-white" : "bg-white text-slate-600 shadow-card"}`}><Icon size={15} />{label}<span className="rounded-full bg-white/20 px-1.5 py-0.5">{count}</span></button>)}
        </div>
        {tab === "overview" && (
          <div className="grid gap-4 xl:grid-cols-2">
            <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035]">
              <div className="border-b border-white/10 p-4">
                <h2 className="font-extrabold">Top Videos by Views</h2>
                <p className="mt-1 text-xs text-slate-400">Completed campaign views recorded by the platform.</p>
              </div>
              <div className="divide-y divide-slate-100">
                {topVideos.map((video, index) => (
                  <div key={video.id} className="flex items-center gap-3 p-4">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-fuchsia-400/10 text-xs font-bold text-fuchsia-200">{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-white">{video.title}</span>
                      <span className="block truncate text-xs text-slate-400">{video.companyName || "Company"}</span>
                    </span>
                    <span className="shrink-0 text-sm font-extrabold text-cyan-200">{Number(video.viewsUsed ?? 0).toLocaleString()} views</span>
                  </div>
                ))}
                {!topVideos.length && <p className="p-5 text-sm text-slate-400">No videos recorded yet.</p>}
              </div>
            </section>
            <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035]">
              <div className="border-b border-white/10 p-4">
                <h2 className="font-extrabold">Top Customers by Views</h2>
                <p className="mt-1 text-xs text-slate-400">Eligible viewers are listed against the free service milestones.</p>
              </div>
              <div className="divide-y divide-slate-100">
                {topCustomers.map(({ user, uid, views }) => {
                  const eligibleService = [...freeServiceTiers].reverse().find((tier) => views >= tier.views);
                  return (
                    <div key={uid} className="flex flex-wrap items-center gap-3 p-4">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cyan-300/10 text-sm font-bold text-cyan-100">
                        {(user?.name?.[0] ?? "V").toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-white">{user?.name ?? "Viewer"}</span>
                        <span className="block text-xs text-slate-400">{views.toLocaleString()} completed views</span>
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${eligibleService ? "bg-cyan-300/10 text-cyan-200" : "bg-white/[0.06] text-slate-400"}`}>
                        {eligibleService ? `Eligible: ${eligibleService.service}` : "Building views"}
                      </span>
                    </div>
                  );
                })}
                {!topCustomers.length && <p className="p-5 text-sm text-slate-400">No completed customer views recorded yet.</p>}
              </div>
            </section>
          </div>
        )}
        {tab === "videos" && (
          <div className="space-y-3">
            {videos.length ? videos.map((video) => (
              <article key={video.id} className="rounded-2xl bg-white p-4 shadow-card">
                <p className="text-xs font-bold uppercase text-nust">{video.companyName} · All Customers</p>
                <h2 className="mt-1 font-extrabold">{video.title}</h2>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-500">
                  <p><b>Audience:</b> All Customers</p>
                  <p><b>Status:</b> <span className="capitalize">{video.status}</span></p>
                </div>
                <p className="mt-2 break-all text-xs text-slate-500">
                  <b>Video file URL:</b> {video.videoUrl?.trim() ? video.videoUrl : "NO FILE - NEED RE-UPLOAD"}
                </p>
                {video.videoUrl === "test-video.mp4"
                  ? <div className="mt-3 grid aspect-video place-items-center rounded-xl bg-slate-900 text-center text-sm font-bold text-white">TEST VIDEO PLACEHOLDER<br />No video file uploaded</div>
                  : video.videoUrl?.trim()
                    ? <video src={video.videoUrl} controls playsInline controlsList="nodownload" className="mt-3 aspect-video w-full rounded-xl bg-black" />
                    : <div className="mt-3 grid aspect-video place-items-center rounded-xl border border-red-200 bg-red-50 text-center text-sm font-bold text-red-700">NO FILE - NEED RE-UPLOAD</div>}
                <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs"><b>Quiz:</b> {video.quizQuestion}<br /><b>Correct answer:</b> {video.correctAnswer}</div>
                <p className="mt-2 text-xs text-slate-500">{video.localTestUpload ? "LOCAL TEST · No payment · Customer reward is simulated" : `Reach: ${(video.requestedViews ?? video.totalViewsPaid).toLocaleString()} views · Amount: $${video.pricePaid} · Payment: ${video.paymentStatus === "test" || video.paymentStatus === "test - no payment" ? "Test - no payment" : video.paymentStatus ?? (video.status === "pending_payment" ? "pending" : "paid")}`}</p>
                <p className="mt-1 text-xs text-slate-500">EcoCash: {video.ecocashNumber || "—"} · {Math.round(video.durationSeconds ?? 0)} sec</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {canPromoteTestVideo(video)
                    ? <button disabled={busy === video.id || (video.status === "approved" && video.paymentStatus === "test")} onClick={() => void reviewVideo(video, "approved")} className="col-span-2 min-h-11 rounded-xl bg-amber-400 text-sm font-bold text-amber-950 disabled:opacity-50">{video.status === "approved" && video.paymentStatus === "test" ? "Already in customer test feed" : "Show to customers for test (no real reward)"}</button>
                    : <>
                      <button disabled={busy === video.id} onClick={() => void reviewVideo(video, "approved")} className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-money text-sm font-bold text-white disabled:opacity-50"><BadgeCheck size={16} />Approve</button>
                      <button disabled={busy === video.id} onClick={() => void reviewVideo(video, "rejected")} className="min-h-11 rounded-xl bg-red-50 text-sm font-bold text-red-700 disabled:opacity-50">Reject</button>
                    </>}
                </div>
              </article>
            )) : <EmptyState title="No videos waiting for review" />}
          </div>
        )}
        {tab === "withdrawals" && (
          <div className="space-y-3">
            {withdrawals.length ? withdrawals.sort((a, b) => b.createdAt - a.createdAt).map((withdrawal) => (
              <article key={withdrawal.id} className="rounded-2xl bg-white p-4 shadow-card">
                <div className="flex items-start justify-between"><div><p className="text-xs text-slate-500">EcoCash number</p><p className="font-bold">{withdrawal.phone}</p></div><p className="text-xl font-black text-money">${withdrawal.amount.toFixed(2)}</p></div>
                <p className="mt-2 text-xs text-slate-500">User: {withdrawal.userId}</p>
                <p className="mt-2 text-xs font-bold capitalize text-slate-500">Status: {withdrawal.status}</p>
                {withdrawal.status === "pending" && <div className="mt-3 grid grid-cols-2 gap-2">
                  <button disabled={busy === withdrawal.id} onClick={() => void processWithdrawal(withdrawal, "approved")} className="min-h-11 rounded-xl bg-money text-sm font-bold text-white disabled:opacity-50">Approve cash out</button>
                  <button disabled={busy === withdrawal.id} onClick={() => void processWithdrawal(withdrawal, "rejected")} className="min-h-11 rounded-xl bg-red-50 text-sm font-bold text-red-700 disabled:opacity-50">Reject & refund</button>
                </div>}
                {withdrawal.status === "approved" && <button disabled={busy === withdrawal.id} onClick={() => void markAsPaid(withdrawal)} className="mt-3 min-h-11 w-full rounded-xl bg-money text-sm font-bold text-white disabled:opacity-50">Mark EcoCash transfer paid</button>}
              </article>
            )) : <EmptyState title="No withdrawals yet" />}
          </div>
        )}
        {tab === "users" && (
          <div className="overflow-hidden rounded-2xl bg-white shadow-card">
            <div className="divide-y divide-slate-100">{users.map((item) => <div key={item.uid} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{item.name}</p><p className="truncate text-xs text-slate-500">{item.email || item.phone} · {displayRole(item.role)}</p><p className="mt-1 text-xs capitalize text-slate-400">Verification: {item.verificationStatus ?? "active"}</p></div><span className="flex shrink-0 items-center gap-1 text-sm font-extrabold text-money"><CircleDollarSign size={15} />${Number(item.balance).toFixed(2)}</span>{item.role === "nust_student" && item.verificationStatus === "pending" && <button disabled={busy === item.uid} onClick={() => void verifyStudent(item)} className="min-h-9 w-full rounded-lg bg-nust text-xs font-bold text-white disabled:opacity-50">Verify student ID</button>}</div>)}</div>
            {!users.length && <EmptyState title="No accounts yet" />}
          </div>
        )}
      </RoleGuard>
    </PageFrame>
  );
}

function displayRole(role: UserProfile["role"]) {
  if (role === "nust_student") return "Student";
  return role.replaceAll("_", " ");
}

function EmptyState({ title }: { title: string }) {
  return <div className="rounded-2xl bg-white p-7 text-center text-sm text-slate-500 shadow-card">{title}</div>;
}

function canPromoteTestVideo(video: Video) {
  const isUploadedFile = /^\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]mp4$/i.test(video.videoUrl);
  const isUnpaidDraft = video.localTestUpload === true
    || (video.paymentStatus !== "paid" && Number(video.totalViewsPaid ?? 0) === 0);
  return isUploadedFile && isUnpaidDraft;
}
