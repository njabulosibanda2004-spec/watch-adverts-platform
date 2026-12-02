"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { ArrowLeft, Building2, UserRound } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { Notice } from "@/components/notice";
import { useAuth } from "@/lib/auth-context";
import { auth, db, isFirebaseConfigured } from "@/lib/firebase";
import type { UserRole } from "@/lib/types";

const ADMIN_EMAIL = "njabulosibanda2004@gmail.com";

const roleOptions: { id: UserRole; title: string; subtitle: string; icon: typeof UserRound }[] = [
  { id: "customer", title: "Customer", subtitle: "Use any email to watch videos and grow your profile", icon: UserRound },
  { id: "company", title: "Company", subtitle: "Promote your business or organisation", icon: Building2 },
  { id: "admin", title: "Admin", subtitle: "JB_Advert_link administrator access", icon: Building2 },
];

function LoginForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const { reloadProfile } = useAuth();
  const initialRole = searchParams.get("role");
  const [role, setRole] = useState<UserRole>(
    roleOptions.some((item) => item.id === initialRole)
      ? (initialRole as UserRole)
      : "customer",
  );
  const [isSignup, setIsSignup] = useState(true);
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!authLoading && user && profile) router.replace(dashboardFor(profile.role));
  }, [authLoading, user, profile, router]);

  function authErrorMessage(err: unknown) {
    const code = typeof err === "object" && err && "code" in err ? String(err.code) : "";
    const messages: Record<string, string> = {
      "auth/email-already-in-use": "That account already exists. Try logging in instead.",
      "auth/invalid-credential": "Those login details are not correct.",
      "auth/too-many-requests": "Too many attempts. Please wait a little and try again.",
      "auth/operation-not-allowed": "This sign-in method is not enabled in Firebase yet.",
      "functions/internal": "A Firebase server operation failed. Check the Cloud Functions logs.",
      "functions/not-found": "A required Firebase function is not deployed in this project.",
    };
    return messages[code] ?? (err instanceof Error ? err.message : "Something went wrong. Please try again.");
  }

  async function saveProfile(uid: string, email: string, phone: string) {
    const profileRole = role as UserRole;
    await setDoc(doc(db, "users", uid), {
      uid,
      role: profileRole,
      name: name.trim() || "JB_Advert_link member",
      phone,
      email,
      schoolOrStudentId: "",
      balance: 0,
      verificationStatus: "active",
      createdAt: Date.now(),
    });
  }

  async function handleEmailAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (role === "admin" && isSignup) {
      setError("Admin accounts are created by the JB_Advert_link administrator.");
      return;
    }
    if (!isFirebaseConfigured) {
      setError("Firebase is not configured. Add your project keys to .env.local first.");
      return;
    }
    const email = identifier.trim().toLowerCase();
    if (role === "customer" && isSignup && !name.trim()) {
      setError("Enter your name to create a customer account.");
      return;
    }
    if (role === "admin" && email !== ADMIN_EMAIL) {
      setError(`Use the authorized ${ADMIN_EMAIL} account.`);
      return;
    }
    setBusy(true);
    try {
      const credential = isSignup
        ? await createUserWithEmailAndPassword(auth, email, password)
        : await signInWithEmailAndPassword(auth, email, password);
      if (isSignup) {
        if (role === "admin") throw new Error("Admin accounts cannot be created here.");
        await saveProfile(credential.user.uid, credential.user.email ?? email, "");
        await reloadProfile();
        router.replace(dashboardFor(role));
      } else {
        if (role === "admin") {
          if (!credential.user.emailVerified) {
            await sendEmailVerification(credential.user);
            await signOut(auth);
            setSuccess(`A verification email has been sent to ${ADMIN_EMAIL}. Verify the address, then log in again.`);
            return;
          }
          const adminProfileRef = doc(db, "users", credential.user.uid);
          const adminProfile = await getDoc(adminProfileRef);
          if (!adminProfile.exists()) {
            await setDoc(adminProfileRef, {
              uid: credential.user.uid,
              role: "admin",
              name: credential.user.displayName || "JB_Advert_link Admin",
              phone: "",
              email: ADMIN_EMAIL,
              schoolOrStudentId: "",
              balance: 0,
              verificationStatus: "active",
              createdAt: Date.now(),
            });
          } else if (adminProfile.data().role !== "admin") {
            await signOut(auth);
            throw new Error("This Firebase account is already registered with a different account type.");
          }
          await reloadProfile();
        }
        const account = await getDoc(doc(db, "users", credential.user.uid));
        if (!account.exists()) throw new Error("Your account profile is missing. Please contact support.");
        const savedRole = account.data().role as UserRole;
        const isLegacyCustomer = role === "customer" && savedRole === "nust_student";
        if (role !== savedRole && !isLegacyCustomer) {
          await signOut(auth);
          throw new Error("Choose the account type you used when you registered.");
        }
        await reloadProfile();
        router.replace(dashboardFor(savedRole));
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageFrame>
      <Link href="/" className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-nust">
        <ArrowLeft size={17} /> Back to home
      </Link>
      <div className="rounded-3xl bg-white p-5 shadow-card sm:p-6">
        <p className="text-sm font-bold text-nust">Welcome to JB_Advert_link</p>
        <h1 className="mt-1 text-2xl font-extrabold">Let’s get you started</h1>
        <p className="mt-1 text-sm text-slate-500">Choose the account that fits you.</p>

        <div className="mt-5 space-y-2">
          {roleOptions.map(({ id, title, subtitle, icon: Icon }) => (
            <button
              key={id}
              onClick={() => { setRole(id); setError(""); if (id === "admin") setIsSignup(false); }}
              className={`flex min-h-[68px] w-full items-center gap-3 rounded-xl border p-3 text-left ${role === id ? "border-nust bg-blue-50" : "border-slate-200"}`}
            >
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${role === id ? "bg-nust text-white" : "bg-slate-100 text-slate-500"}`}><Icon size={20} /></span>
              <span className="flex-1"><span className="block text-sm font-bold">{title}</span><span className="mt-0.5 block text-xs text-slate-500">{subtitle}</span></span>
              <span className={`h-4 w-4 rounded-full border-[5px] ${role === id ? "border-nust" : "border-slate-300"}`} />
            </button>
          ))}
        </div>

        <div className="my-5 flex rounded-xl bg-slate-100 p-1">
          <button onClick={() => { setIsSignup(false); setError(""); }} className={`min-h-10 flex-1 rounded-lg text-sm font-bold ${!isSignup ? "bg-white text-nust shadow-sm" : "text-slate-500"}`}>Log in</button>
          <button disabled={role === "admin"} onClick={() => { setIsSignup(true); setError(""); }} className={`min-h-10 flex-1 rounded-lg text-sm font-bold disabled:opacity-40 ${isSignup ? "bg-white text-nust shadow-sm" : "text-slate-500"}`}>Create account</button>
        </div>

        {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
        {success && <div className="mb-4"><Notice tone="success">{success}</Notice></div>}

        <form onSubmit={handleEmailAuth} className="space-y-3">
          {isSignup && <Field label={role === "company" ? "Contact person or company name" : "Your name"} value={name} onChange={setName} placeholder={role === "company" ? "e.g. Tuskers Marketing" : "e.g. Rudo Moyo"} required={role === "customer"} />}
          <Field
            label="Email address"
            value={identifier}
            onChange={setIdentifier}
            placeholder={role === "company" ? "you@company.co.zw" : role === "admin" ? ADMIN_EMAIL : "you@example.com"}
            type="email"
            required
          />
          <Field label="Password" value={password} onChange={setPassword} placeholder="At least 6 characters" type="password" minLength={6} required />
          <button disabled={busy} className="min-h-12 w-full rounded-xl bg-nust px-4 font-bold text-white disabled:opacity-60">
            {busy ? "Please wait…" : isSignup ? "Create account" : "Log in"}
          </button>
        </form>
        {!isFirebaseConfigured && <div className="mt-4"><Notice tone="info">Firebase setup is needed before accounts can be created. See the README.</Notice></div>}
      </div>
      <p className="px-4 pt-4 text-center text-xs text-slate-500">By continuing, you agree to use JB_Advert_link fairly. Complete eligible videos to build your profile.</p>
    </PageFrame>
  );
}

function Field({
  label,
  value,
  onChange,
  ...props
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange">) {
  return (
    <label className="block text-sm font-bold">
      {label}
      <input
        {...props}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none transition focus:border-nust focus:ring-2 focus:ring-blue-100"
      />
    </label>
  );
}

function dashboardFor(role: UserRole) {
  return role === "form56" ? "/dashboard/form56" : role === "company" ? "/dashboard/company" : role === "admin" ? "/dashboard/admin" : "/dashboard/nust";
}

export default function LoginPage() {
  return <Suspense fallback={<PageFrame><p className="py-12 text-center text-slate-500">Loading…</p></PageFrame>}><LoginForm /></Suspense>;
}
