"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, Sparkles } from "lucide-react";
import { VideoCard } from "@/components/video-card";
import type { Video } from "@/lib/types";

const batchSize = 4;

export function InfiniteVideoFeed({
  videos,
  earnedIds,
  onEarned,
}: {
  videos: Video[];
  earnedIds: Set<string>;
  onEarned: () => Promise<void>;
}) {
  const [visibleCount, setVisibleCount] = useState(batchSize);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const hasMore = visibleCount < videos.length;

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || !hasMore || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleCount((count) => Math.min(count + batchSize, videos.length));
        }
      },
      { rootMargin: "320px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, videos.length]);

  return (
    <div className="video-feed space-y-4">
      {videos.slice(0, visibleCount).map((video) => (
        <VideoCard
          key={video.id}
          video={video}
          alreadyEarned={earnedIds.has(video.id)}
          onEarned={onEarned}
        />
      ))}
      {hasMore && (
        <div ref={loadMoreRef} className="flex flex-col items-center gap-2 py-4 text-center">
          <span className="grid h-9 w-9 place-items-center rounded-full border border-fuchsia-300/15 bg-fuchsia-300/[0.06] text-fuchsia-200">
            <Sparkles size={16} />
          </span>
          <p className="text-xs text-slate-400">More videos waiting in your feed</p>
          <button
            type="button"
            onClick={() => setVisibleCount((count) => Math.min(count + batchSize, videos.length))}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            Load more <ArrowDown size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
