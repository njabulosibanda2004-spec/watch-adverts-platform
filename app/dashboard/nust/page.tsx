"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, getDocs, onSnapshot, query, where } from "firebase/firestore";
import { CalendarDays, CirclePlay, ShoppingBag } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { RoleGuard } from "@/components/role-guard";
import { SectionHeading } from "@/components/section-heading";
import { InfiniteVideoFeed } from "@/components/infinite-video-feed";
import { FreeServiceProgress } from "@/components/free-service-progress";
import { Notice } from "@/components/notice";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { toMillis } from "@/lib/format";
import type { Video } from "@/lib/types";

type Tab = "watch" | "events" | "shops";
const tabs: { id: Tab; label: string; icon: typeof CirclePlay }[] = [
  { id: "watch", label: "Watch", icon: CirclePlay },
  { id: "events", label: "Events", icon: CalendarDays },
  { id: "shops", label: "Shops", icon: ShoppingBag },
];

export default function NustDashboardPage() {
  const { profile, user } = useAuth();
  const [tab, setTab] = useState<Tab>("watch");
  const [videos, setVideos] = useState<Video[]>([]);
  const [earnedIds, setEarnedIds] = useState<Set<string>>(new Set());
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("tab");
    if (param === "wallet") setTab("watch");
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const videoQuery = profile?.role === "customer"
      ? query(collection(db, "videos"), where("status", "==", "approved"))
      : query(collection(db, "videos"), where("targetAudience", "==", "nust_student"), where("status", "==", "approved"));
    const unsubscribeVideos = onSnapshot(videoQuery, (videoSnapshot) => {
      if (!active) return;
      const videoList = videoSnapshot.docs.map((item) => ({ id: item.id, ...item.data(), createdAt: toMillis(item.data().createdAt) }) as Video)
        .filter((video) => {
          const isTestVideo = video.paymentStatus === "test" || video.paymentStatus === "test - no payment";
          const testCanBePreviewed = isTestVideo
            && process.env.NODE_ENV !== "production"
            && video.videoUrl?.startsWith("/uploads/");
          return video.status === "approved"
            && video.visibleToCustomer !== false
            && (video.targetAudience === "all_customers" || !video.targetAudience)
            && (testCanBePreviewed || video.viewsUsed < video.totalViewsPaid)
            && (!isTestVideo || testCanBePreviewed)
            && Boolean(video.videoUrl?.trim());
        })
        .sort((a, b) => b.createdAt - a.createdAt);
      setVideos(videoList);
      setLoadError("");
    }, () => {
      if (active) setLoadError("We couldn’t load videos right now. Please try again.");
    });
    getDocs(query(collection(db, "earnings"), where("userId", "==", user.uid)))
      .then((earningSnapshot) => {
        if (active) setEarnedIds(new Set(earningSnapshot.docs.map((item) => String(item.data().videoId))));
      })
      .catch(() => {
        if (active) setLoadError("We couldn’t load videos right now. Please try again.");
      });
    return () => {
      active = false;
      unsubscribeVideos();
    };
  }, [user, profile?.role, reload]);

  const visibleTabs = profile?.role === "customer"
    ? tabs.filter(({ id }) => id === "watch")
    : tabs;

  return (
    <PageFrame wide>
      <RoleGuard role={["customer", "nust_student"]}>
        <SectionHeading title={`Hello, ${profile?.name?.split(" ")[0] ?? "there"} 👋`} description={profile?.role === "customer" ? "Discover videos, build views, and unlock free services." : "Explore videos, campus events, and student shops."} />
        <FreeServiceProgress views={earnedIds.size} totalVideos={videos.length} />
        <div className="sticky top-16 z-20 -mx-4 mb-5 overflow-x-auto bg-mist px-4 py-1">
          <div className="flex min-w-max gap-2">
            {visibleTabs.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setTab(id)} className={`flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold ${tab === id ? "bg-nust text-white" : "bg-white text-slate-600"}`}><Icon size={15} />{label}</button>
            ))}
          </div>
        </div>

        {tab === "watch" && (
          <section className="video-feed space-y-4">
            <div className="mb-1 flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-fuchsia-300">Your feed</p><h2 className="mt-1 text-xl font-extrabold">Discover videos</h2><p className="mt-1 text-sm text-slate-500">Watch all the way through and answer correctly to build your views.</p></div><span className="mb-1 rounded-full border border-cyan-200/15 bg-cyan-200/[0.06] px-3 py-1 text-[11px] font-semibold text-cyan-200">For you</span></div>
            {loadError && <Notice tone="error">{loadError}</Notice>}
            {videos.length ? <InfiniteVideoFeed videos={videos} earnedIds={earnedIds} onEarned={async () => { setReload((value) => value + 1); }} /> : <div className="rounded-2xl bg-white p-6 text-center shadow-card"><span className="text-3xl">🎬</span><p className="mt-3 font-bold">No new videos just yet</p><p className="mt-1 text-sm text-slate-500">Check back soon for new customer offers.</p></div>}
          </section>
        )}
        {tab === "events" && <div className="rounded-2xl bg-white p-5 shadow-card"><h2 className="text-xl font-extrabold">Campus events</h2><p className="mt-2 text-sm text-slate-500">Find upcoming events on campus.</p><Link className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-nust px-4 text-sm font-bold text-white" href="/events">Browse events</Link></div>}
        {tab === "shops" && <div className="rounded-2xl bg-white p-5 shadow-card"><h2 className="text-xl font-extrabold">Student shops</h2><p className="mt-2 text-sm text-slate-500">Buy and sell with other students.</p><Link className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-nust px-4 text-sm font-bold text-white" href="/shops">Open the marketplace</Link></div>}
      </RoleGuard>
    </PageFrame>
  );
}
