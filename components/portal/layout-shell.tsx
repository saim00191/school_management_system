"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, createContext, useContext } from "react";
import {
  Activity,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Receipt,
  Settings,
  UserRound,
  Users,
  WalletCards,
  BriefcaseBusiness,
  Search,
} from "lucide-react";



export const items = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["admissions-pipeline", "Admissions Pipeline", ClipboardCheck],
  ["hiring-pipeline", "Hiring Pipeline", BriefcaseBusiness],
  ["students", "Students", Users],
  ["teachers", "Teachers", UserRound],
  ["classes", "Classes & Academic Setup", GraduationCap],
  ["fees", "Fee Ledger & Verification", CreditCard],
  ["fee-generation", "Bulk Fee Generation", Receipt],
  ["attendance", "Daily Attendance Sheet", CalendarDays],
  ["exams", "Exams & Report Cards", BookOpen],
  ["expenses", "Expenses & Petty Cash", WalletCards],
  ["leaves", "Staff Leave Requests", Activity],
  ["notices", "Notice Board", Megaphone],
  ["settings", "School Settings & 2FA", Settings],
] as const;

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-slate-50/60 text-slate-900">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden border-r border-slate-200 bg-white transition-all duration-300 ease-in-out lg:block ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-20 items-center gap-3 border-b border-slate-100 px-5">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-700 font-bold text-white shadow-sm">
              LG
            </div>
            {!collapsed && (
              <div className="overflow-hidden">
                <p className="truncate font-bold text-slate-900">The Learning Grove</p>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-teal-700">
                  Admin portal
                </p>
              </div>
            )}
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            {items.map(([slug, label, Icon]) => {
              const href = slug === "dashboard" ? "/admin" : `/admin/${slug}`;
              const active = pathname === href;

              return (
                <Link
                  key={slug}
                  href={href}
                  title={collapsed ? label : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    active
                      ? "bg-teal-50 text-teal-800 font-semibold"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  } ${collapsed ? "justify-center" : ""}`}
                >
                  <Icon size={18} className="shrink-0" />
                  {!collapsed && <span className="truncate">{label}</span>}
                </Link>
              );
            })}
          </nav>

          <button
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="m-3 inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 transition"
          >
            {collapsed ? (
              <ChevronRight size={18} />
            ) : (
              <>
                <ChevronLeft size={18} />
                <span className="ml-2 text-xs font-semibold">Collapse menu</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Container - auto margin based on collapsed state */}
      <div
        className={`flex min-h-screen flex-col transition-all duration-300 ease-in-out ${
          collapsed ? "lg:pl-20" : "lg:pl-64"
        }`}
      >
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
              <span>Workspace</span>
              <span>/</span>
              <span className="text-slate-800 font-semibold">Dashboard</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative hidden md:block">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search anything..."
                className="w-64 rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-4 text-xs text-slate-800 placeholder-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>

            <button
              aria-label="Notifications"
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 transition"
            >
              <Bell size={19} />
            </button>

            <div className="flex items-center gap-3 border-l border-slate-200 pl-3">
              <div className="grid h-9 w-9 place-items-center rounded-full bg-violet-100 text-sm font-bold text-violet-700">
                AR
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-sm font-semibold text-slate-800">Ayesha Rahman</p>
                <p className="text-xs text-slate-400">Administrator</p>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="flex-1 p-5 lg:p-8">{children}</main>
      </div>
    </div>
  );
}