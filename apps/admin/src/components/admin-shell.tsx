"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { createClient, isSupabaseBrowserConfigured } from "@/lib/supabase/client";
import { useAdminUiStore } from "@/stores/admin-ui-store";

type AdminShellProps = {
  founderEmail: string;
  founderName?: string | null;
  sectionTitle: string;
  children: ReactNode;
};

type NavIconName = "tickets" | "health" | "users" | "audit";

function NavIcon({ name, className = "h-4 w-4" }: { name: NavIconName; className?: string }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.65,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (name) {
    case "tickets":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...common}>
          <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Z" />
          <path d="M4 13h4l2 2.5h4L16 13h4" />
        </svg>
      );
    case "health":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...common}>
          <path d="M3 12h4l2.5-6 4 12 2.5-6H21" />
        </svg>
      );
    case "users":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 20c0-3.2 2.6-5 6-5s6 1.8 6 5" />
          <path d="M17 5.5a3 3 0 0 1 0 5.8M18 15c2 .5 3 2 3 4" />
        </svg>
      );
    case "audit":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...common}>
          <path d="M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
          <path d="M8 9h8M8 13h8M8 17h5" />
        </svg>
      );
  }
}

const PRIMARY_NAV = [
  { label: "Tickets", href: "/", icon: "tickets" as const },
  { label: "System Health", href: "/health", icon: "health" as const },
];

const UPCOMING_NAV = [
  { label: "Users & Orgs", icon: "users" as const },
  { label: "Audit Logs", icon: "audit" as const },
];

export function AdminShell({
  founderEmail,
  founderName,
  sectionTitle,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const resetUiState = useAdminUiStore((state) => state.resetUiState);
  const [signingOut, setSigningOut] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/sign-out", { method: "POST" });
      if (isSupabaseBrowserConfigured()) {
        const supabase = createClient();
        await supabase.auth.signOut().catch(() => {});
      }
      queryClient.clear();
      resetUiState();
      router.replace("/sign-in");
      router.refresh();
    } catch {
      setSigningOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF9F2] text-[#1B1C18]">
      {/* Fixed Left Sidebar (Desktop & Tablet) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col justify-between border-r border-[#E9E8E1] bg-[#F5F4ED] px-2.5 py-4 md:flex lg:w-[232px] lg:px-3.5">
        <div className="flex min-h-0 flex-1 flex-col">
          <Link
            href="/"
            className="mb-5 flex min-h-8 shrink-0 items-center gap-2.5 rounded-[6px] px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6] md:justify-center lg:justify-start"
            aria-label="Foolioo Admin home"
          >
            <Image
              src="/Foolioo.svg"
              alt=""
              width={26}
              height={26}
              priority
              className="h-[26px] w-[26px] shrink-0"
            />
            <span className="hidden items-baseline gap-1.5 lg:inline-flex">
              <span className="font-['Newsreader'] text-[25px] font-semibold italic leading-none tracking-[-0.7px] text-[#1B1C18]">
                foolioo<span className="text-[#FD7032]">.</span>
              </span>
              <span className="font-['Space_Grotesk'] text-[11px] font-bold uppercase tracking-[0.08em] text-[#644ABB]">
                Admin
              </span>
            </span>
          </Link>

          <nav aria-label="Admin navigation" className="no-scrollbar flex flex-1 flex-col gap-5 overflow-y-auto">
            <div className="flex flex-col gap-1">
              <p className="hidden px-3 pb-1 font-['Space_Grotesk'] text-[11px] font-bold uppercase tracking-[0.08em] text-[#8E918B] lg:block">
                OPERATIONS
              </p>
              {PRIMARY_NAV.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    title={item.label}
                    className={`group flex w-full items-center gap-3 rounded-[8px] px-3 py-2 font-['Space_Grotesk'] text-[14.5px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6] md:justify-center md:px-0 lg:justify-start lg:px-3 ${
                      active
                        ? "border border-[#E6E4DC] bg-white font-semibold text-[#644ABB] shadow-[0_1px_2px_rgba(27,28,24,0.04)]"
                        : "border border-transparent font-medium text-[#444748] hover:bg-[#ECEBE4]/80 hover:text-[#1B1C18]"
                    }`}
                  >
                    <NavIcon
                      name={item.icon}
                      className={`h-4 w-4 shrink-0 transition-colors ${
                        active ? "text-[#644ABB]" : "text-[#666A68] group-hover:text-[#1B1C18]"
                      }`}
                    />
                    <span className="hidden truncate lg:inline">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="flex flex-col gap-1 border-t border-[#E6E5DD] pt-4">
              <p className="hidden px-3 pb-1 font-['Space_Grotesk'] text-[11px] font-bold uppercase tracking-[0.08em] text-[#8E918B] lg:block">
                COMING SOON
              </p>
              {UPCOMING_NAV.map((item) => (
                <div
                  key={item.label}
                  aria-disabled="true"
                  title={`${item.label} — Coming soon`}
                  className="flex w-full cursor-not-allowed items-center justify-between gap-2 rounded-[8px] border border-transparent px-3 py-2 font-['Space_Grotesk'] text-[14px] font-medium text-[#8E918B] opacity-75 md:justify-center md:px-0 lg:justify-between lg:px-3"
                >
                  <span className="flex items-center gap-3">
                    <NavIcon name={item.icon} className="h-4 w-4 shrink-0 text-[#9EA19B]" />
                    <span className="hidden truncate lg:inline">{item.label}</span>
                  </span>
                  <span className="hidden font-['Space_Grotesk'] text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9EA19B] lg:inline">
                    Soon
                  </span>
                </div>
              ))}
            </div>
          </nav>
        </div>

        <div className="border-t border-[#E6E5DD] pt-3">
          <div className="rounded-[8px] border border-[#E6E4DC] bg-white/80 px-2.5 py-2 md:text-center lg:text-left">
            <p className="hidden truncate font-['Space_Grotesk'] text-[13px] font-semibold text-[#1B1C18] lg:block">
              {founderName || "Founder"}
            </p>
            <p className="hidden truncate font-['Space_Grotesk'] text-[12px] text-[#747878] lg:block">
              {founderEmail}
            </p>
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#1B1C18] font-['Space_Grotesk'] text-[11px] font-semibold text-white lg:hidden">
              {(founderName || founderEmail).slice(0, 1).toUpperCase()}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-h-screen flex-col pb-16 md:pb-0 md:pl-[72px] lg:pl-[232px]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#ECEBE5] bg-[#FCFBF7] px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="inline-flex items-center gap-2 md:hidden" aria-label="Foolioo Admin">
              <Image src="/Foolioo.svg" alt="" width={22} height={22} className="h-5 w-5" />
            </Link>
            <h1 className="truncate font-['Newsreader'] text-[22px] font-medium tracking-[-0.4px] text-[#1B1C18]">
              {sectionTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden font-['Space_Grotesk'] text-[13px] text-[#525552] sm:inline">
              {founderEmail}
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="inline-flex h-8 items-center justify-center rounded-[6px] border border-[#DCDDD6] bg-white px-3 font-['Space_Grotesk'] text-[13px] font-semibold text-[#1B1C18] transition hover:bg-[#F5F4ED] disabled:opacity-60"
            >
              {signingOut ? "Signing out…" : "Sign Out"}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 gap-1 border-t border-[#E9E8E1] bg-[#FCFBF7] px-3 py-1.5 md:hidden"
      >
        {PRIMARY_NAV.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center justify-center gap-2 rounded-[8px] py-2 font-['Space_Grotesk'] text-[13px] ${
                active
                  ? "bg-[#EFEAFB] font-semibold text-[#644ABB]"
                  : "font-medium text-[#444748]"
              }`}
            >
              <NavIcon name={item.icon} className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
