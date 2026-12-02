import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";

export function PageFrame({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className={`mx-auto w-full ${wide ? "max-w-7xl" : "max-w-[500px]"} px-4 pb-12 pt-5 sm:px-6 sm:pt-8`}>
        {children}
      </main>
      <footer className={`mx-auto ${wide ? "max-w-7xl" : "max-w-[500px]"} px-4 pb-8 text-center text-xs text-slate-400`}>
        JB_Advert_link · Bulawayo, Zimbabwe
      </footer>
    </div>
  );
}
