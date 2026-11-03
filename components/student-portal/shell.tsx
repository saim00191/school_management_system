"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Receipt,
  Search,
  UserRound,
  BellRing,
  X,
  ChevronDown,
  LogOut,
} from "lucide-react";
import { navItems, student, cn } from "./data";
import { supabase } from "@/lib/supabase";

const icons = {
  LayoutDashboard,
  UserRound,
  CalendarDays,
  ClipboardCheck,
  BookOpen,
  FileText,
  GraduationCap,
  Receipt,
  BellRing,
  LifeBuoy,
};

interface NoticeItem {
        id: string;
        audience: string | string[];
      }

      interface NoticeReadItem {
        notice_id: string;
      }


export function PortalShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [alerts, setAlerts] = useState(false);
  const [profile, setProfile] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  // Inside PortalShell component:
const [loggingOut, setLoggingOut] = useState(false);

const handleLogout = async () => {
  if (loggingOut) return;
  setLoggingOut(true);

  try {
    // 1. Call your Next.js route handler to clear the HTTP-only session cookie
    await fetch("/api/auth/student-logout", {
      method: "POST",
    });

    // 2. Clear Supabase auth session if used
    if (supabase) {
      await supabase.auth.signOut();
    }
  } catch (err) {
    console.error("Error during logout:", err);
  } finally {
    // 3. Clear client-side storage
    localStorage.removeItem("current_student");

    // 4. Force full page redirection to reset in-memory state
    window.location.href = "/student/login";
  }
};

  // Get active logged-in student's roll number
  const getLoggedInRollNo = () => {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem("current_student");
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed.roll_no || parsed.rollNo || null;
    } catch {
      return null;
    }
  };

  // Fetch unread notices count for this student
  const fetchUnreadCount = useCallback(async () => {
    if (!supabase) return;
    const rollNo = getLoggedInRollNo();
    if (!rollNo) return;

    try {
      // 1. Fetch notices targeted to students
      const { data: notices, error: noticeErr } = await supabase
        .from("notices")
        .select("id, audience");

      if (noticeErr || !notices) return;

const studentNotices = (notices as NoticeItem[]).filter((n) => {
        const auds = Array.isArray(n.audience) ? n.audience : [n.audience];
        return (
          auds.includes("All") ||
          auds.includes("Students") ||
          auds.includes("Parents & Students")
        );
      });

      // 2. Fetch read receipts for this roll number
      const { data: reads } = await supabase
        .from("notice_reads")
        .select("notice_id")
        .eq("roll_no", rollNo);

      const readIds = new Set((reads || []).map((r: NoticeReadItem) => r.notice_id));
      const unread = studentNotices.filter((n) => !readIds.has(n.id)).length;
      setUnreadCount(unread);
    } catch (e) {
      console.error("Error fetching unread notice count:", e);
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();

    if (!supabase) return;
    const channel = supabase
      .channel("sidebar-notices-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notices" },
        () => fetchUnreadCount()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notice_reads" },
        () => fetchUnreadCount()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchUnreadCount]);

  useEffect(() => {
  fetchUnreadCount();

interface CustomSyncEvent extends Event {
    detail?: { count?: number };
  }

  const handleLocalSync = (e: Event) => {
    const customEvent = e as CustomSyncEvent;
    if (typeof customEvent.detail?.count === "number") {
      setUnreadCount(customEvent.detail.count);
    }
  };

  window.addEventListener("notices-count-updated", handleLocalSync);

  return () => {
    window.removeEventListener("notices-count-updated", handleLocalSync);
  };
}, [fetchUnreadCount]);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 border-r border-[#e2e8f0] bg-white px-3 py-6 transition-[width,transform] duration-200 lg:translate-x-0",
          collapsed ? "w-20" : "w-72",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3 top-24 hidden size-6 place-items-center rounded-full border border-[#e2e8f0] bg-white text-xs text-slate-500 shadow-sm lg:grid cursor-pointer"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? "›" : "‹"}
        </button>

        <div className="flex items-center justify-between px-2">
          <Link href="/student" className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#0f766e] text-lg font-bold text-white shadow-sm">
              S
            </span>
            <span
              className={cn(
                "min-w-0 transition-opacity",
                collapsed && "lg:hidden",
              )}
            >
              <b className="block truncate text-lg">Sakura SMS</b>
              <small className="text-xs text-slate-500">Student portal</small>
            </span>
          </Link>
          <button
            className="lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation list */}
        <nav className="mt-8 flex flex-col gap-1 overflow-y-auto pr-1">
          {navItems.map((item) => {
            const Icon = icons[item.icon as keyof typeof icons] || FileText;
            const active = path === item.href;
            const isNoticeTab =
              item.href.includes("notice") ||
              item.label.toLowerCase().includes("notice");

            return (
              <Link
                key={item.href}
                onClick={() => setOpen(false)}
                href={item.href}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-500 transition-all hover:bg-[#f0fdfa] hover:text-[#0f766e]",
                  collapsed && "lg:justify-center lg:px-0",
                  active && "bg-[#f0fdfa] text-[#0f766e] shadow-sm",
                )}
              >
                <div className="relative">
                  <Icon size={18} />
                  {isNoticeTab && unreadCount > 0 && collapsed && (
                    <span className="absolute -top-1 -right-1 size-2 rounded-full bg-rose-500" />
                  )}
                </div>

                <span className={cn("truncate", collapsed && "lg:hidden")}>
                  {item.label}
                </span>

                {/* Live Unread Badge */}
                {isNoticeTab && unreadCount > 0 && !collapsed && (
                  <span className="ml-auto inline-flex items-center justify-center rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                    {unreadCount}
                  </span>
                )}

                {active && !isNoticeTab && (
                  <span
                    className={cn(
                      "ml-auto size-1.5 rounded-full bg-[#0f766e]",
                      collapsed && "lg:hidden",
                    )}
                  />
                )}
              </Link>
            );
          })}
        </nav>
      </aside>

      {open && (
        <button
          className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <div
        className={cn(
          "transition-[padding] duration-200",
          collapsed ? "lg:pl-20" : "lg:pl-72",
        )}
      >
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-[#e2e8f0] bg-white/90 px-5 backdrop-blur lg:px-10">
          <div className="flex items-center gap-4">
            <button
              className="rounded-lg p-2 hover:bg-slate-100 lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>
            <div className="hidden items-center gap-2 text-sm text-slate-400 sm:flex">
              <span>Portal</span>
              <span>/</span>
              <b className="text-slate-700">
                {navItems.find((n) => n.href === path)?.label ?? "Dashboard"}
              </b>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="hidden items-center gap-2 rounded-xl border border-[#e2e8f0] bg-slate-50 px-3 py-2 md:flex">
              <Search size={16} className="text-slate-400" />
              <input
                className="w-40 bg-transparent text-sm outline-none"
                placeholder="Search portal"
                aria-label="Search portal"
              />
            </label>

            <div className="relative">
              <button
                onClick={() => setAlerts(!alerts)}
                className="relative rounded-xl p-3 hover:bg-slate-100 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell size={19} />
                {unreadCount > 0 && (
                  <span className="absolute right-2 top-2 size-2 rounded-full bg-rose-500 animate-pulse" />
                )}
              </button>

              {alerts && (
                <div className="absolute right-0 top-14 w-72 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xl z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <b className="text-sm">Notice Alerts</b>
                    <span className="text-[10px] font-bold text-[#0f766e] bg-teal-50 px-2 py-0.5 rounded-full">
                      {unreadCount} Unread
                    </span>
                  </div>
                  <p className="mt-3 text-xs leading-5 text-slate-600">
                    {unreadCount > 0
                      ? `You have ${unreadCount} new notice circular(s) to review.`
                      : "All circulars and notifications have been viewed."}
                  </p>
                  <Link
                    href="/student/notices"
                    onClick={() => setAlerts(false)}
                    className="mt-3 block text-center text-xs font-bold text-[#0f766e] hover:underline"
                  >
                    Open Notice Board →
                  </Link>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                onClick={() => setProfile(!profile)}
                className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-slate-100 cursor-pointer"
              >
                <span className="grid size-9 place-items-center rounded-full bg-[#ccfbf1] text-sm font-bold text-[#0f766e]">
                  {student.initials}
                </span>
                <ChevronDown
                  size={15}
                  className="hidden text-slate-400 sm:block"
                />
              </button>
              {profile && (
                <div className="absolute right-0 top-14 w-48 rounded-2xl border border-[#e2e8f0] bg-white p-2 shadow-xl z-50">
                  <Link
                    href="/student/profile"
                    onClick={() => setProfile(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-50"
                  >
                    <UserRound size={15} /> Profile
                  </Link>
                  <button
  onClick={handleLogout}
  disabled={loggingOut}
  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
>
  <LogOut size={15} />
  {loggingOut ? "Signing out..." : "Sign out"}
</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] p-5 lg:p-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={path}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-[#0f766e]">
          {eyebrow ?? "Student portal"}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm text-slate-500">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm transition-shadow hover:shadow-md",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function Pill({
  children,
  tone = "slate",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  const tones: Record<string, string> = {
    teal: "bg-teal-50 text-teal-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
    blue: "bg-blue-50 text-blue-700",
    slate: "bg-slate-100 text-slate-600",
  };
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
        tones[tone] ?? tones.slate,
      )}
    >
      {children}
    </span>
  );
}

export function Stat({
  label,
  value,
  detail,
  icon: Icon,
  tone = "teal",
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ElementType;
  tone?: string;
}) {
  return (
    <Card>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold">{value}</p>
          <p className="mt-1 text-xs text-slate-400">{detail}</p>
        </div>
        <span
          className={cn(
            "grid size-10 place-items-center rounded-xl",
            tone === "amber"
              ? "bg-amber-50 text-amber-600"
              : tone === "rose"
              ? "bg-rose-50 text-rose-600"
              : "bg-[#f0fdfa] text-[#0f766e]",
          )}
        >
          <Icon size={19} />
        </span>
      </div>
    </Card>
  );
}