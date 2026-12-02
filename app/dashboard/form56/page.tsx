"use client";

import Link from "next/link";
import { BookOpenCheck, CirclePlay, GraduationCap } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { RoleGuard } from "@/components/role-guard";
import { SectionHeading } from "@/components/section-heading";
import { FreeServiceProgress } from "@/components/free-service-progress";
import { useAuth } from "@/lib/auth-context";
import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { InfiniteVideoFeed } from "@/components/infinite-video-feed";
import { Notice } from "@/components/notice";
import { toMillis } from "@/lib/format";
import type { Video } from "@/lib/types";

export default function Form56DashboardPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<"watch" | "courses">("watch");
  const { user } = useAuth();
  const [videos, setVideos] = useState<Video[]>([]);
  const [earnedIds, setEarnedIds] = useState<Set<string>>(new Set());
  const [loadError, setLoadError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      getDocs(query(collection(db, "videos"), where("targetAudience", "==", "form56"), where("status", "==", "approved"))),
      getDocs(query(collection(db, "earnings"), where("userId", "==", user.uid))),
    ]).then(([videoSnapshot, earningSnapshot]) => {
      if (!active) return;
      const videoList = videoSnapshot.docs.map((item) => ({ id: item.id, ...item.data(), createdAt: toMillis(item.data().createdAt) }) as Video)
        .filter((video) => video.viewsUsed < video.totalViewsPaid)
        .sort((a, b) => b.createdAt - a.createdAt);
      setVideos(videoList);
      setEarnedIds(new Set(earningSnapshot.docs.map((item) => String(item.data().videoId))));
      setLoadError("");
    }).catch(() => {
      if (active) setLoadError("We couldn’t load videos right now. Please try again.");
    });
    return () => { active = false; };
  }, [user, refresh]);
  return (
    <PageFrame wide>
      <RoleGuard role="form56">
        <SectionHeading title={`Hello, ${profile?.name?.split(" ")[0] ?? "there"} 👋`} description="Explore your next steps and build your profile." />
        <FreeServiceProgress views={earnedIds.size} totalVideos={videos.length} />
        <div className="mb-5 grid grid-cols-2 gap-2">
          {([
            ["watch", "Discover videos", CirclePlay],
            ["courses", "Course guide", GraduationCap],
          ] as const).map(([id, label, Icon]) => (
            <button key={id} onClick={() => setTab(id)} className={`flex min-h-12 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold ${tab === id ? "bg-nust text-white" : "bg-white text-slate-600 shadow-card"}`}><Icon size={15} />{label}</button>
          ))}
        </div>
        {tab === "watch" && (
          <section className="video-feed space-y-4">
            <div className="mb-1 flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-fuchsia-300">Your feed</p><h2 className="mt-1 text-xl font-extrabold">Discover videos</h2><p className="mt-1 text-sm text-slate-500">Watch approved community videos selected for your audience.</p></div><span className="mb-1 rounded-full border border-cyan-200/15 bg-cyan-200/[0.06] px-3 py-1 text-[11px] font-semibold text-cyan-200">For you</span></div>
            {loadError && <Notice tone="error">{loadError}</Notice>}
            {videos.length ? <InfiniteVideoFeed videos={videos} earnedIds={earnedIds} onEarned={async () => { setRefresh((value) => value + 1); }} /> : <div className="rounded-2xl bg-white p-6 text-center shadow-card"><span className="text-3xl">🎓</span><p className="mt-3 font-bold">No new videos just yet</p><p className="mt-1 text-sm text-slate-500">Check back soon for new community updates and opportunities.</p></div>}
          </section>
        )}
        {tab === "courses" && (
          <div className="rounded-2xl bg-white p-5 shadow-card">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-nust"><BookOpenCheck size={24} /></span>
            <h2 className="mt-4 text-xl font-extrabold">Find your next course</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Explore course options and entry requirements in the official university guide.</p>
            <a href="https://www.nust.ac.zw/" target="_blank" rel="noreferrer" className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-nust font-bold text-white">Open course guide <GraduationCap size={18} /></a>
            <p className="mt-2 text-center text-xs text-slate-400">Opens the official university website.</p>
            <Link href="/login" className="mt-4 block text-center text-xs font-bold text-slate-500">Account settings</Link>
          </div>
        )}
      </RoleGuard>
    </PageFrame>
  );
}
