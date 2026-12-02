"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDocs, query, setDoc, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { CircleDollarSign, CirclePlay, Clapperboard, Copy, ExternalLink, UploadCloud } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { Notice } from "@/components/notice";
import { RoleGuard } from "@/components/role-guard";
import { SectionHeading } from "@/components/section-heading";
import { db, functions } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { packagePrices } from "@/lib/demo-data";
import type { PackageViews, Video } from "@/lib/types";

type Tab = "upload" | "videos" | "payments";
const packages: PackageViews[] = [100, 500, 1000, 1500];

export default function CompanyDashboardPage() {
  const { user, profile } = useAuth();
  const [tab, setTab] = useState<Tab>("upload");
  const [companyName, setCompanyName] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [question, setQuestion] = useState("");
  const [optionA, setOptionA] = useState("");
  const [optionB, setOptionB] = useState("");
  const [optionC, setOptionC] = useState("");
  const [correctAnswer, setCorrectAnswer] = useState<"A" | "B" | "C">("A");
  const [views, setViews] = useState<PackageViews>(100);
  const [testMode, setTestMode] = useState(false);
  const [skipPaymentForTesting, setSkipPaymentForTesting] = useState(false);
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [videos, setVideos] = useState<Video[]>([]);
  const [siteOrigin, setSiteOrigin] = useState("");
  const [progress, setProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState<"preparing" | "uploading" | "saving" | "">("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const isAdminUploader = profile?.role === "admin";
  const testUploadsEnabled = isAdminUploader && process.env.NODE_ENV !== "production";
  const isTestUpload = testUploadsEnabled && testMode;
  const canSkipPaymentForTesting = profile?.role === "company" && process.env.NODE_ENV !== "production";
  const isLocalTestUpload = canSkipPaymentForTesting && skipPaymentForTesting;
  const isNoPaymentTest = isTestUpload || isLocalTestUpload;

  useEffect(() => {
    setTestMode(isAdminUploader);
  }, [isAdminUploader]);

  useEffect(() => {
    setSkipPaymentForTesting(canSkipPaymentForTesting);
  }, [canSkipPaymentForTesting]);

  useEffect(() => {
    if (!user) return;
    getDocs(query(collection(db, "videos"), where("companyId", "==", user.uid)))
      .then((snapshot) => {
        setVideos(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Video).sort((a, b) => b.createdAt - a.createdAt));
      })
      .catch(() => setError("Could not load your videos."));
  }, [user, message]);

  useEffect(() => {
    setSiteOrigin(window.location.origin);
  }, []);

  async function uploadCampaign(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !profile) {
      setError("Sign in before uploading a campaign.");
      return;
    }
    if (profile.role === "admin" && !isTestUpload) {
      setError("Turn on Test Mode to upload a free test campaign.");
      return;
    }
    if (!isTestUpload && !file) {
      setError("Choose a video file before continuing.");
      return;
    }
    if (file && (!file.name.toLowerCase().endsWith(".mp4") || file.size >= 50 * 1024 * 1024)) {
      setError("Choose an MP4 video smaller than 50 MB.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    setProgress(0);
    setUploadStage(file ? "preparing" : "saving");
    let videoId = "";
    let campaignSaved = false;
    try {
      const videoRef = doc(collection(db, "videos"));
      videoId = videoRef.id;
      let durationSeconds = 0;
      let downloadUrl = "test-video.mp4";
      if (file) {
        durationSeconds = await getVideoDuration(file);
        setUploadStage("uploading");
        downloadUrl = await uploadVideo(file, await user.getIdToken(), setProgress);
      } else if (!isTestUpload) {
        throw new Error("Choose a video file before continuing.");
      }
      setUploadStage("saving");
      if (isTestUpload) {
        await user.reload();
        await user.getIdToken(true);
      }
      await setDoc(videoRef, {
        companyId: user.uid,
        companyName: companyName.trim(),
        title: title.trim(),
        videoUrl: downloadUrl,
        durationSeconds,
        targetAudience: "all_customers",
        visibleToCustomer: true,
        quizQuestion: question.trim(),
        optionA: optionA.trim(),
        optionB: optionB.trim(),
        optionC: optionC.trim(),
        correctAnswer,
        totalViewsPaid: isTestUpload ? views : 0,
        viewsUsed: 0,
        status: isTestUpload ? "pending" : "pending_payment",
        paymentStatus: isTestUpload ? "test" : "pending",
        pricePaid: isTestUpload ? packagePrices[views] : 0,
        requestedViews: views,
        createdAt: Date.now(),
        ecocashNumber: isNoPaymentTest ? "TEST" : phone.trim(),
        localTestUpload: isLocalTestUpload,
      });
      campaignSaved = true;
      if (isNoPaymentTest) {
        setMessage(isLocalTestUpload
          ? "Test upload saved as a private draft. No payment was started; it is not live and cannot earn rewards."
          : file
            ? "Test video uploaded and saved. It is waiting for admin review. No payment or cash rewards are involved."
            : "Test campaign created with a placeholder. It is waiting for admin review and will not award cash rewards.");
        setTab("videos");
        return;
      }
      const startPayment = httpsCallable<{ videoId: string; views: number; phone: string }, { redirectUrl: string }>(functions, "startVideoPayment");
      const response = await startPayment({ videoId, views, phone: phone.trim() });
      setMessage(`Video uploaded. Complete your $${packagePrices[views]} Paynow payment to send it for admin approval.`);
      window.location.assign(response.data.redirectUrl);
    } catch (err) {
      if (campaignSaved && !isTestUpload) {
        setMessage("Your upload is saved as a draft. You can try payment again from My Videos.");
        setError(err instanceof Error && err.message !== "internal"
          ? err.message
          : "The video is uploaded, but Paynow returned a server error. Check the Paynow integration and retry from My Videos.");
      } else {
        setError(err instanceof Error ? err.message : "The campaign could not be uploaded.");
      }
    } finally {
      setSaving(false);
      setUploadStage("");
    }
  }

  async function checkPayment(videoId: string) {
    setSaving(true);
    setError("");
    try {
      const check = httpsCallable<{ videoId: string }, { status: string }>(functions, "checkVideoPayment");
      const result = await check({ videoId });
      setMessage(result.data.status === "paid" ? "Payment confirmed. Your video is waiting for admin approval." : "Payment has not been confirmed yet. Please check again shortly.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check payment.");
    } finally {
      setSaving(false);
    }
  }

  async function retryPayment(video: Video) {
    if (!video.requestedViews) {
      setError("This draft has no saved package. Please contact support.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const startPayment = httpsCallable<{ videoId: string; views: number; phone: string }, { redirectUrl: string }>(functions, "startVideoPayment");
      const response = await startPayment({
        videoId: video.id,
        views: video.requestedViews,
        phone: video.ecocashNumber ?? phone,
      });
      window.location.assign(response.data.redirectUrl);
    } catch (err) {
      setError(err instanceof Error && err.message !== "internal"
        ? err.message
        : "Paynow could not start the payment. Check the Paynow integration and retry.");
    } finally { setSaving(false); }
  }

  const availableVideos = videos.filter((video) => video.status !== "pending_payment");
  const totalViews = videos.reduce((total, video) => total + Math.max(0, Number(video.viewsUsed) || 0), 0);
  const totalBudget = videos.reduce((total, video) =>
    total + (!video.localTestUpload && video.paymentStatus !== "test" && video.paymentStatus !== "test - no payment"
      ? packagePrices[video.requestedViews ?? 100] ?? 0
      : 0), 0);
  const totalSpent = videos.reduce((total, video) =>
    total + (video.paymentStatus === "paid" ? Math.max(0, Number(video.pricePaid) || 0) : 0), 0);

  async function copyCampaignLink(video: Video) {
    const referralUrl = getReferralUrl(video, siteOrigin);
    try {
      await navigator.clipboard.writeText(referralUrl);
      setError("");
      setMessage("Campaign link copied. Paste it into your social post.");
    } catch (err) {
      console.error("Could not copy campaign link.", err);
      setError("Could not copy the campaign link. Open the video URL and copy it manually.");
    }
  }

  return (
    <PageFrame wide>
      <RoleGuard role={["company", "admin"]}>
        <SectionHeading title={isAdminUploader ? "Admin test uploads" : "Company dashboard"} description={`Welcome, ${profile?.name ?? "partner"}. Share your link on TikTok / Instagram / WhatsApp and earn from referrals.`} />
        {!isAdminUploader && (
          <section className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Campaign totals">
            {[
              ["Budget", `$${totalBudget.toFixed(2)}`],
              ["Spent", `$${totalSpent.toFixed(2)}`],
              ["Total Views", totalViews.toLocaleString()],
            ].map(([label, value]) => (
              <article key={label} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                <p className="text-xs font-medium text-slate-400">{label}</p>
                <p className="mt-2 text-2xl font-black text-white">{value}</p>
              </article>
            ))}
          </section>
        )}
        <div className="mb-5 grid grid-cols-3 gap-2">
          {([
            ["upload", "Upload video", UploadCloud],
            ["videos", "My videos", Clapperboard],
            ["payments", "My payments", CircleDollarSign],
          ] as const).map(([id, label, Icon]) => (
            <button key={id} onClick={() => setTab(id)} className={`flex min-h-12 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold ${tab === id ? "bg-nust text-white" : "bg-white text-slate-600 shadow-card"}`}><Icon size={15} />{label}</button>
          ))}
        </div>
        {message && <div className="mb-4"><Notice tone="success">{message}</Notice></div>}
        {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}

        {tab === "upload" && (
          isAdminUploader && !testUploadsEnabled ? (
            <Notice tone="info">Test uploads are available only in local development.</Notice>
          ) : (
          <form onSubmit={uploadCampaign} className="space-y-4 rounded-2xl bg-white p-4 shadow-card">
            <div><h2 className="text-lg font-extrabold">Create an advert</h2><p className="mt-1 text-xs leading-5 text-slate-500">A JB_Advert_link admin reviews every video before it goes live.</p></div>
            {isAdminUploader && (
              <>
                <button type="button" onClick={() => setTestMode((enabled) => !enabled)} className={`min-h-11 w-full rounded-xl px-3 text-sm font-bold ${testMode ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"}`}>
                  {testMode ? "Test Mode is ON · FREE · No Payment" : "Turn on Test Mode"}
                </button>
                {testMode && <Notice tone="info">Test Mode skips payment and rewards. Select an MP4 to test real uploads, or leave it empty to use a placeholder.</Notice>}
              </>
            )}
            {canSkipPaymentForTesting && (
              <label className="flex min-h-11 items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-900">
                <input type="checkbox" checked={skipPaymentForTesting} onChange={(event) => setSkipPaymentForTesting(event.target.checked)} />
                Save a local test draft without starting payment
              </label>
            )}
            {isLocalTestUpload && <Notice tone="info">This MP4 will be saved for preview only. It will stay private, cannot be approved, and will not issue rewards.</Notice>}
            <Field label="Company name" value={companyName} onChange={setCompanyName} placeholder="Your organisation" required maxLength={70} />
            <Field label="Video title" value={title} onChange={setTitle} placeholder="What should viewers know?" required maxLength={100} />
            <label className="block text-sm font-bold">Video file
              <input required={!isTestUpload} type="file" accept=".mp4,video/mp4" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 p-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-bold file:text-nust" />
              <span className="mt-1 block text-xs font-normal text-slate-400">{isTestUpload ? "Optional in Test Mode · MP4 only · smaller than 50 MB." : "MP4 only · smaller than 50 MB."}</span>
            </label>
            <div className="space-y-1">
              <p className="text-sm font-bold">Who should see this video?</p>
              <p className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal">All Customers</p>
            </div>
            <div className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">Your approved video will be available to all customers. We ask viewers a question before adding their reward.</div>
            <div className="space-y-3 rounded-xl border border-slate-200 p-3">
              <p className="text-sm font-extrabold">Add the quiz</p>
              <Field label="Question" value={question} onChange={setQuestion} placeholder="What should viewers remember?" required maxLength={160} />
              <Field label="Option A" value={optionA} onChange={setOptionA} required maxLength={80} />
              <Field label="Option B" value={optionB} onChange={setOptionB} required maxLength={80} />
              <Field label="Option C" value={optionC} onChange={setOptionC} required maxLength={80} />
              <label className="block text-sm font-bold">Correct answer
                <select value={correctAnswer} onChange={(event) => setCorrectAnswer(event.target.value as "A" | "B" | "C")} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal">
                  <option value="A">Option A</option><option value="B">Option B</option><option value="C">Option C</option>
                </select>
              </label>
            </div>
            <label className="block text-sm font-bold">Reach package
              <select value={views} onChange={(event) => setViews(Number(event.target.value) as PackageViews)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal">
                {packages.map((item) => <option key={item} value={item}>{item.toLocaleString()} views — ${packagePrices[item]}</option>)}
              </select>
            </label>
            {!isNoPaymentTest && <Field label="EcoCash number" value={phone} onChange={setPhone} placeholder="+263 77 123 4567" type="tel" required />}
            {saving && <div role="status" className="text-xs text-slate-500">{uploadStage === "preparing" ? "Reading video details…" : uploadStage === "uploading" ? `Uploading video… ${progress}%` : "Saving campaign…"}</div>}
            <button disabled={saving || (isAdminUploader && !isTestUpload)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-nust font-bold text-white disabled:opacity-50"><CirclePlay size={17} />{saving ? "Please wait…" : isLocalTestUpload ? "Save Test Upload · No Payment" : isTestUpload ? "Test Upload - FREE - No Payment" : isAdminUploader ? "Turn on Test Mode to upload" : `Upload & pay $${packagePrices[views]} with Paynow`}</button>
            <p className="text-center text-[11px] leading-5 text-slate-400">{isNoPaymentTest ? "No payment is started and test uploads cannot earn cash rewards." : "Video stays private until payment is confirmed and the admin approves it."}</p>
          </form>
          )
        )}

        {tab === "videos" && (
          <div className="space-y-3">
            {!isAdminUploader && (
              <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035]">
                <div className="border-b border-white/10 p-4">
                  <h2 className="font-extrabold">Campaign views and referrals</h2>
                  <p className="mt-1 text-xs text-slate-400">Click totals are not tracked yet. Share each campaign video link on your social channels.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="text-xs text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Video Title</th>
                        <th className="px-4 py-3 font-semibold">Total Views</th>
                        <th className="px-4 py-3 font-semibold">Total Clicks on Link</th>
                        <th className="px-4 py-3 font-semibold">Referral Link · Social</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[...videos].sort((a, b) => Number(b.viewsUsed ?? 0) - Number(a.viewsUsed ?? 0)).map((video) => {
                        const referralUrl = getReferralUrl(video, siteOrigin);
                        const encodedUrl = encodeURIComponent(referralUrl);
                        const encodedText = encodeURIComponent(`${video.title} · Watch on JB_Advert_link`);
                        return (
                          <tr key={video.id} className="align-top">
                            <td className="max-w-64 px-4 py-4 font-semibold text-white">{video.title}</td>
                            <td className="px-4 py-4 font-bold text-cyan-200">{Number(video.viewsUsed ?? 0).toLocaleString()}</td>
                            <td className="px-4 py-4 text-slate-400">Not tracked</td>
                            <td className="px-4 py-4">
                              <div className="flex flex-wrap gap-1.5">
                                <button type="button" onClick={() => void copyCampaignLink(video)} className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-white/[0.07] px-2 text-[11px] font-semibold text-white hover:bg-white/10">
                                  <Copy size={12} /> Copy link
                                </button>
                                <a href={`https://www.tiktok.com/`} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-white/[0.07] px-2 text-[11px] font-semibold text-white hover:bg-white/10">
                                  TikTok <ExternalLink size={11} />
                                </a>
                                <a href={`https://www.instagram.com/`} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-white/[0.07] px-2 text-[11px] font-semibold text-white hover:bg-white/10">
                                  Instagram <ExternalLink size={11} />
                                </a>
                                <a href={`https://wa.me/?text=${encodedText}%20${encodedUrl}`} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-white/[0.07] px-2 text-[11px] font-semibold text-white hover:bg-white/10">
                                  WhatsApp <ExternalLink size={11} />
                                </a>
                                <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-white/[0.07] px-2 text-[11px] font-semibold text-white hover:bg-white/10">
                                  Facebook <ExternalLink size={11} />
                                </a>
                              </div>
                              <a href={referralUrl} target="_blank" rel="noreferrer" className="mt-2 block max-w-72 truncate text-[11px] text-fuchsia-200 underline">
                                {referralUrl}
                              </a>
                            </td>
                          </tr>
                        );
                      })}
                      {!videos.length && <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-400">No campaigns yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
            {availableVideos.length ? availableVideos.map((video) => (
              <article key={video.id} className="rounded-2xl bg-white p-4 shadow-card">
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase text-nust">All Customers</p><h2 className="mt-1 font-extrabold">{video.title}</h2></div><StatusBadge status={video.status} /></div>
                {video.paymentStatus === "test"
                  ? <p className="mt-2 text-xs font-bold text-amber-700">TEST CAMPAIGN · No payment · No cash rewards</p>
                  : <p className="mt-2 text-xs text-slate-500">{video.viewsUsed ?? 0} / {video.totalViewsPaid ?? 0} views · ${Number(video.pricePaid ?? 0).toFixed(2)} paid</p>}
                {video.paymentStatus === "test" && video.videoUrl !== "test-video.mp4" && <video src={video.videoUrl} controls playsInline className="mt-3 aspect-video w-full rounded-xl bg-black" />}
              </article>
            )) : <EmptyState title="No paid campaigns yet" body="Complete a package payment and your video will appear here." />}
            {videos.filter((video) => video.status === "pending_payment").map((video) => (
              <article key={video.id} className="rounded-2xl border border-gold bg-white p-4 shadow-card">
                <h2 className="font-extrabold">{video.title}</h2>
                <p className="mt-1 text-xs text-slate-500">{video.localTestUpload ? "Local test draft. No payment was started; this video is not live." : "Payment not confirmed yet. Your video is not live."}</p>
                <video src={video.videoUrl} controls playsInline className="mt-3 aspect-video w-full rounded-xl bg-black" />
                <a href={video.videoUrl} target="_blank" rel="noreferrer" className="mt-2 block break-all text-xs text-nust underline">Open uploaded video: {video.videoUrl}</a>
                {video.localTestUpload
                  ? <Notice tone="info">Preview only. Create a separate regular campaign when you are ready to pay.</Notice>
                  : <div className="mt-3 flex gap-2">
                    <button disabled={saving} onClick={() => void retryPayment(video)} className="min-h-10 flex-1 rounded-xl bg-nust px-3 text-xs font-bold text-white disabled:opacity-50">{saving ? "Please wait…" : `Pay $${packagePrices[video.requestedViews ?? 100]} with Paynow`}</button>
                    <button disabled={saving} onClick={() => void checkPayment(video.id)} className="min-h-10 flex-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-nust disabled:opacity-50">Check status</button>
                  </div>}
              </article>
            ))}
          </div>
        )}
        {tab === "payments" && (
          <div className="rounded-2xl bg-white p-5 shadow-card"><h2 className="font-extrabold">Campaign payments</h2><p className="mt-2 text-sm leading-6 text-slate-500">Paynow payments are matched to your campaign before it enters the admin review queue. Visit My Videos to check pending payment status.</p>
            <div className="mt-4 space-y-2">{videos.filter((video) => video.status !== "pending_payment" && video.paymentStatus !== "test").map((video) => <div key={video.id} className="flex items-center justify-between border-t border-slate-100 py-3 text-sm"><span>{video.title}</span><b>${Number(video.pricePaid ?? 0).toFixed(2)}</b></div>)}</div>
          </div>
        )}
      </RoleGuard>
    </PageFrame>
  );
}

function getReferralUrl(video: Video, origin: string) {
  if (!origin || /^https?:\/\//i.test(video.videoUrl)) return video.videoUrl;
  return new URL(video.videoUrl, origin).toString();
}

function Field({
  label, value, onChange, ...props
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange">) {
  return <label className="block text-sm font-bold">{label}<input {...props} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-nust" /></label>;
}

function StatusBadge({ status }: { status: Video["status"] }) {
  const style = status === "approved" ? "bg-green-50 text-green-700" : status === "rejected" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800";
  const label = status === "pending" ? "Waiting for admin approval" : status;
  return <span className={`max-w-40 rounded-full px-2.5 py-1 text-center text-[10px] font-bold capitalize ${style}`}>{label.replaceAll("_", " ")}</span>;
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return <div className="rounded-2xl bg-white p-6 text-center shadow-card"><span className="text-3xl">📣</span><p className="mt-3 font-bold">{title}</p><p className="mt-1 text-sm text-slate-500">{body}</p></div>;
}

function uploadVideo(file: File, idToken: string, onProgress: (progress: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/upload");
    request.timeout = 120_000;
    request.setRequestHeader("Authorization", `Bearer ${idToken}`);
    request.responseType = "json";
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onerror = () => reject(new Error("The upload failed. Check your connection and try again."));
    request.onabort = () => reject(new Error("The upload was cancelled."));
    request.ontimeout = () => reject(new Error("The upload took too long. Check your connection and try again."));
    request.onload = () => {
      const response = request.response as { url?: string; error?: string } | null;
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(response?.error ?? "The video upload failed. Please try again."));
        return;
      }
      if (!response?.url) {
        reject(new Error("The upload completed without returning a video URL."));
        return;
      }
      onProgress(100);
      resolve(response.url);
    };
    const body = new FormData();
    body.append("file", file);
    request.send(body);
  });
}

function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const player = document.createElement("video");
    let timeoutId = 0;
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      player.onloadedmetadata = null;
      player.onerror = null;
      player.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
    player.preload = "metadata";
    player.onloadedmetadata = () => {
      const duration = player.duration;
      cleanup();
      if (!Number.isFinite(duration) || duration < 5 || duration > 3600) {
        reject(new Error("Choose a video between 5 seconds and 1 hour long."));
        return;
      }
      resolve(duration);
    };
    player.onerror = () => {
      cleanup();
      reject(new Error("This video file could not be read. Try an MP4 video."));
    };
    timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("Reading this video took too long. Try an MP4 video smaller than 50 MB."));
    }, 15_000);
    player.src = url;
  });
}
