'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquareWarning,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { useTeacherAuth } from '@/components/teacher-portal/TeacherAuthGuard'

export type ModuleKey =
  | 'dashboard'
  | 'my-attendance'
  | 'academics'
  | 'assignments'
  | 'syllabus'
  | 'directory'
  | 'leave'
  | 'notifications'
  | 'payroll'
  | 'student-diary'
  | 'profile'
  | 'timetable'

export type NavItem = {
  key: ModuleKey
  label: string
  href: string
  icon: typeof LayoutDashboard
  badge?: string
}

export const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Workspace',
    items: [
      { key: 'dashboard', label: 'Dashboard', href: '/teacher', icon: LayoutDashboard },
      {key: 'timetable', label: 'Timetable', href: '/teacher/timetable', icon: CalendarCheck2},
      { key: 'my-attendance', label: 'My Attendance', href: '/teacher/attendance', icon: CalendarCheck2 },
      {key:'student-diary', label: 'Student Diary', href: '/teacher/student-diary', icon: ClipboardCheck},
      { key: 'academics', label: 'Academic & Exams', href: '/teacher/academics-exams', icon: GraduationCap },
      { key: 'assignments', label: 'Assignments', href: '/teacher/assignments', icon: BookOpen, badge: '5' },
      { key: 'syllabus', label: 'Learning & Syllabus', href: '/teacher/syllabus', icon: FileText },
      { key: 'notifications', label: 'Notifications', href: '/teacher/notifications', icon: MessageSquareWarning, badge: '3' },
    ],
  },
  {
    label: 'People & Admin',
    items: [
      { key: 'directory', label: 'Student Directory', href: '/teacher/directory', icon: Users },
      { key: 'leave', label: 'Leave Management', href: '/teacher/leave', icon: Clock3 },
      { key: 'payroll', label: 'Salary & Payroll', href: '/teacher/payroll', icon: BarChart3 },
      { key: 'profile', label: 'My Profile', href: '/teacher/profile', icon: UserRound },
    ],
  },
]

export function TeacherShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { teacher, logout } = useTeacherAuth()

  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [query, setQuery] = useState('')

  // Dynamic teacher name & initials
  const displayName = teacher?.full_name || teacher?.name || 'Faculty Member'
  const displayRole = String(teacher?.designation || teacher?.department || teacher?.emp_code || 'Faculty')
  const initials = useMemo(() => {
    return displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((n: string) => n[0].toUpperCase())
      .join('') || 'TC'
  }, [displayName])

  const today = useMemo(
    () =>
      new Intl.DateTimeFormat('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date()),
    []
  )

  const isCurrentActive = (href: string) => {
    if (href === '/teacher') return pathname === '/teacher'
    return pathname.startsWith(href)
  }

  const handleSignOut = async () => {
    try {
      setLoggingOut(true)
      if (logout) {
        await logout()
      } else {
        await fetch('/api/auth/teacher-logout', { method: 'POST' })
        localStorage.removeItem('current_teacher')
        router.push('/teacher/login')
      }
    } catch (err) {
      console.error('[TeacherShell] Error logging out:', err)
      localStorage.removeItem('current_teacher')
      window.location.href = '/teacher/login'
    } finally {
      setProfileOpen(false)
      setLoggingOut(false)
    }
  }

  const sidebar = (
    <aside
      className={`flex h-full flex-col border-r border-slate-200 bg-white transition-[width] duration-300 ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      <div className={`flex h-20 items-center border-b border-slate-100 ${collapsed ? 'justify-center' : 'gap-3 px-5'}`}>
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
          <ShieldCheck size={21} />
        </div>
        {!collapsed && (
          <div>
            <p className="text-sm font-bold text-slate-900">
              Grove<span className="text-teal-700">SMS</span>
            </p>
            <p className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Teacher portal</p>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5">
        {navGroups.map((group) => (
          <div key={group.label} className="mb-6">
            {!collapsed && (
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                {group.label}
              </p>
            )}
            <div className="flex flex-col gap-1">
              {group.items.map((item) => {
                const { key, label, href, icon: Icon, badge } = item
                const selected = isCurrentActive(href)

                return (
                  <Link
                    key={key}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? label : undefined}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      selected
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                    } ${collapsed ? 'justify-center' : ''}`}
                  >
                    <Icon size={18} className={selected ? 'text-teal-700' : 'text-slate-400'} />
                    {!collapsed && (
                      <>
                        <span className="min-w-0 flex-1 truncate">{label}</span>
                        {badge && (
                          <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-600">
                            {badge}
                          </span>
                        )}
                      </>
                    )}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-100 p-3">
        <button
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => setCollapsed(!collapsed)}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-50 ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          {collapsed ? (
            <PanelLeftOpen size={18} />
          ) : (
            <>
              <PanelLeftClose size={18} />
              <span>Collapse sidebar</span>
            </>
          )}
        </button>
      </div>
    </aside>
  )

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <div className="fixed inset-y-0 left-0 z-40 hidden lg:block">{sidebar}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={() => setMobileOpen(false)}>
          <div className="h-full w-64" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </div>
        </div>
      )}

      <div className={`flex min-w-0 flex-1 flex-col transition-all duration-300 ${collapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-30 flex h-20 items-center gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-50 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>

          <div className="hidden min-w-0 flex-1 sm:block">
            <p className="text-xs font-medium text-slate-400">{today}</p>
            <p className="text-sm font-semibold text-slate-800 truncate">Good morning, {displayName.split(' ')[0]}</p>
          </div>

          <div className="relative ml-auto hidden w-56 md:block">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search portal..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none focus:border-teal-500"
            />
          </div>

          <div className="relative">
            <button
              aria-label="Notifications"
              onClick={() => setAlertsOpen(!alertsOpen)}
              className="relative rounded-xl p-2.5 text-slate-500 hover:bg-slate-50"
            >
              <Bell size={19} />
              <span className="absolute right-2 top-2 size-2 rounded-full bg-rose-500 ring-2 ring-white" />
            </button>
            {alertsOpen && (
              <div className="absolute right-0 top-12 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg z-50">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-semibold">Notifications</p>
                  <button onClick={() => setAlertsOpen(false)}>
                    <X size={15} />
                  </button>
                </div>
                <div className="flex flex-col gap-3 text-xs">
                  <p className="rounded-xl bg-amber-50 p-3 text-amber-800">Term exams start soon.</p>
                  <p className="rounded-xl bg-teal-50 p-3 text-teal-800">5 assignment submissions need review.</p>
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-slate-50 transition"
            >
              <div className="flex size-9 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-800 uppercase">
                {initials}
              </div>
              <div className="hidden text-left lg:block">
                <p className="text-xs font-semibold max-w-[140px] truncate">{displayName}</p>
                <p className="text-[10px] text-slate-400 max-w-[140px] truncate">{displayRole}</p>
              </div>
              <ChevronRight size={15} className="hidden rotate-90 text-slate-400 lg:block" />
            </button>
            {profileOpen && (
              <div className="absolute right-0 top-12 w-52 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg z-50 animate-in fade-in zoom-in-95">
                <div className="px-3 py-2 border-b border-slate-100 lg:hidden">
                  <p className="text-xs font-semibold truncate">{displayName}</p>
                  <p className="text-[10px] text-slate-400 truncate">{displayRole}</p>
                </div>
                <Link
                  href="/teacher/profile"
                  onClick={() => setProfileOpen(false)}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50 transition"
                >
                  <UserRound size={15} /> My Profile
                </Link>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 transition disabled:opacity-50 cursor-pointer"
                >
                  {loggingOut ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Signing out...</span>
                    </>
                  ) : (
                    <>
                      <LogOut size={15} />
                      <span>Sign out</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">{children}</div>
        </main>
      </div>
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.15em] text-teal-700">
          {eyebrow ?? 'Teacher workspace'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</section>
}

export function Pill({
  children,
  tone = 'teal',
}: {
  children: React.ReactNode
  tone?: 'teal' | 'green' | 'amber' | 'rose' | 'blue' | 'slate'
}) {
  const colors = {
    teal: 'bg-teal-50 text-teal-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    blue: 'bg-blue-50 text-blue-700',
    slate: 'bg-slate-100 text-slate-600',
  }
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${colors[tone]}`}>{children}</span>
}

export const icons = {
  AlertTriangle,
  CheckCircle2,
  MoreHorizontal,
  Settings,
  MessageSquareWarning,
  ChevronLeft,
  ChevronRight,
}
export const modules = navGroups.flatMap((g) => g.items)