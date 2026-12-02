"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { UserRole } from "@/lib/types";

export function RoleGuard({
  role,
  children,
}: {
  role: UserRole | UserRole[];
  children: React.ReactNode;
}) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const allowed = Array.isArray(role) ? role : [role];

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading) return <LoadingState />;
  if (!user) return <LoadingState />;
  if (!profile) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center shadow-card">
        <p className="font-bold">Your profile is still being set up.</p>
        <Link className="mt-3 inline-block text-sm font-bold text-nust underline" href="/login">Continue to login</Link>
      </div>
    );
  }
  if (profile.role === "nust_student" && profile.verificationStatus !== "active") {
    return <StudentVerificationPending />;
  }
  if (!allowed.includes(profile.role)) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center shadow-card">
        <p className="font-bold">This page is not available for your account.</p>
        <Link className="mt-3 inline-block text-sm font-bold text-nust underline" href="/">Go home</Link>
      </div>
    );
  }
  return <>{children}</>;
}

function StudentVerificationPending() {
  const { user, reloadProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isNustEmail = /@(?:students\.)?nust\.ac\.zw$/i.test(user?.email ?? "");

  async function verifyEmail() {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      await user.reload();
      if (!user.emailVerified || !user.email) {
        setError("Verify the link sent to your university email, then try again.");
        return;
      }
      await user.getIdToken(true);
      await updateDoc(doc(db, "users", user.uid), {
        verificationStatus: "active",
        email: user.email,
      });
      await reloadProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify your student account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-6 text-center shadow-card">
      <span className="text-3xl">🎓</span>
      <p className="mt-3 font-bold">Student account verification is pending</p>
      <p className="mt-2 text-sm leading-5 text-slate-500">
        {isNustEmail
          ? "Verify your university email, then continue below to activate your account."
          : "Your student ID account needs manual review. Ask an administrator to verify it from Admin → Users."}
      </p>
      {isNustEmail && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void verifyEmail()}
          className="mt-4 min-h-11 rounded-xl bg-nust px-4 text-sm font-bold text-white disabled:opacity-60"
        >
          {busy ? "Checking verification…" : "          I verified my university email"}
        </button>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function LoadingState() {
  return <div className="grid min-h-48 place-items-center text-sm text-slate-500">Loading your account…</div>;
}
