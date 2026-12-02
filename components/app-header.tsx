"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Clapperboard, LogOut, Menu, X } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";

export function AppHeader() {
  const { user, profile, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const dashboard =
    profile?.role === "form56"
      ? "/dashboard/form56"
      : profile?.role === "company"
        ? "/dashboard/company"
        : profile?.role === "admin"
          ? "/dashboard/admin"
          : "/dashboard/nust";

  const navItems = [
    { href: "/", label: "Discover" },
    ...(profile?.role === "nust_student"
      ? [{ href: "/events", label: "Campus" }, { href: "/shops", label: "Marketplace" }]
      : []),
    ...(user ? [{ href: dashboard, label: "Dashboard" }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#09090f]/85 text-white shadow-lg shadow-black/10 backdrop-blur-2xl">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 flex-col items-center justify-center gap-0.5" aria-label="JB_Advert_link home">
          <Image
            src="/icon.svg"
            alt="JB chain-link logo"
            width={45}
            height={45}
            className="h-[35px] w-[35px] md:h-[45px] md:w-[45px]"
            priority
          />
          <span className="text-[10px] font-extrabold leading-none tracking-tight text-white sm:text-[11px]">JB_Advert_link</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {navItems.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                pathname === href ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              {profile && <span className="max-w-36 truncate text-xs text-slate-400">{profile.name}</span>}
              <button
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/10 px-4 text-xs font-semibold text-slate-200 hover:bg-white/[0.06]"
                onClick={() => void logout()}
              >
                <LogOut size={14} /> Sign out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white">Log in</Link>
              <Link href="/login?role=customer" className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-nust px-4 text-xs font-bold text-white">
                Join free <ArrowUpRight size={14} />
              </Link>
            </>
          )}
        </div>

        <button
          className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/10 md:hidden"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {menuOpen && (
        <nav className="border-t border-white/[0.07] bg-[#101018] px-4 py-3 md:hidden" aria-label="Mobile navigation">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {navItems.map(({ href, label }) => (
              <Link key={href} className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-200 hover:bg-white/[0.06]" href={href} onClick={() => setMenuOpen(false)}>
                {label}
              </Link>
            ))}
            {user ? (
              <button
                className="flex items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-300 hover:bg-white/[0.06]"
                onClick={() => { setMenuOpen(false); void logout(); }}
              >
                <LogOut size={16} /> Sign out
              </button>
            ) : (
              <>
                <Link className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-200 hover:bg-white/[0.06]" href="/login" onClick={() => setMenuOpen(false)}>Log in</Link>
                <Link className="mt-1 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-nust text-sm font-bold text-white" href="/login?role=customer" onClick={() => setMenuOpen(false)}>
                  Join free <Clapperboard size={16} />
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
