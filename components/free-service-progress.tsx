import { ArrowRight, BadgeCheck, Eye, Heart, Users } from "lucide-react";
import { freeServiceTiers } from "@/lib/free-services";

const adminContact = "njabulosibanda2004@gmail.com";

export function FreeServiceProgress({
  views,
  totalVideos,
}: {
  views: number;
  totalVideos: number;
}) {
  const nextTier = freeServiceTiers.find((tier) => views < tier.views);
  const latestEligibleTier = [...freeServiceTiers].reverse().find((tier) => views >= tier.views);
  const progressStart = latestEligibleTier?.views ?? 0;
  const progressEnd = nextTier?.views ?? progressStart;
  const progress = nextTier
    ? Math.max(0, Math.min(100, ((views - progressStart) / (progressEnd - progressStart)) * 100))
    : 100;

  const metrics = [
    { label: "Total Views", value: views.toLocaleString(), icon: Eye, accent: "text-cyan-200" },
    { label: "Total Videos", value: totalVideos.toLocaleString(), icon: BadgeCheck, accent: "text-fuchsia-200" },
    { label: "Total Likes", value: "Not tracked", icon: Heart, accent: "text-pink-200" },
    { label: "Followers", value: "Not tracked", icon: Users, accent: "text-violet-200" },
  ];

  return (
    <section className="mb-6 space-y-4" aria-label="Views and free services">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon, accent }) => (
          <article key={label} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">{label}</span>
              <Icon size={16} className={accent} aria-hidden="true" />
            </div>
            <p className="mt-3 text-xl font-black text-white">{value}</p>
          </article>
        ))}
      </div>

      <article className="overflow-hidden rounded-3xl border border-fuchsia-300/15 bg-gradient-to-br from-fuchsia-500/[0.12] via-violet-500/[0.06] to-cyan-400/[0.08] p-5 shadow-card sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-fuchsia-200">Views unlock services</p>
        <h2 className="mt-2 text-xl font-extrabold text-white sm:text-2xl">Get Views = Get FREE Service</h2>
        <p className="mt-2 text-sm text-slate-300">
          {nextTier
            ? `You have ${views.toLocaleString()} views - ${Math.max(0, nextTier.views - views).toLocaleString()} more views to unlock FREE Service`
            : `You have ${views.toLocaleString()} views - all listed service thresholds are reached.`}
        </p>
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-label="Progress to next free service"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-pink-400 via-fuchsia-400 to-cyan-300 transition-[width] duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {freeServiceTiers.map((tier) => {
            const eligible = views >= tier.views;
            const subject = encodeURIComponent(`Free service request: ${tier.service}`);
            const body = encodeURIComponent(`I have reached ${views.toLocaleString()} completed views and would like to request: ${tier.service}.`);
            return (
              <div key={tier.views} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-black/20 p-3">
                <div>
                  <p className="text-sm font-bold text-white">{tier.views.toLocaleString()} views</p>
                  <p className="mt-0.5 text-xs text-slate-300">{tier.service}</p>
                </div>
                {eligible ? (
                  <a
                    href={`mailto:${adminContact}?subject=${subject}&body=${body}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-fuchsia-500 to-violet-500 px-3 text-xs font-bold text-white"
                  >
                    Unlock Free Service <ArrowRight size={13} />
                  </a>
                ) : (
                  <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] font-semibold text-slate-400">Locked</span>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-[11px] leading-5 text-slate-400">
          Completed video views count after the viewing check and question. Likes and followers are not tracked yet. Service requests are reviewed by the JB_Advert_link team.
        </p>
      </article>
    </section>
  );
}
