import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";
import Paynow = require("paynow");

initializeApp();
const db = getFirestore();
const ADMIN_EMAIL = "njabulosibanda2004@gmail.com";
const PAYNOW_INTEGRATION_ID = defineSecret("PAYNOW_INTEGRATION_ID");
const PAYNOW_INTEGRATION_KEY = defineSecret("PAYNOW_INTEGRATION_KEY");
const REWARD = 0.2;
const packagePrices: Record<number, number> = { 100: 50, 500: 300, 1000: 500, 1500: 800 };

function requireUser(request: CallableRequest<Record<string, unknown>>) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Please sign in first.");
  return request.auth;
}

function requireAdmin(request: CallableRequest<Record<string, unknown>>) {
  const auth = requireUser(request);
  if (auth.token.email !== ADMIN_EMAIL || auth.token.email_verified !== true) {
    throw new HttpsError("permission-denied", "Verified admin access is required.");
  }
  return auth;
}

function cleanString(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new HttpsError("invalid-argument", `${field} is required and must be under ${maxLength} characters.`);
  }
  return value.trim();
}

export const activateVerifiedStudent = onCall(async (request) => {
  const auth = requireUser(request);
  const email = typeof auth.token.email === "string" ? auth.token.email : "";
  if (
    auth.token.email_verified !== true ||
    !/@(?:students\.)?nust\.ac\.zw$/i.test(email)
  ) {
    throw new HttpsError("permission-denied", "A verified account email is required.");
  }
  const userRef = db.collection("users").doc(auth.uid);
  const snapshot = await userRef.get();
  if (!snapshot.exists || snapshot.data()!.role !== "nust_student") {
    throw new HttpsError("failed-precondition", "This account is not eligible for email verification.");
  }
  await userRef.update({ verificationStatus: "active", email });
  return { message: "Account verification completed." };
});

export const startVideoWatch = onCall(async (request) => {
  const auth = requireUser(request);
  const videoId = cleanString(request.data?.videoId, "Video ID", 150);
  const durationSeconds = Number(request.data?.durationSeconds);
  const restart = request.data?.restart === true;
  if (!Number.isFinite(durationSeconds) || durationSeconds < 5 || durationSeconds > 3600) {
    throw new HttpsError("invalid-argument", "This video has an invalid duration.");
  }
  const videoRef = db.collection("videos").doc(videoId);
  const userRef = db.collection("users").doc(auth.uid);
  const earningRef = db.collection("earnings").doc(`${auth.uid}_${videoId}`);
  const sessionRef = db.collection("watchSessions").doc(`${auth.uid}_${videoId}`);
  const [userSnapshot, videoSnapshot, earningSnapshot, sessionSnapshot] = await Promise.all([
    userRef.get(),
    videoRef.get(),
    earningRef.get(),
    sessionRef.get(),
  ]);
  if (!userSnapshot.exists || !videoSnapshot.exists) throw new HttpsError("not-found", "Video or account not found.");
  if (earningSnapshot.exists) throw new HttpsError("already-exists", "This video has already been completed on your account.");
  const user = userSnapshot.data()!;
  const video = videoSnapshot.data()!;
  const audienceMatches = user.role === "customer"
    ? (video.targetAudience === "all_customers" || !video.targetAudience) && video.visibleToCustomer !== false
    : user.role === video.targetAudience;
  if (video.paymentStatus === "test" || video.paymentStatus === "test - no payment") {
    throw new HttpsError("failed-precondition", "Test previews cannot be counted as verified views.");
  }
  if (
    video.status !== "approved" ||
    (user.role !== "customer" && user.role !== "nust_student" && user.role !== "form56") ||
    !audienceMatches ||
    ((user.role === "nust_student" || user.role === "customer") && user.verificationStatus !== "active")
  ) {
    throw new HttpsError("permission-denied", "This video is not available for your account.");
  }
  if (
    !Number.isFinite(Number(video.durationSeconds)) ||
    Math.abs(Number(video.durationSeconds) - durationSeconds) > 1
  ) {
    throw new HttpsError("failed-precondition", "The video duration could not be verified.");
  }
  if (video.viewsUsed >= video.totalViewsPaid) {
    throw new HttpsError("failed-precondition", "This campaign has reached its view limit.");
  }
  if (sessionSnapshot.exists && !restart) return { sessionId: sessionRef.id };

  await sessionRef.set({
    userId: auth.uid,
    videoId,
    durationSeconds,
    lastCurrentTime: 0,
    watchedSeconds: 0,
    heartbeatAt: Date.now(),
    completed: false,
  });
  return { sessionId: sessionRef.id };
});

export const recordVideoProgress = onCall(async (request) => {
  const auth = requireUser(request);
  const videoId = cleanString(request.data?.videoId, "Video ID", 150);
  const currentTime = Number(request.data?.currentTime);
  const ended = request.data?.ended === true;
  if (!Number.isFinite(currentTime) || currentTime < 0) {
    throw new HttpsError("invalid-argument", "Invalid video playback progress.");
  }
  const sessionRef = db.collection("watchSessions").doc(`${auth.uid}_${videoId}`);
  const result = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(sessionRef);
    if (!snapshot.exists || snapshot.data()!.userId !== auth.uid) {
      throw new HttpsError("failed-precondition", "Start the video before submitting playback progress.");
    }
    const session = snapshot.data()!;
    if (session.completed) return { completed: true };
    const duration = Number(session.durationSeconds);
    const now = Date.now();
    const elapsed = Math.max(0, Math.min(20, (now - Number(session.heartbeatAt)) / 1000));
    const delta = currentTime - Number(session.lastCurrentTime);
    if (currentTime > duration + 1) {
      throw new HttpsError("invalid-argument", "Playback progress is outside the video.");
    }
    if (delta < -0.75 || delta > elapsed * 1.5 + 1.5) {
      transaction.update(sessionRef, {
        lastCurrentTime: 0,
        watchedSeconds: 0,
        heartbeatAt: now,
        completed: false,
      });
      return { completed: false, reset: true };
    }
    const watchedSeconds = Number(session.watchedSeconds) + Math.max(0, Math.min(delta, elapsed + 1));
    const complete = ended
      && currentTime >= duration - 0.5
      && watchedSeconds >= duration * 0.97;
    transaction.update(sessionRef, {
      lastCurrentTime: currentTime,
      watchedSeconds,
      heartbeatAt: now,
      completed: complete,
    });
    return { completed: complete, reset: false };
  });
  return result;
});

export const earnFromVideo = onCall(async (request) => {
  const auth = requireUser(request);
  const videoId = cleanString(request.data?.videoId, "Video ID", 150);
  const userRef = db.collection("users").doc(auth.uid);
  const videoRef = db.collection("videos").doc(videoId);
  const earningRef = db.collection("earnings").doc(`${auth.uid}_${videoId}`);
  const sessionRef = db.collection("watchSessions").doc(`${auth.uid}_${videoId}`);

  await db.runTransaction(async (transaction) => {
    const [userSnapshot, videoSnapshot, earningSnapshot, sessionSnapshot] = await Promise.all([
      transaction.get(userRef),
      transaction.get(videoRef),
      transaction.get(earningRef),
      transaction.get(sessionRef),
    ]);
    if (!userSnapshot.exists || !videoSnapshot.exists) {
      throw new HttpsError("not-found", "The video or your account could not be found.");
    }
    if (earningSnapshot.exists) throw new HttpsError("already-exists", "This video has already been completed on your account.");
    const video = videoSnapshot.data()!;
    if (video.paymentStatus === "test" || video.paymentStatus === "test - no payment") {
      throw new HttpsError("failed-precondition", "Test campaigns cannot be counted as verified views.");
    }
    if (!sessionSnapshot.exists || sessionSnapshot.data()!.completed !== true) {
      throw new HttpsError("failed-precondition", "Watch the full video before continuing.");
    }

    const user = userSnapshot.data()!;
    if ((user.role === "nust_student" || user.role === "customer") && user.verificationStatus !== "active") {
      throw new HttpsError("permission-denied", "Your account must be active before completing videos.");
    }
    const validAudience =
      (user.role === "customer" &&
        (video.targetAudience === "all_customers" || !video.targetAudience) &&
        video.visibleToCustomer !== false) ||
      (user.role === "nust_student" && video.targetAudience === "nust_student") ||
      (user.role === "form56" && video.targetAudience === "form56");
    if (!validAudience) throw new HttpsError("permission-denied", "This video is not for your account type.");
    if (video.status !== "approved") throw new HttpsError("failed-precondition", "This video is not live.");
    if (!video.videoUrl || video.viewsUsed >= video.totalViewsPaid) {
      throw new HttpsError("failed-precondition", "This campaign has reached its view limit.");
    }

    transaction.create(earningRef, {
      userId: auth.uid,
      videoId,
      videoTitle: video.title,
      amount: REWARD,
      createdAt: FieldValue.serverTimestamp(),
    });
    transaction.update(userRef, { balance: Math.round((Number(user.balance) + REWARD) * 100) / 100 });
    transaction.update(videoRef, { viewsUsed: FieldValue.increment(1) });
  });
  return { message: "View confirmed." };
});

export const requestWithdrawal = onCall(async (request) => {
  const auth = requireUser(request);
  const amount = Number(request.data?.amount);
  const phone = cleanString(request.data?.phone, "EcoCash number", 24);
  if (!Number.isFinite(amount) || Math.round(amount * 100) !== amount * 100 || amount < 5) {
    throw new HttpsError("invalid-argument", "Withdrawals start at $5.00.");
  }
  if (!/^\+?[0-9\s()-]{9,20}$/.test(phone)) {
    throw new HttpsError("invalid-argument", "Enter a valid EcoCash phone number.");
  }

  const userRef = db.collection("users").doc(auth.uid);
  const withdrawalRef = db.collection("withdrawals").doc();
  await db.runTransaction(async (transaction) => {
    const userSnapshot = await transaction.get(userRef);
    if (!userSnapshot.exists) throw new HttpsError("not-found", "Your account could not be found.");
    const balance = Number(userSnapshot.data()!.balance);
    if (amount > balance) throw new HttpsError("failed-precondition", "Your wallet balance is not enough for this amount.");
    transaction.update(userRef, { balance: Math.round((balance - amount) * 100) / 100 });
    transaction.create(withdrawalRef, {
      userId: auth.uid,
      phone,
      amount,
      status: "pending",
      createdAt: FieldValue.serverTimestamp(),
    });
  });
  return { message: "Withdrawal request sent. Your balance has been reserved while it is reviewed." };
});

export const reviewWithdrawal = onCall(async (request) => {
  requireAdmin(request);
  const withdrawalId = cleanString(request.data?.withdrawalId, "Withdrawal ID", 150);
  const status = request.data?.status;
  if (status !== "approved" && status !== "rejected") {
    throw new HttpsError("invalid-argument", "Choose approve or reject.");
  }
  const withdrawalRef = db.collection("withdrawals").doc(withdrawalId);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(withdrawalRef);
    if (!snapshot.exists) throw new HttpsError("not-found", "Withdrawal request not found.");
    const withdrawal = snapshot.data()!;
    if (withdrawal.status !== "pending") throw new HttpsError("failed-precondition", "This request has already been reviewed.");
    let userRef;
    let userBalance = 0;
    if (status === "rejected") {
      userRef = db.collection("users").doc(withdrawal.userId);
      const userSnapshot = await transaction.get(userRef);
      if (!userSnapshot.exists) throw new HttpsError("not-found", "The account for this withdrawal no longer exists.");
      userBalance = Number(userSnapshot.data()!.balance);
    }
    transaction.update(withdrawalRef, { status, reviewedAt: FieldValue.serverTimestamp() });
    if (userRef) {
      transaction.update(userRef, { balance: Math.round((userBalance + Number(withdrawal.amount)) * 100) / 100 });
    }
  });
  return { message: status === "approved" ? "Withdrawal approved. Complete the EcoCash transfer, then mark it paid." : "Withdrawal rejected and the funds returned to the user." };
});

export const markWithdrawalPaid = onCall(async (request) => {
  requireAdmin(request);
  const withdrawalId = cleanString(request.data?.withdrawalId, "Withdrawal ID", 150);
  const ref = db.collection("withdrawals").doc(withdrawalId);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) throw new HttpsError("not-found", "Withdrawal request not found.");
    if (snapshot.data()!.status !== "approved") throw new HttpsError("failed-precondition", "Approve the withdrawal before marking it paid.");
    transaction.update(ref, { status: "paid", paidAt: FieldValue.serverTimestamp() });
  });
  return { message: "Withdrawal marked as paid." };
});

export const startVideoPayment = onCall(
  { secrets: [PAYNOW_INTEGRATION_ID, PAYNOW_INTEGRATION_KEY] },
  async (request) => {
    const auth = requireUser(request);
    const videoId = cleanString(request.data?.videoId, "Video ID", 150);
    const views = Number(request.data?.views);
    const phone = cleanString(request.data?.phone, "EcoCash number", 24);
    const price = packagePrices[views];
    if (!price) throw new HttpsError("invalid-argument", "Choose a valid campaign package.");

    const videoRef = db.collection("videos").doc(videoId);
    const videoSnapshot = await videoRef.get();
    if (!videoSnapshot.exists || videoSnapshot.data()!.companyId !== auth.uid) {
      throw new HttpsError("permission-denied", "You can only pay for your own campaign.");
    }
    const video = videoSnapshot.data()!;
    if (video.localTestUpload === true) {
      throw new HttpsError("failed-precondition", "Local test drafts cannot start a real payment. Create a regular campaign when you are ready to pay.");
    }
    if (video.status !== "pending_payment" || !video.videoUrl) {
      throw new HttpsError("failed-precondition", "Upload a video draft before starting payment.");
    }

    const paymentRef = db.collection("payments").doc(videoId);
    const existing = await paymentRef.get();
    if (existing.exists && existing.data()!.status === "pending") {
      return { redirectUrl: existing.data()!.redirectUrl as string };
    }
    if (existing.exists && existing.data()!.status === "paid") {
      throw new HttpsError("failed-precondition", "This campaign has already been paid for.");
    }

    let integrationId: string;
    let integrationKey: string;
    try {
      integrationId = PAYNOW_INTEGRATION_ID.value();
      integrationKey = PAYNOW_INTEGRATION_KEY.value();
    } catch (error) {
      console.error("Paynow integration secrets are unavailable.", error);
      throw new HttpsError(
        "failed-precondition",
        "Paynow is not configured. Your video is saved as a draft; configure the Paynow secrets and retry from My Videos.",
      );
    }
    if (!integrationId.trim() || !integrationKey.trim()) {
      throw new HttpsError(
        "failed-precondition",
        "Paynow integration credentials are empty. Your video is saved as a draft; configure the Paynow secrets and retry from My Videos.",
      );
    }

    let response;
    try {
      const paynow = new Paynow(integrationId, integrationKey);
      const email = typeof auth.token.email === "string" ? auth.token.email : `${auth.uid}@nustearn.co.zw`;
      const payment = paynow.createPayment(`JBADVERT-${videoId}`, email);
      payment.add(`${views} campaign views`, price);
      response = await paynow.send(payment);
    } catch (error) {
      console.error("Paynow payment initiation failed", error);
      throw new HttpsError("unavailable", "Paynow could not start the payment. Your video is saved as a draft; check the Paynow integration and retry from My Videos.");
    }
    if (!response.success || !response.redirectUrl || !response.pollUrl) {
      throw new HttpsError("unavailable", "Paynow did not return a valid payment link.");
    }
    await paymentRef.set({
      companyId: auth.uid,
      videoId,
      amount: price,
      views,
      phone,
      status: "pending",
      redirectUrl: response.redirectUrl,
      pollUrl: response.pollUrl,
      createdAt: FieldValue.serverTimestamp(),
    });
    await videoRef.update({ paymentId: videoId, ecocashNumber: phone, paymentStatus: "pending" });
    return { redirectUrl: response.redirectUrl };
  },
);

export const checkVideoPayment = onCall(
  { secrets: [PAYNOW_INTEGRATION_ID, PAYNOW_INTEGRATION_KEY] },
  async (request) => {
    const auth = requireUser(request);
    const videoId = cleanString(request.data?.videoId, "Video ID", 150);
    const paymentRef = db.collection("payments").doc(videoId);
    const videoRef = db.collection("videos").doc(videoId);
    const [paymentSnapshot, videoSnapshot] = await Promise.all([paymentRef.get(), videoRef.get()]);
    if (!paymentSnapshot.exists || !videoSnapshot.exists || paymentSnapshot.data()!.companyId !== auth.uid) {
      throw new HttpsError("not-found", "Your payment could not be found.");
    }
    const paymentData = paymentSnapshot.data()!;
    if (paymentData.status === "paid") return { status: "paid" };
    const paynow = new Paynow(PAYNOW_INTEGRATION_ID.value(), PAYNOW_INTEGRATION_KEY.value());
    let result;
    try {
      result = await paynow.pollTransaction(String(paymentData.pollUrl));
    } catch (error) {
      console.error("Paynow status check failed", error);
      throw new HttpsError("unavailable", "Paynow could not confirm the payment. Please try again.");
    }
    if (!result.paid()) return { status: "pending" };

    await db.runTransaction(async (transaction) => {
      const currentPayment = await transaction.get(paymentRef);
      const currentVideo = await transaction.get(videoRef);
      if (!currentPayment.exists || !currentVideo.exists) throw new HttpsError("not-found", "Campaign data could not be found.");
      if (currentPayment.data()!.status === "paid") return;
      if (currentVideo.data()!.status !== "pending_payment") throw new HttpsError("failed-precondition", "This campaign is no longer awaiting payment.");
      transaction.update(paymentRef, { status: "paid", paidAt: FieldValue.serverTimestamp() });
      transaction.update(videoRef, {
        status: "pending",
        paymentStatus: "paid",
        totalViewsPaid: Number(currentPayment.data()!.views),
        pricePaid: Number(currentPayment.data()!.amount),
        paymentConfirmedAt: FieldValue.serverTimestamp(),
      });
    });
    return { status: "paid" };
  },
);
