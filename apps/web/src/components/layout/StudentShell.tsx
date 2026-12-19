


"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  Bot,
  BrainCircuit,
  Compass,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Orbit,
  Settings,
  X,
} from "lucide-react";
import { useState } from "react";
import { useAppState } from "@/context/AppStateContext";
import { LANGUAGE_LABELS } from "@/data/mockCurriculum";
import { SupportedLanguage } from "@/types/gapguru";
import { Floating3DScene } from "@/components/motion/Floating3DScene";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/subjects", label: "Subjects", icon: BookOpen },
  { href: "/assessment", label: "Diagnostic", icon: Activity },
  { href: "/mindtrace", label: "MINDTRACE", icon: BrainCircuit },
  { href: "/mindtrace/map", label: "Star Map", icon: Orbit },
  { href: "/tutor", label: "AI Tutor", icon: Bot },
  { href: "/reversed-teacher", label: "Reversed Teacher", icon: GraduationCap },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function StudentShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, signOut, setLanguage } = useAppState();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = () => {
    signOut();
    router.push("/login");
  };

  return (
    <div className="relative flex min-h-screen w-full">
      <Floating3DScene compact />

      {/* Left Sidebar */}
      <aside className="sticky top-0 z-30 hidden h-screen w-60 shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#090d16]/90 px-3.5 py-5 backdrop-blur-xl lg:flex">
        <div>
          <Link href="/" className="flex items-center gap-2.5 px-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10">
              <Compass className="h-4 w-4 text-cyan-400" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-white">
                GapGuru
              </div>
              <div className="text-[11px] text-slate-400">
                MINDTRACE Workspace
              </div>
            </div>
          </Link>

          <nav className="mt-7 space-y-1" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/mindtrace" &&
                  pathname.startsWith(item.href + "/"));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-cyan-500/12 text-cyan-300"
                      : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      active ? "text-cyan-400" : "text-slate-500"
                    }`}
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/[0.08] pt-3.5">
          <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
            <div className="truncate text-xs font-medium text-slate-200">
              {profile.name || "Guest Student"}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-400">
              {profile.educationLevel || "Not signed in"}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/[0.08] bg-[#070a12]/85 px-4 py-2.5 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-slate-300 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
            <span className="hidden text-xs font-medium text-slate-400 sm:inline">
              {NAV_ITEMS.find((n) => n.href === pathname)?.label ?? "Workspace"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />

            <div
              className="flex items-center rounded-lg border border-white/10 bg-white/[0.03] p-0.5"
              role="group"
              aria-label="Preferred AI Language"
            >
              {(["en", "hi", "mr"] as SupportedLanguage[]).map((lang) => {
                const selected = profile.preferredLanguage === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      selected
                        ? "bg-cyan-500/20 text-cyan-300"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {LANGUAGE_LABELS[lang].native}
                  </button>
                );
              })}
            </div>

            <Link
              href="/login"
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-500/40"
            >
              Account
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        {mobileOpen && (
          <div className="border-b border-white/[0.08] bg-[#090d16]/95 p-4 backdrop-blur-xl lg:hidden">
            <nav className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                      active
                        ? "bg-cyan-500/15 text-cyan-300"
                        : "border border-white/[0.06] text-slate-300"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-cyan-400" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
