import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  Eye,
  Gift,
  Play,
  Sparkles,
  UserRound,
} from "lucide-react";
import { PageFrame } from "@/components/page-frame";

const steps = [
  { icon: Play, title: "Post", detail: "Companies share a video and a message with the community." },
  { icon: Eye, title: "Get Views", detail: "Viewers watch, take part, and build their profile." },
  { icon: Gift, title: "Get Free Services", detail: "Reach view milestones to request a service for your profile." },
];

export default function HomePage() {
  return (
    <PageFrame wide>
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-white/10 bg-[#11111a] px-6 py-10 shadow-2xl sm:px-10 sm:py-14 lg:px-14 lg:py-16">
        <div className="glow-orb absolute -right-24 -top-32 -z-10 h-96 w-96 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="glow-orb absolute -bottom-36 left-1/3 -z-10 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_.95fr]">
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-fuchsia-300/20 bg-fuchsia-300/10 px-3 py-1.5 text-xs font-semibold text-fuchsia-100">
              <Sparkles size={14} className="text-pink-300" />
              A new way to grow your reach
            </span>
            <h1 className="mt-6 max-w-2xl text-4xl font-black leading-[1.04] tracking-tight sm:text-6xl">
              Post. Get Views.
              <br />
              <span className="gradient-text">Get Free Services.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-400 sm:text-lg">
              JB_Advert_link brings video creators, viewers, and companies together.
              Share what you do, discover videos, and grow with every view.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/login?role=customer"
                className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-nust px-5 text-sm font-bold text-white"
              >
                Explore videos
                <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/login?role=company"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 text-sm font-semibold text-white hover:bg-white/10"
              >
                <BriefcaseBusiness size={16} />
                Post a campaign
              </Link>
            </div>
            <p className="mt-6 text-xs text-slate-400">Video-first discovery · Free service milestones</p>
          </div>

          <div className="relative mx-auto w-full max-w-[390px]">
            <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#15141f] p-3 shadow-2xl shadow-fuchsia-950/30">
              <div className="relative flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-fuchsia-700 via-violet-700 to-indigo-950 p-5">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_28%,rgba(255,255,255,.26),transparent_18%),radial-gradient(circle_at_25%_72%,rgba(34,211,238,.36),transparent_28%)]" />
                <div className="absolute -right-12 top-24 h-52 w-52 rounded-full border border-white/20" />
                <div className="absolute -right-4 top-32 h-36 w-36 rounded-full border border-white/15" />
                <div className="relative flex items-center justify-between">
                  <span className="rounded-full border border-white/20 bg-black/20 px-3 py-1 text-[11px] font-semibold text-white/90 backdrop-blur">THE JB COMMUNITY</span>
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15 text-white backdrop-blur"><Play size={16} fill="currentColor" /></span>
                </div>
                <div className="relative">
                  <span className="mb-3 inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur">Post · Get Views · Grow</span>
                  <p className="max-w-[15rem] text-3xl font-black leading-tight text-white sm:text-4xl">Make your next post count.</p>
                  <div className="mt-5 flex items-center justify-between rounded-2xl border border-white/15 bg-black/20 p-3 backdrop-blur-lg">
                    <span className="flex items-center gap-2 text-sm font-semibold text-white"><span className="grid h-8 w-8 place-items-center rounded-full bg-white/15"><UserRound size={15} /></span> Built for your next milestone</span>
                    <span className="rounded-full bg-cyan-300 px-3 py-1.5 text-xs font-black text-slate-950">FREE</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between px-2 pb-1 pt-3 text-xs text-slate-400">
                <span>Post. Get Views. Get Free Services.</span>
                <span className="flex items-center gap-1 text-fuchsia-200"><Sparkles size={13} /> JB_Advert_link</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-14">
        <div className="mb-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-fuchsia-300">How it works</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">One community. Three simple steps.</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {steps.map(({ icon: Icon, title, detail }, index) => (
            <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-fuchsia-500/20 to-cyan-300/10 text-fuchsia-200"><Icon size={20} /></span>
                <span className="text-sm font-bold text-slate-600">0{index + 1}</span>
              </div>
              <h3 className="mt-5 font-bold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">{detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-14 grid gap-4 md:grid-cols-2">
        <Link href="/login?role=customer" className="group flex min-h-36 items-center justify-between gap-4 rounded-2xl border border-fuchsia-300/15 bg-gradient-to-br from-fuchsia-500/10 to-violet-500/[0.04] p-5 hover:border-fuchsia-300/35 sm:p-6">
          <span>
            <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-pink-200"><UserRound size={15} /> For viewers</span>
            <span className="mt-2 block text-xl font-extrabold text-white">Ready to grow?</span>
            <span className="mt-1 block text-sm text-slate-400">Discover videos and build your profile.</span>
          </span>
          <ArrowRight className="shrink-0 text-pink-200 transition-transform group-hover:translate-x-1" />
        </Link>
        <Link href="/login?role=company" className="group flex min-h-36 items-center justify-between gap-4 rounded-2xl border border-cyan-200/15 bg-gradient-to-br from-cyan-400/10 to-indigo-500/[0.04] p-5 hover:border-cyan-200/35 sm:p-6">
          <span>
            <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-200"><BriefcaseBusiness size={15} /> For companies</span>
            <span className="mt-2 block text-xl font-extrabold text-white">Meet your audience.</span>
            <span className="mt-1 block text-sm text-slate-400">Post a video campaign and grow your reach.</span>
          </span>
          <ArrowRight className="shrink-0 text-cyan-200 transition-transform group-hover:translate-x-1" />
        </Link>
      </section>
    </PageFrame>
  );
}
