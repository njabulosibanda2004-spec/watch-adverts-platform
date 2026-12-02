"use client";

import { useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { BadgeCheck, CirclePlay, RotateCcw } from "lucide-react";
import { functions } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import type { Video } from "@/lib/types";
import { Notice } from "@/components/notice";

export function VideoCard({
  video,
  alreadyEarned,
  onEarned,
}: {
  video: Video;
  alreadyEarned: boolean;
  onEarned: () => Promise<void>;
}) {
  const { profile } = useAuth();
  const isTestVideo = video.paymentStatus === "test" || video.paymentStatus === "test - no payment";
  const isPlaceholderVideo = video.videoUrl === "test-video.mp4";
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastTime = useRef(0);
  const watchStarted = useRef(false);
  const progressRequest = useRef<Promise<boolean> | null>(null);
  const lastReportedTime = useRef(0);
  const [ended, setEnded] = useState(false);
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [earned, setEarned] = useState(alreadyEarned);
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  async function beginWatch(restart = false) {
    const player = videoRef.current;
    if (!player || !Number.isFinite(player.duration) || player.duration < 5) {
      setMessage("This video cannot be played right now. Please try again later.");
      return false;
    }
    if (isTestVideo) {
      watchStarted.current = true;
      return true;
    }
    try {
      const start = httpsCallable<
        { videoId: string; durationSeconds: number; restart?: boolean },
        { sessionId: string }
      >(functions, "startVideoWatch");
      await start({ videoId: video.id, durationSeconds: player.duration, restart });
      watchStarted.current = true;
      lastReportedTime.current = 0;
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start this video.");
      return false;
    }
  }

  async function reportProgress(currentTime: number, ended = false): Promise<boolean> {
    if (isTestVideo) return false;
    if (!watchStarted.current) return false;
    if (progressRequest.current) {
      await progressRequest.current;
      return ended ? reportProgress(currentTime, true) : false;
    }
    const request = (async () => {
      try {
      const record = httpsCallable<
        { videoId: string; currentTime: number; ended: boolean },
        { completed: boolean; reset?: boolean }
      >(functions, "recordVideoProgress");
      const result = await record({ videoId: video.id, currentTime, ended });
      lastReportedTime.current = result.data.reset ? 0 : currentTime;
      if (result.data.reset) {
        setMessage("No skipping! Watch the full video from the beginning.");
        if (videoRef.current) videoRef.current.currentTime = 0;
        lastTime.current = 0;
      }
      return result.data.completed;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not verify video progress.");
      return false;
      }
    })();
    progressRequest.current = request;
    try { return await request; }
    finally { progressRequest.current = null; }
  }

  function preventSkipping() {
    const player = videoRef.current;
    if (!player) return;
    if (player.currentTime > lastTime.current + 0.75) {
      player.currentTime = 0;
      lastTime.current = 0;
      lastReportedTime.current = 0;
      setEnded(false);
      setMessage("No skipping! Watch the full video.");
      void reportProgress(0);
      return;
    }
    lastTime.current = player.currentTime;
  }

  async function submitAnswer(event: React.FormEvent) {
    event.preventDefault();
    if (answer !== video.correctAnswer) {
      setMessage("Not quite. Watch the video again and try once more.");
      setEnded(false);
      setAnswer("");
      setAttempt((value) => value + 1);
      watchStarted.current = false;
      lastTime.current = 0;
      if (videoRef.current) videoRef.current.currentTime = 0;
      await beginWatch(true);
      return;
    }
    if (isTestVideo) {
      setEarned(true);
      setMessage("Test view complete. This preview does not count toward service progress.");
      return;
    }
    setSubmitting(true);
    setMessage("");
    try {
      const earn = httpsCallable<{ videoId: string }, { message: string }>(functions, "earnFromVideo");
      await earn({ videoId: video.id });
      setEarned(true);
      setMessage("View confirmed and added to your progress.");
      await onEarned();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Your view could not be verified. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <article className="video-card overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="relative bg-black">
        {isTestVideo && isPlaceholderVideo
          ? <div className="grid aspect-video place-items-center bg-slate-900 p-4 text-center text-sm font-bold text-white">TEST VIDEO PLACEHOLDER<br />No video file uploaded</div>
          : <video
            key={attempt}
            ref={videoRef}
            src={video.videoUrl}
            controls
            playsInline
            controlsList="nodownload noplaybackrate"
            disablePictureInPicture
            onContextMenu={(event) => event.preventDefault()}
            onPlay={() => { if (!watchStarted.current) void beginWatch(); }}
            onSeeking={preventSkipping}
            onRateChange={(event) => {
              if (event.currentTarget.playbackRate !== 1) event.currentTarget.playbackRate = 1;
            }}
            onTimeUpdate={() => {
              if (videoRef.current) {
                const currentTime = videoRef.current.currentTime;
                lastTime.current = currentTime;
                if (currentTime - lastReportedTime.current >= 4) void reportProgress(currentTime);
              }
            }}
            onEnded={async () => {
              const player = videoRef.current;
              if (!player) return;
              if (isTestVideo) {
                setMessage("");
                setEnded(true);
                return;
              }
              const complete = await reportProgress(player.currentTime, true);
              if (complete) {
                lastTime.current = 0;
                setMessage("");
                setEnded(true);
              } else {
                setEnded(false);
                if (!message) setMessage("Keep watching the video from the beginning to unlock the quiz.");
              }
            }}
            className="aspect-video w-full"
          />}
        {isTestVideo
          ? <span className="absolute left-3 top-3 rounded-full border border-amber-200/20 bg-amber-950/75 px-2.5 py-1 text-xs font-bold text-amber-200 backdrop-blur">TEST PREVIEW</span>
          : !earned && <span className="absolute left-3 top-3 rounded-full border border-cyan-100/20 bg-slate-950/75 px-3 py-1.5 text-xs font-extrabold text-cyan-200 shadow-lg backdrop-blur">View tracking active</span>}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-nust">{video.companyName} <span className="font-medium tracking-normal text-slate-500">· Sponsored</span></p>
            <h2 className="mt-1 text-lg font-extrabold leading-snug">{video.title}</h2>
          </div>
          {earned && <BadgeCheck className="shrink-0 text-money" size={22} />}
        </div>
        {earned ? (
          <div className="mt-3"><Notice tone="success">{isTestVideo ? "Test preview complete. No progress was counted." : "Your completed view has been added to your progress."}</Notice></div>
        ) : ended && profile ? (
          <form onSubmit={submitAnswer} className="mt-4 rounded-xl bg-blue-50 p-4">
            <p className="text-sm font-bold text-nust">Quick question</p>
            <p className="mt-1 text-sm font-semibold">{video.quizQuestion}</p>
            <div className="mt-3 space-y-2">
              {([
                ["A", video.optionA],
                ["B", video.optionB],
                ["C", video.optionC],
              ] as const).map(([key, text]) => (
                <label key={key} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border bg-white px-3 text-sm ${answer === key ? "border-nust" : "border-slate-200"}`}>
                  <input type="radio" name={`answer-${video.id}`} value={key} checked={answer === key} onChange={() => setAnswer(key)} required />
                  <span><b className="mr-1">{key}.</b>{text}</span>
                </label>
              ))}
            </div>
            <button disabled={!answer || submitting} className="mt-3 min-h-11 w-full rounded-xl bg-nust font-bold text-white disabled:opacity-50">
              {submitting ? "Checking answer…" : "Submit answer"}
            </button>
          </form>
        ) : isTestVideo ? (
          <div className="mt-3"><Notice tone="info">Test preview: watch to the end and answer correctly. Test previews do not count toward service progress.</Notice></div>
        ) : !earned ? (
          <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><CirclePlay size={15} /> Watch the video to the end to unlock the quiz.</p>
        ) : null}
        {message && <div className="mt-3"><Notice tone={message.includes("confirmed") || message.includes("complete") || message.includes("added to your progress") ? "success" : "error"}>{message}</Notice></div>}
        {!earned && message.startsWith("Not quite") && (
          <p className="mt-2 flex items-center gap-1 text-xs text-slate-500"><RotateCcw size={13} /> The video has been reset.</p>
        )}
      </div>
    </article>
  );
}
