"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState, useRef, useEffect } from "react";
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
  Menu,
  Receipt,
  Settings,
  UserRound,
  Users,
  WalletCards,
  BriefcaseBusiness,
  X,
  Search,
  AlertCircle,
  LogOut,
  ChevronDown,
} from "lucide-react";
import { FaCcMastercard } from "react-icons/fa";

interface SidebarContextType {
  collapsed: boolean;
  setCollapsed: (val: boolean | ((prev: boolean) => boolean)) => void;
  mobileOpen: boolean;
  setMobileOpen: (val: boolean | ((prev: boolean) => boolean)) => void;
}

const SidebarContext = createContext<SidebarContextType>({
  collapsed: false,
  setCollapsed: () => {},
  mobileOpen: false,
  setMobileOpen: () => {},
});

export const useSidebar = () => useContext(SidebarContext);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <SidebarContext.Provider
      value={{ collapsed, setCollapsed, mobileOpen, setMobileOpen }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export const items = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["students", "Students", Users],
  ["teachers", "Teachers", UserRound],
  ["teacher-online-attendance", "Teacher Attendance", CalendarDays],
  ["teacher-payments-generations", "Teacher Payments Generation", BriefcaseBusiness],
  ["teacher-payroll", "Teacher Payroll", FaCcMastercard],
  ["timetable", "Timetable", CalendarDays],
  ["classes", "Classes & Academic Setup", GraduationCap],
  ["fees", "Fee Ledger & Verification", CreditCard],
  ["fee-generation", "Bulk Fee Generation", Receipt],
  ["student-daily-attendance", "Daily Attendance Sheet", CalendarDays],
  ["exams", "Exams & Report Cards", BookOpen],
  ["expenses", "Expenses & Petty Cash", WalletCards],
  ["leaves", "Staff Leave Requests", Activity],
  ["reported-issues", "Reported Issues", AlertCircle],
  ["notices", "Notice Board", Megaphone],
  ["register-face", "Register Teacher Face", UserRound],
  ["settings", "School Settings & 2FA", Settings],
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const { collapsed, setCollapsed, mobileOpen, setMobileOpen } = useSidebar();

  const navContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand Header */}
      <div className="flex h-16 sm:h-20 items-center justify-between border-b border-slate-100 px-4 sm:px-5">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-700 font-bold text-white shadow-sm">
            LG
          </div>
          {(!collapsed || mobileOpen) && (
            <div className="overflow-hidden">
              <p className="truncate font-bold text-slate-900 leading-tight">
                The Learning Grove
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-teal-700">
                Admin portal
              </p>
            </div>
          )}
        </div>
        {mobileOpen && (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-slate-400 hover:text-slate-700 lg:hidden"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* Nav Items */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {items.map(([slug, label, Icon]) => {
          const href = slug === "dashboard" ? "/admin" : `/admin/${slug}`;
          const active = pathname === href;

          return (
            <Link
              key={slug}
              href={href}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !mobileOpen ? label : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 sm:py-3 text-sm font-medium transition ${
                active
                  ? "bg-teal-50 text-teal-800 font-semibold"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              } ${collapsed && !mobileOpen ? "justify-center" : ""}`}
            >
              <Icon size={18} className="shrink-0" />
              {(!collapsed || mobileOpen) && (
                <span className="truncate">{label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Collapse Desktop Toggle */}
      <button
        onClick={() => setCollapsed((prev) => !prev)}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="m-3 hidden h-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 transition lg:inline-flex"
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
  );

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 transform border-r border-slate-200 bg-white transition-transform duration-300 ease-in-out lg:hidden ${
          mobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        {navContent}
      </aside>

      {/* Desktop Sticky Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden border-r border-slate-200 bg-white transition-all duration-300 ease-in-out lg:block ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        {navContent}
      </aside>
    </>
  );
}

// --- Admin Profile Dropdown Component ---
function AdminProfileDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      router.push("/admin/login");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 border-l border-slate-200 pl-3 focus:outline-none group cursor-pointer"
      >
        <div className="grid h-9 w-9 place-items-center rounded-full bg-violet-100 text-sm font-bold text-violet-700 transition-transform group-hover:scale-105">
          AD
        </div>
        <div className="hidden sm:block text-left">
          <p className="text-sm font-semibold text-slate-800 flex items-center gap-1">
            Administrator
            <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
          </p>
          <p className="text-xs text-slate-400">System Panel</p>
        </div>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-slate-100 bg-white p-2 shadow-xl animate-in fade-in zoom-in-95 duration-150 z-50">
          <div className="px-3 py-2 border-b border-slate-100 sm:hidden">
            <p className="text-xs font-bold text-slate-800">Administrator</p>
            <p className="text-[10px] text-slate-400">System Panel</p>
          </div>

          <button
            onClick={() => {
              setIsOpen(false);
              router.push("/admin/settings");
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <Settings size={15} className="text-slate-500" />
            <span>Settings</span>
          </button>

          <button
            onClick={() => {
              setIsOpen(false);
              handleLogout();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition mt-0.5 cursor-pointer"
          >
            <LogOut size={15} className="text-rose-500" />
            <span>Logout</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function Topbar() {
  const { setMobileOpen } = useSidebar();

  return (
    <header className="sticky top-0 z-30 flex h-16 sm:h-20 w-full items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          onClick={() => setMobileOpen(true)}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu size={20} />
        </button>

        <div>
          <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-teal-700">
            School administration
          </p>
          <p className="hidden text-xs sm:inline-block font-medium text-slate-500">
            Wednesday, 7 October 2026
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <div className="relative hidden xl:block">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search anything..."
            className="w-56 rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-4 text-xs text-slate-800 placeholder-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </div>

        <button
          aria-label="Notifications"
          className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 transition"
        >
          <Bell size={19} />
        </button>

        {/* Integrated Administrator Profile Dropdown with Logout */}
        <AdminProfileDropdown />
      </div>
    </header>
  );
}