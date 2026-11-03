'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Clock3,
  FilePlus2,
  GraduationCap,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react'
import { Card, PageHeader, Pill } from '@/components/teacher-portal/shell'
import { createClient } from '@supabase/supabase-js'

interface LoggedInTeacherState {
  id: string
  emp_code: string
  name: string
}

interface TimetableItem {
  id: string
  class_grade: number
  section: string
  period_number: number
  subject: string
  room: string
  time_range: string
}

interface NoticeItem {
  id: string
  title: string
  category: string
  created_at: string
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default function DashboardPage() {
  const [teacher, setTeacher] = useState<LoggedInTeacherState | null>(null)
  const [todaySchedule, setTodaySchedule] = useState<TimetableItem[]>([])
  const [notices, setNotices] = useState<NoticeItem[]>([])
  const [stats, setStats] = useState({
    todayClassesCount: 0,
    totalSectionsCount: 0,
    totalStudents: 0,
    pendingMarking: 0,
  })
  const [loading, setLoading] = useState(true)

  // 1. Resolve logged-in teacher session from localStorage
  const resolveTeacherSession = useCallback((): LoggedInTeacherState | null => {
    if (typeof window === 'undefined') return null

    const candidateKeys = ['current_teacher', 'teacher', 'teacher_session', 'user', 'auth_teacher']
    let raw: string | null = null

    for (const key of candidateKeys) {
      const val = localStorage.getItem(key)
      if (val) {
        raw = val
        break
      }
    }

    if (!raw) return null

    try {
      const parsed = JSON.parse(raw)
      return {
        id: parsed.id || parsed.teacher_id || '',
        emp_code: parsed.emp_code || parsed.empCode || parsed.teacher_code || '',
        name: parsed.full_name || parsed.name || parsed.teacher || parsed.username || 'Faculty Member',
      }
    } catch {
      return null
    }
  }, [])

  // Helper to parse time string like "09:00 AM - 09:45 AM" into minutes from midnight
  const parseTimeRange = (timeRangeStr: string) => {
    try {
      if (!timeRangeStr || !timeRangeStr.includes('-')) return null
      const parts = timeRangeStr.split('-').map((s) => s.trim())
      const parseSingle = (tStr: string) => {
        const [time, modifier] = tStr.split(' ')
        let [hours, minutes] = time.split(':').map(Number)
        if (modifier?.toUpperCase() === 'PM' && hours < 12) hours += 12
        if (modifier?.toUpperCase() === 'AM' && hours === 12) hours = 0
        return hours * 60 + minutes
      }
      return {
        start: parseSingle(parts[0]),
        end: parseSingle(parts[1]),
      }
    } catch {
      return null
    }
  }

  // Determine if class is Completed, In Progress, or Upcoming based on current time
  const getScheduleStatus = (timeRangeStr: string) => {
    const range = parseTimeRange(timeRangeStr)
    if (!range) return 'Upcoming'

    const now = new Date()
    const nowMins = now.getHours() * 60 + now.getMinutes()

    if (nowMins > range.end) return 'Completed'
    if (nowMins >= range.start && nowMins <= range.end) return 'In Progress'
    return 'Upcoming'
  }

  // 2. Fetch and aggregate dashboard data
  const loadDashboardData = useCallback(async () => {
    setLoading(true)

    const sessionUser = resolveTeacherSession()
    setTeacher(sessionUser)

    const teacherId = sessionUser?.id || ''
    const empCode = sessionUser?.emp_code || ''

    // Day Name for today's schedule
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    const todayName = days[new Date().getDay()]

    try {
      // (A) Fetch Today's Classes from `school_timetables`
      let todayQuery = supabase
        .from('school_timetables')
        .select('id, class_grade, section, period_number, subject, room, time_range')
        .eq('day_name', todayName)

      if (teacherId && empCode) {
        todayQuery = todayQuery.or(`teacher_id.eq.${teacherId},teacher_code.ilike.${empCode}`)
      } else if (teacherId) {
        todayQuery = todayQuery.eq('teacher_id', teacherId)
      } else if (empCode) {
        todayQuery = todayQuery.ilike('teacher_code', empCode)
      }

      const { data: scheduleData } = await todayQuery.order('period_number', { ascending: true })
      const schedule = scheduleData || []
      setTodaySchedule(schedule)

      // (B) Fetch ALL classes/sections taught by this teacher across the week
      let allSectionsQuery = supabase
        .from('school_timetables')
        .select('class_grade, section')

      if (teacherId && empCode) {
        allSectionsQuery = allSectionsQuery.or(`teacher_id.eq.${teacherId},teacher_code.ilike.${empCode}`)
      } else if (teacherId) {
        allSectionsQuery = allSectionsQuery.eq('teacher_id', teacherId)
      } else if (empCode) {
        allSectionsQuery = allSectionsQuery.ilike('teacher_code', empCode)
      }

      const { data: allSectionsData } = await allSectionsQuery
      const rawSections = allSectionsData || []

      // Normalize unique classes (Grade + Section)
      const uniqueClassesMap = new Map<string, { grade: number; section: string }>()
      rawSections.forEach((item) => {
        if (item.class_grade && item.section) {
          const cleanGrade = Number(item.class_grade)
          const cleanSec = item.section.trim()
          const key = `${cleanGrade}-${cleanSec.toLowerCase()}`
          if (!uniqueClassesMap.has(key)) {
            uniqueClassesMap.set(key, {
              grade: cleanGrade,
              section: cleanSec,
            })
          }
        }
      })

      const uniqueClasses = Array.from(uniqueClassesMap.values())

      // (C) Match grade & section against students table to calculate Total Enrolled Students
      let totalStudentsCount = 0

      if (uniqueClasses.length > 0) {
        const countPromises = uniqueClasses.map(async ({ grade, section }) => {
          const cleanSection = section.trim()

          let { count, error } = await supabase
            .from('students')
            .select('id', { count: 'exact', head: true })
            .eq('grade', grade)
            .ilike('section', cleanSection)

          if (error || count === 0) {
            const fallback = await supabase
              .from('students')
              .select('id', { count: 'exact', head: true })
              .or(`grade.eq.${grade},grade.eq."${grade}"`)
              .ilike('section', `%${cleanSection}%`)

            if (!fallback.error && typeof fallback.count === 'number' && fallback.count > 0) {
              count = fallback.count
            }
          }

          return count || 0
        })

        const counts = await Promise.all(countPromises)
        totalStudentsCount = counts.reduce((acc, curr) => acc + curr, 0)
      }

      // (D) Fetch Pending Marking from `exam_grading_assignments`
      let gradingQuery = supabase
        .from('exam_grading_assignments')
        .select('total_students_enrolled, marks_uploaded_count')
        .neq('status', 'Completed')

      if (teacherId && empCode) {
        gradingQuery = gradingQuery.or(`teacher_id.eq.${teacherId},teacher_code.ilike.${empCode}`)
      } else if (teacherId) {
        gradingQuery = gradingQuery.eq('teacher_id', teacherId)
      } else if (empCode) {
        gradingQuery = gradingQuery.ilike('teacher_code', empCode)
      }

      const { data: gradingData } = await gradingQuery
      const pendingMarkingTotal = (gradingData || []).reduce((acc, curr) => {
        const enrolled = Number(curr.total_students_enrolled || 0)
        const uploaded = Number(curr.marks_uploaded_count || 0)
        const pending = enrolled - uploaded
        return acc + (pending > 0 ? pending : 0)
      }, 0)

      setStats({
        todayClassesCount: schedule.length,
        totalSectionsCount: uniqueClasses.length,
        totalStudents: totalStudentsCount,
        pendingMarking: pendingMarkingTotal,
      })

      // (E) Fetch Top 4 Teacher Notices from `notices`
      const { data: noticesData } = await supabase
        .from('notices')
        .select('id, title, category, audience, created_at')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(12)

      const relevantNotices = (noticesData || [])
        .filter((n) => {
          if (!n.audience) return true
          const aud = JSON.stringify(n.audience).toLowerCase()
          return (
            aud.includes('teacher') ||
            aud.includes('all') ||
            aud.includes('faculty') ||
            aud.includes('staff')
          )
        })
        .slice(0, 4)
        .map((n) => {
          let cat = 'General'
          if (Array.isArray(n.category) && n.category.length > 0) cat = n.category[0]
          else if (typeof n.category === 'string') cat = n.category.replace(/[{}"']/g, '')
          return {
            id: n.id,
            title: n.title,
            category: cat,
            created_at: n.created_at,
          }
        })

      setNotices(relevantNotices)
    } catch (err) {
      console.error('[Dashboard] Error fetching live data:', err)
    } finally {
      setLoading(false)
    }
  }, [resolveTeacherSession])

  useEffect(() => {
    loadDashboardData()
  }, [loadDashboardData])

  const todayFormatted = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date())

  if (loading) {
    return (
      <div className="flex min-h-[460px] flex-col items-center justify-center text-slate-400">
        <Loader2 size={36} className="animate-spin text-teal-700" />
        <p className="mt-3 text-xs font-semibold text-slate-600">Loading your faculty dashboard...</p>
        <p className="text-[11px] text-slate-400">Syncing timetable, class headcounts, and notices</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={todayFormatted}
        title={`Good morning, ${teacher?.name || 'Faculty Member'}`}
        description="Here is your teaching timetable, live student headcounts, and official circulars for today."
        action={
          <div className="flex items-center gap-2">
            <button
              onClick={loadDashboardData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-800 shadow-xs transition"
              title="Refresh dashboard records"
            >
              <RefreshCw size={14} /> Refresh
            </button>
            <Link
              href="/teacher/assignments"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 transition"
            >
              <Plus size={16} /> Create Assignment
            </Link>
          </div>
        }
      />

      {/* TOP 4 SUMMARY METRICS */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Today's Classes */}
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Today’s Classes</p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.todayClassesCount}</p>
              <p className="mt-1 text-xs text-slate-400">Across {stats.totalSectionsCount} assigned sections</p>
            </div>
            <div className="rounded-2xl bg-teal-50 p-3.5 text-teal-700">
              <CalendarDays size={22} />
            </div>
          </div>
        </Card>

        {/* Total Students Enrolled */}
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Enrolled Students</p>
              <p className="mt-2 text-3xl font-extrabold text-teal-800">{stats.totalStudents}</p>
              <p className="mt-1 text-xs text-slate-400">
                Active students in your {stats.totalSectionsCount} classes
              </p>
            </div>
            <div className="rounded-2xl bg-blue-50 p-3.5 text-blue-700">
              <Users size={22} />
            </div>
          </div>
        </Card>

        {/* Pending Marking */}
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Marking</p>
              <p className="mt-2 text-3xl font-extrabold text-amber-600">{stats.pendingMarking}</p>
              <p className="mt-1 text-xs text-slate-400">Exam papers awaiting evaluation</p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-3.5 text-amber-700">
              <FilePlus2 size={22} />
            </div>
          </div>
        </Card>

        {/* Active Faculty Code */}
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Faculty Identifier</p>
              <p className="mt-2 font-mono text-2xl font-extrabold text-slate-800">
                {teacher?.emp_code || 'FACULTY'}
              </p>
              <p className="mt-1 text-xs text-emerald-600 font-semibold flex items-center gap-1">
                <CheckCircle2 size={13} /> Active Verified Session
              </p>
            </div>
            <div className="rounded-2xl bg-violet-50 p-3.5 text-violet-700">
              <Clock3 size={22} />
            </div>
          </div>
        </Card>
      </div>

      {/* SCHEDULE & NOTICES MAIN SECTION */}
      <div className="grid gap-6 xl:grid-cols-[1.65fr_1fr]">
        
        {/* SPATIOUS & DETAILED CLASS SCHEDULE */}
        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 p-5 sm:p-6 gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex size-2 rounded-full bg-teal-600 animate-pulse" />
                <h2 className="text-base font-bold text-slate-900">Today’s Teaching Schedule</h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Chronological timeline of periods assigned to you for today
              </p>
            </div>
            <Link
              href="/teacher/syllabus"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:text-teal-900 hover:underline"
            >
              Full Weekly Timetable <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className="p-5 sm:p-6">
            {todaySchedule.length > 0 ? (
              <div className="space-y-4">
                {todaySchedule.map((cls, idx) => {
                  const scheduleStatus = getScheduleStatus(cls.time_range)

                  return (
                    <div
                      key={cls.id || idx}
                      className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs hover:border-teal-300 hover:bg-teal-50/20 hover:shadow-sm transition-all"
                    >
                      {/* Left: Timing & Period Badge */}
                      <div className="flex items-center gap-3.5 sm:w-48 shrink-0">
                        <div className="flex size-11 items-center justify-center rounded-xl bg-teal-50 border border-teal-200/70 text-teal-800 font-bold text-sm shrink-0">
                          P{cls.period_number}
                        </div>
                        <div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-teal-800">
                            <Clock size={12} /> Period {cls.period_number}
                          </span>
                          <p className="font-mono text-xs font-bold text-slate-800 mt-0.5">
                            {cls.time_range || 'Time not specified'}
                          </p>
                        </div>
                      </div>

                      {/* Middle: Grade, Section & Subject Name */}
                 <div className="flex items-center gap-2">
  <h3 className="text-base font-bold text-slate-900">
    Grade {cls.class_grade} - Section {cls.section}
  </h3>
  
  {/* Status Badge with Respective Icons */}
  {scheduleStatus === 'In Progress' ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
      <span className="size-1.5 rounded-full bg-emerald-600 animate-ping" />
      In Progress
    </span>
  ) : scheduleStatus === 'Completed' ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 border border-slate-200">
      <svg className="size-3 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
      Completed
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 border border-blue-200">
      <Clock size={12} className="text-blue-600" />
      Upcoming
    </span>
  )}
</div>

                      {/* Right: Room Badge */}
                      <div className="shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 flex items-center justify-end">
                        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs">
                          <MapPin size={14} className="text-teal-700" />
                          <span>Room {cls.room || 'TBA'}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="py-16 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                <CalendarDays size={38} className="mx-auto mb-2.5 text-slate-300" />
                <p className="text-sm font-bold text-slate-700">No Teaching Periods Today</p>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  You do not have any classes scheduled for today. You can review assignments or check student attendance records.
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* ADMINISTRATION NOTICES & CIRCULARS */}
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 p-5 sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <Bell size={17} className="text-teal-700" />
                <h2 className="text-base font-bold text-slate-900">Official Notices</h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">Latest school notices for faculty</p>
            </div>
            <Link
              href="/teacher/notifications"
              className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-900 hover:underline"
            >
              View All <ArrowRight size={13} />
            </Link>
          </div>

          <div className="p-5 sm:p-6 flex flex-col gap-3.5">
            {notices.length > 0 ? (
              notices.map((n) => (
                <div
                  key={n.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 hover:border-slate-200 hover:bg-slate-50 transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-bold text-slate-900 leading-snug">
                      {n.title}
                    </p>
                    <span className="rounded-lg bg-teal-50 border border-teal-200/80 px-2 py-0.5 text-[10px] font-bold text-teal-800 shrink-0">
                      {n.category}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] font-mono text-slate-400">
                    {new Intl.DateTimeFormat('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    }).format(new Date(n.created_at))}
                  </p>
                </div>
              ))
            ) : (
              <div className="py-14 text-center text-slate-400">
                <Bell size={32} className="mx-auto mb-2 text-slate-300" />
                <p className="text-xs font-semibold text-slate-700">No active notices found</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  You are all caught up with faculty announcements.
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* QUICK ACTIONS CARD */}
      <Card className="p-5 sm:p-6">
        <h2 className="text-sm font-bold text-slate-900">Faculty Quick Actions</h2>
        <p className="text-xs text-slate-400 mt-0.5 mb-4">
          One-click access to classroom operations and grading workflows
        </p>
        <div className="grid gap-3.5 sm:grid-cols-3">
          <Link
            href="/teacher/student-attendance"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left text-xs font-bold text-slate-800 hover:border-teal-400 hover:bg-teal-50/50 shadow-xs transition"
          >
            <div className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 shrink-0">
              <ClipboardCheck size={20} />
            </div>
            <div>
              <p className="font-bold text-slate-900">Mark Attendance</p>
              <p className="text-[11px] font-normal text-slate-400 mt-0.5">Take daily student roll call</p>
            </div>
          </Link>

          <Link
            href="/teacher/assignments"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left text-xs font-bold text-slate-800 hover:border-teal-400 hover:bg-teal-50/50 shadow-xs transition"
          >
            <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 shrink-0">
              <FilePlus2 size={20} />
            </div>
            <div>
              <p className="font-bold text-slate-900">Post Assignment</p>
              <p className="text-[11px] font-normal text-slate-400 mt-0.5">Create tasks and worksheets</p>
            </div>
          </Link>

          <Link
            href="/teacher/academics"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left text-xs font-bold text-slate-800 hover:border-teal-400 hover:bg-teal-50/50 shadow-xs transition"
          >
            <div className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700 shrink-0">
              <Upload size={20} />
            </div>
            <div>
              <p className="font-bold text-slate-900">Upload Exam Marks</p>
              <p className="text-[11px] font-normal text-slate-400 mt-0.5">Grade exam answer sheets</p>
            </div>
          </Link>
        </div>
      </Card>
    </div>
  )
}