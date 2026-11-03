'use client'

import { useMemo, useState, useEffect, useCallback } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Filter,
  Plus,
  RotateCcw,
  Search,
  X,
  Loader2,
  AlertCircle
} from 'lucide-react'
import { Card, PageHeader, Pill } from '@/components/teacher-portal/shell'
import { supabase } from '@/lib/supabase'

const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

const years = [2024, 2025, 2026, 2027]

interface LoggedInTeacher {
  id: string
  emp_code: string
  name: string
}

interface AttendanceLogItem {
  rawDate: string
  date: string
  day: string
  inTime: string
  outTime: string
  workHours: string
  status: string
  snapshotUrl?: string | null
}

export default function TeacherAttendancePage() {
  const [modal, setModal] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [teacher, setTeacher] = useState<LoggedInTeacher | null>(null)
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLogItem[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Calendar Controls
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth())
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())

  // Table Filters State
  const [filterMode, setFilterMode] = useState<'month' | 'year' | 'custom'>('month')
  const [tableMonth, setTableMonth] = useState(new Date().getMonth())
  const [tableYear, setTableYear] = useState(new Date().getFullYear())
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')

  // Resolve logged-in teacher session from localStorage
  const resolveTeacherSession = useCallback((): LoggedInTeacher | null => {
    if (typeof window === "undefined") return null;

    const candidateKeys = [
      "current_teacher",
      "teacher",
      "teacher_session",
      "user",
      "auth_teacher",
    ];

    let raw: string | null = null;
    for (const key of candidateKeys) {
      const val = localStorage.getItem(key);
      if (val) {
        raw = val;
        break;
      }
    }

    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw);
      return {
        id: parsed.id || parsed.teacher_id || "",
        emp_code: parsed.emp_code || parsed.empCode || parsed.teacher_code || "",
        name: parsed.full_name || parsed.name || parsed.teacher || parsed.username || "",
      };
    } catch {
      return null;
    }
  }, []);

  // Fetch real attendance records from Supabase with snapshot_url
  const fetchTeacherAttendance = useCallback(async (teacherId: string) => {
    try {
      setLoading(true)
      setErrorMsg(null)

      const { data, error } = await supabase
        .from('teacher_attendance')
        .select('*')
        .eq('teacher_id', teacherId)
        .order('attendance_date', { ascending: false })

      if (error) throw error

      if (data) {
        const formattedLogs: AttendanceLogItem[] = data.map((record) => {
          const rawDateStr = record.attendance_date 
          const dateObj = new Date(rawDateStr)
          
          const formattedDate = dateObj.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
          })

          const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'long' })

          let inTimeStr = '—'
          if (record.check_in) {
            const inDate = new Date(record.check_in)
            inTimeStr = isNaN(inDate.getTime()) ? record.check_in : inDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }

          let outTimeStr = '—'
          if (record.check_out) {
            const outDate = new Date(record.check_out)
            outTimeStr = isNaN(outDate.getTime()) ? record.check_out : outDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }

          return {
            rawDate: rawDateStr,
            date: formattedDate,
            day: dayName,
            inTime: inTimeStr,
            outTime: outTimeStr,
            workHours: record.working_hours || '0h 00m',
            status: record.status || 'Present',
            snapshotUrl: record.snapshot_url || null
          }
        })

        setAttendanceLogs(formattedLogs)
      }
    } catch (err: unknown) {
      console.error('Error fetching attendance:', (err as Error).message)
      setErrorMsg('Failed to load live attendance records ')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const sessionTeacher = resolveTeacherSession()
    if (sessionTeacher && sessionTeacher.id) {
      setTeacher(sessionTeacher)
      fetchTeacherAttendance(sessionTeacher.id)
    } else {
      setLoading(false)
      setErrorMsg('No active teacher session found. Please log in again.')
    }
  }, [resolveTeacherSession, fetchTeacherAttendance])

  // Calendar calculations
  const { totalDays, startDayOffset } = useMemo(() => {
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate()
    const firstDayIndex = new Date(selectedYear, selectedMonth, 1).getDay()
    const offset = firstDayIndex === 0 ? 6 : firstDayIndex - 1
    return { totalDays: daysInMonth, startDayOffset: offset }
  }, [selectedMonth, selectedYear])

  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11)
      setSelectedYear((prev) => prev - 1)
    } else {
      setSelectedMonth((prev) => prev - 1)
    }
  }

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0)
      setSelectedYear((prev) => prev + 1)
    } else {
      setSelectedMonth((prev) => prev + 1)
    }
  }

  // Filtered Table Records
  const filteredLogs = useMemo(() => {
    return attendanceLogs.filter((log) => {
      const logDate = new Date(log.rawDate)
      const logYear = logDate.getFullYear()
      const logMonth = logDate.getMonth()

      let matchesDate = false
      if (filterMode === 'month') {
        matchesDate = logYear === tableYear && logMonth === tableMonth
      } else if (filterMode === 'year') {
        matchesDate = logYear === tableYear
      } else if (filterMode === 'custom') {
        const start = startDate ? new Date(startDate) : new Date('2000-01-01')
        const end = endDate ? new Date(endDate) : new Date('2099-12-31')
        matchesDate = logDate >= start && logDate <= end
      }

      const matchesStatus = statusFilter === 'All' || log.status === statusFilter

      return matchesDate && matchesStatus
    })
  }, [attendanceLogs, filterMode, tableMonth, tableYear, startDate, endDate, statusFilter])

  // Summary counts for current filtered records & Donut chart percentages
  const summary = useMemo(() => {
    const total = filteredLogs.length
    const present = filteredLogs.filter((x) => x.status === 'Present').length
    const late = filteredLogs.filter((x) => x.status === 'Late').length
    const leave = filteredLogs.filter((x) => x.status === 'Leave' || x.status === 'Absent').length

    const presentPct = total > 0 ? (present / total) * 100 : 0
    const latePct = total > 0 ? (late / total) * 100 : 0
    const leavePct = total > 0 ? (leave / total) * 100 : 0

    return { total, present, late, leave, presentPct, latePct, leavePct }
  }, [filteredLogs])

  return (
    <>
      <PageHeader
        title={`My Attendance `}
        description="Review your attendance records and history."
        action={
          <button
            onClick={() => setModal('Regularize Attendance')}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
          >
            <Plus size={16} /> Regularize attendance
          </button>
        }
      />

      {errorMsg && (
        <div className="mb-6 flex items-center gap-2 rounded-xl bg-rose-50 p-4 text-xs font-semibold text-rose-700 border border-rose-200">
          <AlertCircle size={16} /> {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="animate-spin text-teal-700" size={36} />
        </div>
      ) : (
        <>
          {/* Top Section: Donut Chart Card & Calendar */}
          <div className="grid gap-6 xl:grid-cols-[.9fr_1.1fr]">
            
            {/* Donut Chart Summary Card */}
            <Card className="p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                  Attendance Breakdown
                </h3>

                <div className="flex flex-col sm:flex-row items-center justify-around gap-6 py-2">
                  {/* CSS Donut Chart */}
                  <div className="relative size-36 flex items-center justify-center">
                    <div 
                      className="absolute inset-0 rounded-full shadow-inner"
                      style={{
                        background: summary.total === 0 
                          ? '#e2e8f0' 
                          : `conic-gradient(
                              #10b981 0% ${summary.presentPct}%, 
                              #f59e0b ${summary.presentPct}% ${summary.presentPct + summary.latePct}%, 
                              #f43f5e ${summary.presentPct + summary.latePct}% 100%
                            )`
                      }}
                    />
                    <div className="absolute size-24 bg-white rounded-full flex flex-col items-center justify-center shadow-xs">
                      <span className="text-2xl font-black text-slate-900">{summary.total}</span>
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Total Logs</span>
                    </div>
                  </div>

                  {/* Legend / Breakdown Stats */}
                  <div className="space-y-2 text-xs w-full sm:w-auto">
                    <div className="flex items-center justify-between sm:justify-start gap-4">
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <span className="size-3 rounded-full bg-emerald-500" /> Present
                      </span>
                      <span className="font-mono font-bold text-slate-900">{summary.present}</span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-start gap-4">
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <span className="size-3 rounded-full bg-amber-500" /> Late
                      </span>
                      <span className="font-mono font-bold text-slate-900">{summary.late}</span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-start gap-4">
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <span className="size-3 rounded-full bg-rose-500" /> Leave/Absent
                      </span>
                      <span className="font-mono font-bold text-slate-900">{summary.leave}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 rounded-2xl bg-slate-50 border border-slate-100 p-3 text-center">
                <p className="text-[11px] text-slate-500 font-medium">
                  Biometric gate synchronization active in real-time.
                </p>
              </div>
            </Card>

            {/* Dynamic Month Calendar */}
            <Card className="p-6">
              <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
                  >
                    {months.map((m, idx) => (
                      <option key={m} value={idx}>
                        {m}
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
                    <button
                      onClick={handlePrevMonth}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                      title="Previous month"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      onClick={handleNextMonth}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                      title="Next month"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-emerald-500" /> Present
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-amber-500" /> Late
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-rose-500" /> Absent/Leave
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-7 gap-2 text-center text-xs">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                  <p key={day} className="py-1 font-semibold text-slate-400">
                    {day}
                  </p>
                ))}

                {Array.from({ length: startDayOffset }).map((_, i) => (
                  <div key={`offset-${i}`} className="py-2.5 opacity-0" />
                ))}

                {Array.from({ length: totalDays }, (_, i) => {
                  const dayNum = i + 1
                  const formattedDayStr = String(dayNum).padStart(2, '0')
                  const formattedMonthStr = String(selectedMonth + 1).padStart(2, '0')
                  const currentFullDateStr = `${selectedYear}-${formattedMonthStr}-${formattedDayStr}`

                  const matchedLog = attendanceLogs.find(l => l.rawDate === currentFullDateStr)
                  const isToday = new Date().toISOString().split('T')[0] === currentFullDateStr
                  const isWeekend = (startDayOffset + i) % 7 === 5 || (startDayOffset + i) % 7 === 6

                  let badgeColor = 'bg-slate-100 text-slate-400'
                  if (isWeekend) {
                    badgeColor = 'bg-slate-100 text-slate-400'
                  } else if (matchedLog) {
                    if (matchedLog.status === 'Present') badgeColor = 'bg-emerald-50 text-emerald-700 font-bold'
                    else if (matchedLog.status === 'Late') badgeColor = 'bg-amber-50 text-amber-700 font-bold'
                    else if (matchedLog.status === 'Leave' || matchedLog.status === 'Absent') badgeColor = 'bg-rose-50 text-rose-700 font-bold'
                  } else {
                    badgeColor = 'bg-slate-50 text-slate-400'
                  }

                  return (
                    <div
                      key={dayNum}
                      className={`rounded-xl py-2.5 text-xs font-semibold transition ${
                        isToday
                          ? 'bg-teal-700 text-white shadow-sm ring-2 ring-teal-700 ring-offset-2'
                          : badgeColor
                      }`}
                    >
                      {dayNum}
                    </div>
                  )
                })}
              </div>
            </Card>
          </div>

          {/* Attendance History Section with Detailed Filters */}
          <Card className="mt-6">
            <div className="border-b border-slate-100 p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-800">
                    Attendance History & Log
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Live records fetched for {teacher?.name || 'Logged-in Teacher'}.
                  </p>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-slate-50 p-3.5">
                <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setFilterMode('month')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      filterMode === 'month' ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode('year')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      filterMode === 'year' ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Yearly
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode('custom')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      filterMode === 'custom' ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Custom Range
                  </button>
                </div>

                {filterMode === 'month' && (
                  <div className="flex items-center gap-2">
                    <select
                      value={tableMonth}
                      onChange={(e) => setTableMonth(Number(e.target.value))}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
                    >
                      {months.map((m, idx) => (
                        <option key={m} value={idx}>
                          {m}
                        </option>
                      ))}
                    </select>

                    <select
                      value={tableYear}
                      onChange={(e) => setTableYear(Number(e.target.value))}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
                    >
                      {years.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {filterMode === 'year' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">Year:</span>
                    <select
                      value={tableYear}
                      onChange={(e) => setTableYear(Number(e.target.value))}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
                    >
                      {years.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {filterMode === 'custom' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1">
                      <span className="text-[11px] font-medium text-slate-400">From</span>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="text-xs font-semibold text-slate-700 outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1">
                      <span className="text-[11px] font-medium text-slate-400">To</span>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="text-xs font-semibold text-slate-700 outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="ml-auto flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">Status:</span>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Present">Present</option>
                    <option value="Late">Late</option>
                    <option value="Leave">Leave</option>
                  </select>

                  <button
                    type="button"
                    title="Reset filters"
                    onClick={() => {
                      setFilterMode('month')
                      setTableMonth(new Date().getMonth())
                      setTableYear(new Date().getFullYear())
                      setStartDate('')
                      setEndDate('')
                      setStatusFilter('All')
                    }}
                    className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-100"
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* Attendance Records Table with Snapshot Image */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Snapshot</th>
                    <th className="px-5 py-3.5 font-medium">Date</th>
                    <th className="px-5 py-3.5 font-medium">Day</th>
                    <th className="px-5 py-3.5 font-medium">First In (Punch In)</th>
                    <th className="px-5 py-3.5 font-medium">Last Out (Punch Out)</th>
                    <th className="px-5 py-3.5 font-medium">Working Hours</th>
                    <th className="px-5 py-3.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.length > 0 ? (
                    filteredLogs.map((log) => (
                      <tr key={log.rawDate} className="hover:bg-slate-50/60 transition">
                        <td className="px-5 py-4">
                          {log.snapshotUrl ? (
                            <img 
                              src={log.snapshotUrl} 
                              alt="Attendance Snapshot" 
                              className="size-10 rounded-xl object-cover border border-slate-200 shadow-xs" 
                            />
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4 font-semibold text-slate-800">
                          {log.date}
                        </td>
                        <td className="px-5 py-4 text-slate-500">{log.day}</td>
                        <td className="px-5 py-4 font-mono text-slate-700">{log.inTime}</td>
                        <td className="px-5 py-4 font-mono text-slate-700">{log.outTime}</td>
                        <td className="px-5 py-4 font-medium text-slate-600">{log.workHours}</td>
                        <td className="px-5 py-4">
                          <Pill
                            tone={
                              log.status === 'Present'
                                ? 'green'
                                : log.status === 'Late'
                                ? 'amber'
                                : log.status === 'Leave' || log.status === 'Absent'
                                ? 'rose'
                                : 'slate'
                            }
                          >
                            {log.status}
                          </Pill>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        <p className="font-medium">No attendance logs found </p>
                       
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Regularize Modal */}
      {modal && (
        <Modal title={modal} onClose={() => setModal(null)}>
          <div className="flex flex-col gap-4">
            <label className="text-xs font-semibold text-slate-600">
              Date / Incident
              <input
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-teal-500"
                placeholder="Select date or shift"
                defaultValue={new Date().toISOString().split('T')[0]}
              />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Discrepancy reason
              <textarea
                className="mt-2 min-h-24 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-teal-500"
                placeholder="Explain the punch missing or delay reason"
              />
            </label>
            <button
              onClick={() => {
                alert('Regularization request submitted successfully.')
                setModal(null)
              }}
              className="rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Submit request
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-semibold text-slate-800">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-50"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}