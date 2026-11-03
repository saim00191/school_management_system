'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import {
  GraduationCap,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  BookOpen,
  Lock,
  Edit3,
  RefreshCw,
  Loader2,
  Save,
  X,
  Award,
  Check,
  UserCheck,
  TrendingUp,
  FileCheck2,
  ExternalLink
} from 'lucide-react'
import { PageHeader, Card, Pill } from '@/components/teacher-portal/shell'

export interface AssignedGradingDuty {
  id: string
  exam_title: string
  exam_type: string
  academic_session: string
  grade: number
  section: string
  subject_name: string
  teacher_id: string | null
  teacher_code: string | null
  teacher_name: string
  total_marks: number
  passing_marks: number
  total_students_enrolled: number
  marks_uploaded_count: number
  submission_deadline: string
  instructions: string | null
  answer_key_url: string | null
  status: 'Pending' | 'In Progress' | 'Submitted' | 'Approved'
  is_locked: boolean
  created_at: string
}

export interface StudentMarkRow {
  id: string
  student_id: string
  roll_number: string
  student_name: string
  obtained_marks: number | string | null
  is_absent: boolean
  remarks: string | null
}

interface LoggedInTeacherState {
  id: string
  emp_code: string
  name: string
}

type MarksRecordMap = Record<string, { obtained_marks: number | null; is_absent: boolean; remarks: string | null }>;

// ✅ DatabaseAssignmentRow ko AssignedGradingDuty bana dein taaki properties match ho jayein
type DatabaseAssignmentRow = AssignedGradingDuty;

interface DatabaseStudentExamMarkRow {
  id: string;
  exam_title: string;
  student_id: string;
  roll_number: string;
  student_name: string;
  marks_data?: MarksRecordMap;
  [key: string]: unknown;
}

interface DatabaseStudentRow {
  id?: string | number;
  roll_no?: string | number;
  name?: string | null;
  full_name?: string | null;
  grade?: string | number | null;
  section?: string | null;
  [key: string]: unknown;
}

export default function TeacherAcademicsPage() {
  const [duties, setDuties] = useState<AssignedGradingDuty[]>([])
  const [loading, setLoading] = useState(true)
  const [teacherSession, setTeacherSession] = useState<LoggedInTeacherState | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('All')

  // Marks Entry Sheet State
  const [activeDuty, setActiveDuty] = useState<AssignedGradingDuty | null>(null)
  const [studentsMarks, setStudentsMarks] = useState<StudentMarkRow[]>([])
  const [loadingMarksSheet, setLoadingMarksSheet] = useState(false)
  const [savingMarks, setSavingMarks] = useState(false)

  // 1. Resolve logged-in faculty session from localStorage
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
        name: parsed.full_name || parsed.name || parsed.teacher || parsed.username || '',
      }
    } catch {
      return null
    }
  }, [])

  // 2. Fetch Assigned Exam Duties for this logged-in teacher
  // 2. Fetch Assigned Exam Duties for this logged-in teacher
  const fetchTeacherDuties = useCallback(async (activeTeacher: LoggedInTeacherState) => {
    setLoading(true)
    setErrorMessage(null)

    try {
      const { data, error } = await supabase
        .from('exam_grading_assignments')
        .select('*')
        .order('submission_deadline', { ascending: true })

      if (error) throw error

      const empTarget = (activeTeacher.emp_code || '').toLowerCase().trim()
      const nameTarget = (activeTeacher.name || '').toLowerCase().trim()
      const firstName = nameTarget.split(' ')[0]

      // ✅ Fixed casting using unknown first if needed, or direct type matching
      const rawRows = (data || []) as unknown as AssignedGradingDuty[]

      const matchedDuties: AssignedGradingDuty[] = rawRows.filter((d) => {
        const rowCode = String(d.teacher_code || '').toLowerCase().trim()
        const rowId = String(d.teacher_id || '').toLowerCase().trim()
        const rowName = String(d.teacher_name || '').toLowerCase().trim()

        const codeMatch = empTarget ? rowCode.includes(empTarget) || rowId.includes(empTarget) : false
        const nameMatch = nameTarget
          ? rowName.includes(nameTarget) || nameTarget.includes(rowName) || (firstName && rowName.includes(firstName))
          : false

        return codeMatch || nameMatch
      })

      setDuties(matchedDuties)
    } catch (err: unknown) {
      const errObj = err as Error
      setErrorMessage(`Failed to load evaluation tasks: ${errObj.message}`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const active = resolveTeacherSession()
    setTeacherSession(active)
    if (active) {
      fetchTeacherDuties(active)
    } else {
      setLoading(false)
      setErrorMessage('No active teacher session found. Please sign in.')
    }
  }, [resolveTeacherSession, fetchTeacherDuties])

// 3. Open Marks Entry Modal & Fetch/Initialize Student Sheet (Fixed for JSONB)
 const handleOpenMarksEntry = async (duty: AssignedGradingDuty) => {
    setActiveDuty(duty)
    setLoadingMarksSheet(true)

    try {
      // A. Fetch existing rows from student_exam_marks using 'exam_title' instead of 'grading_assignment_id'
      const { data: existingMarks, error: fetchErr } = await supabase
        .from('student_exam_marks')
        .select('*')
        .eq('exam_title', duty.exam_title) // ✅ FIXED
        .order('roll_number', { ascending: true })

      if (fetchErr) {
        console.error("Fetch Error:", fetchErr);
        throw fetchErr;
      }

      const typedExistingMarks = (existingMarks || []) as DatabaseStudentExamMarkRow[]

      if (typedExistingMarks && typedExistingMarks.length > 0) {
        setStudentsMarks(
          typedExistingMarks.map((m) => {
            // ✅ Extract JSONB data for the specific subject
            const marksMap = m.marks_data || {}
            const subData = marksMap[duty.subject_name] || { obtained_marks: null, is_absent: false, remarks: '' }
            
            return {
              id: m.id,
              student_id: m.student_id,
              roll_number: m.roll_number,
              student_name: m.student_name,
              obtained_marks: subData.obtained_marks !== null ? subData.obtained_marks : '',
              is_absent: Boolean(subData.is_absent),
              remarks: subData.remarks || '',
              raw_marks_data: marksMap
            }
          })
        )
      } else {
        // B. Fallback: If no rows initialized, pull from students table
        const { data: allStudents, error: studentErr } = await supabase
          .from('students')
          .select('id, roll_no, name, full_name, grade, section')
          
        if (studentErr) throw studentErr

        const studentRows = (allStudents || []) as DatabaseStudentRow[]

        const filtered = studentRows.filter((st) => {
          const numG = parseInt(String(st.grade || '').replace(/\D/g, ''), 10)
          const cleanSec = String(st.section || '').trim().toUpperCase()
          return numG === duty.grade && cleanSec === duty.section.trim().toUpperCase()
        })

        if (filtered.length > 0) {
          // ✅ FIXED: Using JSONB structure for initialization
          const initializedRows = filtered.map((st) => ({
            exam_title: duty.exam_title, 
            student_id: String(st.id || st.roll_no),
            roll_number: String(st.roll_no || 'N/A'),
            student_name: String(st.full_name || st.name || 'Student'),
            marks_data: {
              [duty.subject_name]: { obtained_marks: null, is_absent: false, remarks: null }
            }
          }))

          // ✅ FIXED: Used 'upsert' to avoid 400 Bad Request if row already exists
          const { error: upsertErr } = await supabase
            .from('student_exam_marks')
            .upsert(initializedRows, { onConflict: 'student_id,exam_title' })

          if (upsertErr) {
            console.error("Fallback Upsert Error:", upsertErr)
            throw upsertErr
          }

          // ✅ Re-fetch for exact DB state
          const { data: freshMarks } = await supabase
            .from('student_exam_marks')
            .select('*')
            .eq('exam_title', duty.exam_title)
            .order('roll_number', { ascending: true })

          const typedFreshMarks = (freshMarks || []) as DatabaseStudentExamMarkRow[]

          setStudentsMarks(
            typedFreshMarks.map((m) => {
              const marksMap = m.marks_data || {}
              const subData = marksMap[duty.subject_name] || { obtained_marks: null, is_absent: false, remarks: '' }
              return {
                id: m.id,
                student_id: m.student_id,
                roll_number: m.roll_number,
                student_name: m.student_name,
                obtained_marks: subData.obtained_marks !== null ? subData.obtained_marks : '',
                is_absent: Boolean(subData.is_absent),
                remarks: subData.remarks || '',
                raw_marks_data: marksMap
              }
            })
          )
        } else {
          setStudentsMarks([])
        }
      }
    } catch (err: unknown) {
      const errObj = err as Error
      console.error("Modal Opening Error:", errObj)
      alert(`Could not open marks sheet: ${errObj.message || JSON.stringify(errObj)}`)
    } finally {
      setLoadingMarksSheet(false)
    }
  }

  // 4. Update row in memory
  const handleMarkChange = (index: number, value: string) => {
    if (!activeDuty) return
    const numeric = value === '' ? '' : Number(value)
    if (numeric !== '' && (numeric < 0 || numeric > activeDuty.total_marks)) {
      return // Disallow exceeding total_marks
    }

    setStudentsMarks((prev) => {
      const copy = [...prev]
      copy[index] = { ...copy[index], obtained_marks: numeric, is_absent: false }
      return copy
    })
  }

  const handleToggleAbsent = (index: number) => {
    setStudentsMarks((prev) => {
      const copy = [...prev]
      const wasAbsent = copy[index].is_absent
      copy[index] = {
        ...copy[index],
        is_absent: !wasAbsent,
        obtained_marks: !wasAbsent ? 0 : '',
      }
      return copy
    })
  }

  const handleRemarksChange = (index: number, text: string) => {
    setStudentsMarks((prev) => {
      const copy = [...prev]
      copy[index] = { ...copy[index], remarks: text }
      return copy
    })
  }

// 5. Save all marks to Supabase & sync duty progress (FIXED FOR JSONB)
  const handleSaveMarksSheet = async (markAsSubmitted: boolean = false) => {
    if (!activeDuty) return
    setSavingMarks(true)

    try {
      let uploadedCount = 0

      // Update student marks in JSONB structure
      for (const row of studentsMarks) {
        const hasScore = row.obtained_marks !== '' && row.obtained_marks !== null
        if (hasScore || row.is_absent) {
          uploadedCount++
        }

        const currentRawData = (row as StudentMarkRow & { raw_marks_data?: MarksRecordMap }).raw_marks_data || {}

        // ✅ Purane marks ko mehfooz rakh kar naye subject ke marks JSON mein update karein
        const updatedMarksData = {
          ...currentRawData,
          [activeDuty.subject_name]: {
            obtained_marks: row.is_absent ? 0 : hasScore ? Number(row.obtained_marks) : null,
            is_absent: row.is_absent,
            remarks: row.remarks?.trim() || null
          }
        }

        // ✅ Sahi JSONB format mein DB update
        const { error: updateErr } = await supabase
          .from('student_exam_marks')
          .update({
            marks_data: updatedMarksData,
            updated_at: new Date().toISOString(),
          })
          .eq('id', row.id)

        if (updateErr) {
            console.error(`Failed to update row ${row.id}:`, updateErr)
            throw updateErr
        }
      }

      // Determine updated status
      let newStatus: AssignedGradingDuty['status'] = 'In Progress'
      if (uploadedCount === 0) {
        newStatus = 'Pending'
      } else if (markAsSubmitted || uploadedCount === studentsMarks.length) {
        newStatus = 'Submitted'
      }

      // Update parent duty progress in exam_grading_assignments
      await supabase
        .from('exam_grading_assignments')
        .update({
          marks_uploaded_count: uploadedCount,
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', activeDuty.id)

      // State updates
      setDuties((prev) =>
        prev.map((d) =>
          d.id === activeDuty.id
            ? { ...d, marks_uploaded_count: uploadedCount, status: newStatus }
            : d
        )
      )

      setActiveDuty(null)
      setNotification({
        type: 'success',
        message: `Evaluation records successfully saved (${uploadedCount}/${studentsMarks.length} marked). Status: ${newStatus}`,
      })
    } catch (err: unknown) {
      const errObj = err as Error
      console.error("Save Marks Error:", errObj)
      setNotification({ type: 'error', message: `Failed to save marks: ${errObj.message || JSON.stringify(errObj)}` })
    } finally {
      setSavingMarks(false)
      setTimeout(() => setNotification(null), 4000)
    }
  }
  // Live Sheet Calculations
  const sheetStats = useMemo(() => {
    if (!activeDuty || studentsMarks.length === 0) {
      return { marked: 0, passed: 0, failed: 0, average: '0' }
    }

    const markedRows = studentsMarks.filter((s) => s.obtained_marks !== '' && s.obtained_marks !== null)
    const marked = markedRows.length
    const passingScore = activeDuty.passing_marks
    const passed = markedRows.filter((s) => !s.is_absent && Number(s.obtained_marks) >= passingScore).length
    const failed = markedRows.filter((s) => s.is_absent || Number(s.obtained_marks) < passingScore).length
    const totalScore = markedRows.reduce((acc, curr) => acc + Number(curr.obtained_marks || 0), 0)
    const average = marked > 0 ? (totalScore / marked).toFixed(1) : '0'

    return { marked, passed, failed, average }
  }, [activeDuty, studentsMarks])

  // Filtered Duties
  const filteredDuties = useMemo(() => {
    return duties.filter((d) => {
      const query = searchQuery.toLowerCase()
      const matchesSearch =
        d.exam_title.toLowerCase().includes(query) ||
        d.subject_name.toLowerCase().includes(query) ||
        `Grade ${d.grade}-${d.section}`.toLowerCase().includes(query)

      const matchesStatus = statusFilter === 'All' ? true : d.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [duties, searchQuery, statusFilter])

  // Overview metrics
  const dutyMetrics = useMemo(() => {
    const total = duties.length
    const pending = duties.filter((d) => d.status === 'Pending').length
    const completed = duties.filter((d) => d.status === 'Submitted' || d.status === 'Approved').length
    const approved = duties.filter((d) => d.status === 'Approved' || d.is_locked).length
    return { total, pending, completed, approved }
  }, [duties])

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <PageHeader
        eyebrow="Faculty Portal"
        title="Assigned Exam Evaluations & Marks Upload"
        description="Review assigned examination papers, input student marks, record attendance, and submit completed mark sheets for admin audit."
        action={
          <button
            onClick={() => teacherSession && fetchTeacherDuties(teacherSession)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-xs hover:border-teal-300 hover:text-teal-700 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-teal-700' : ''} />
            <span>Sync Duties</span>
          </button>
        }
      />

      {/* Notifications */}
      {notification && (
        <div
          className={`flex items-center justify-between p-3.5 rounded-xl text-xs font-semibold border ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-3">
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          <span className="flex-1">{errorMessage}</span>
          {teacherSession && (
            <button
              onClick={() => fetchTeacherDuties(teacherSession)}
              className="px-2.5 py-1 bg-white border border-rose-300 rounded-lg text-rose-700 hover:bg-rose-100 font-semibold cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-800">
            <BookOpen size={20} />
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Assigned Duties</span>
            <span className="text-xl font-black text-slate-900">{dutyMetrics.total} Papers</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-800">
            <Clock size={20} />
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Pending Checking</span>
            <span className="text-xl font-black text-slate-900">{dutyMetrics.pending} Tasks</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200/80 flex items-center justify-center text-indigo-800">
            <FileCheck2 size={20} />
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Submitted Sheets</span>
            <span className="text-xl font-black text-slate-900">{dutyMetrics.completed} Completed</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-800">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Approved Results</span>
            <span className="text-xl font-black text-slate-900">{dutyMetrics.approved} Locked</span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-2.5 text-slate-400" size={16} />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by exam name, subject, or class..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-teal-500 shadow-2xs"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {(['All', 'Pending', 'In Progress', 'Submitted', 'Approved'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                statusFilter === tab
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Assigned Duties Cards / Grid */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center text-slate-400 bg-white rounded-3xl border border-slate-200">
          <Loader2 className="w-8 h-8 animate-spin text-teal-700 mb-2" />
          <p className="text-xs font-semibold text-slate-600">Loading your evaluation duties...</p>
        </div>
      ) : filteredDuties.length === 0 ? (
        <div className="py-20 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 p-6">
          <GraduationCap className="w-12 h-12 stroke-[1.2] mx-auto mb-2 text-slate-300" />
          <h3 className="text-base font-bold text-slate-800">No Assessment Duties Allocated</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            You do not currently have any pending exam evaluation or paper checking tasks assigned by administration.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredDuties.map((duty) => {
            const total = duty.total_students_enrolled || 0
            const uploaded = duty.marks_uploaded_count || 0
            const percent = total > 0 ? Math.round((uploaded / total) * 100) : 0
            const isLocked = duty.is_locked || duty.status === 'Approved'

            return (
              <Card key={duty.id} className="p-5 flex flex-col justify-between hover:border-teal-300 transition shadow-xs">
                <div>
                  {/* Top Badges */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-teal-100 text-teal-900 border border-teal-200">
                        Grade {duty.grade}-{duty.section}
                      </span>
                      <span className="px-2 py-0.5 rounded-md font-semibold text-[10px] bg-slate-100 text-slate-700">
                        {duty.exam_type}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isLocked
                          ? 'bg-slate-100 text-slate-700 border border-slate-200'
                          : duty.status === 'Submitted'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : duty.status === 'In Progress'
                          ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                          : 'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {duty.is_locked ? <Lock size={10} /> : null}
                      {duty.is_locked ? 'Locked' : duty.status}
                    </span>
                  </div>

                  {/* Title & Subject */}
                  <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                    {duty.subject_name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">{duty.exam_title}</p>

                  {/* Instructions */}
                  {duty.instructions && (
                    <div className="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                      <strong className="text-slate-800 font-semibold block mb-0.5">Admin Guidelines:</strong>
                      {duty.instructions}
                    </div>
                  )}

                  {/* Solution Key Link if available */}
                  {duty.answer_key_url && (
                    <div className="mt-2.5">
                      <a
                        href={duty.answer_key_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:underline"
                      >
                        <FileCheck2 size={13} /> View Solution Rubric (PDF) <ExternalLink size={10} />
                      </a>
                    </div>
                  )}

                  {/* Marks & Deadline Strip */}
                  <div className="mt-4 flex items-center justify-between text-xs border-t border-slate-100 pt-3">
                    <span className="flex items-center gap-1.5 font-bold text-rose-700">
                      <Calendar size={13} className="text-rose-600" />
                      Due: {duty.submission_deadline}
                    </span>
                    <span className="font-extrabold text-slate-800">
                      Max: {duty.total_marks}M <span className="font-normal text-slate-400">· Pass: {duty.passing_marks}M</span>
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] mb-1 font-semibold text-slate-600">
                      <span>Evaluated Copies</span>
                      <span className="text-teal-900 font-extrabold">{uploaded} / {total} ({percent}%)</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          percent === 100 ? 'bg-emerald-600' : 'bg-teal-600'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Card Action */}
                <div className="mt-5 pt-3.5 border-t border-slate-100">
                  <button
                    onClick={() => handleOpenMarksEntry(duty)}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
                      isLocked
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {isLocked ? <Lock size={14} /> : <Edit3 size={14} />}
                    <span>{isLocked ? 'View Final Mark Sheet (Locked)' : 'Enter / Update Student Marks'}</span>
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* ========================================================
          FULL STUDENT MARKS ENTRY MODAL (CLASS-WISE)
          ======================================================== */}
      {activeDuty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-5xl rounded-3xl bg-white p-6 shadow-2xl max-h-[94vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-4 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-100 text-teal-800">
                    Grade {activeDuty.grade}-{activeDuty.section}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                    {activeDuty.subject_name}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900">
                    Total: {activeDuty.total_marks} Marks &bull; Pass: {activeDuty.passing_marks} Marks
                  </span>
                </div>
                <h2 className="text-lg font-extrabold text-slate-900 leading-snug">
                  {activeDuty.exam_title} — Evaluation Sheet
                </h2>
                <p className="text-xs text-slate-400">
                  Input score obtained by each student out of {activeDuty.total_marks}. Toggle &quot;Absent&quot; for non-attending candidates.
                </p>
              </div>

              <button
                onClick={() => setActiveDuty(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Live Evaluation KPI Metrics */}
            <div className="grid grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 mb-4 text-xs">
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-semibold">Total Marked</span>
                <strong className="text-base font-extrabold text-slate-900">
                  {sheetStats.marked} / {studentsMarks.length}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-semibold">Passing Candidates</span>
                <strong className="text-base font-extrabold text-emerald-700">{sheetStats.passed}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-semibold">Failing Candidates</span>
                <strong className="text-base font-extrabold text-rose-700">{sheetStats.failed}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-semibold">Class Average</span>
                <strong className="text-base font-extrabold text-teal-800">
                  {sheetStats.average} / {activeDuty.total_marks}
                </strong>
              </div>
            </div>

            {/* Student Marks Interactive Table */}
            {loadingMarksSheet ? (
              <div className="py-20 text-center text-slate-400">
                <Loader2 className="w-7 h-7 animate-spin text-teal-700 mx-auto mb-2" />
                <span className="text-xs font-semibold">Loading enrolled students roster...</span>
              </div>
            ) : studentsMarks.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs">
                No students enrolled in Grade {activeDuty.grade}-{activeDuty.section}.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 mb-4">
                <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100/70 text-[11px] font-bold text-slate-600">
                      <th className="py-3 px-3.5 w-20">Roll No</th>
                      <th className="py-3 px-3.5">Student Name</th>
                      <th className="py-3 px-3.5 w-28 text-center">Attendance</th>
                      <th className="py-3 px-3.5 w-36">Marks Obtained</th>
                      <th className="py-3 px-3.5 w-28">Result Status</th>
                      <th className="py-3 px-3.5">Teacher Remarks / Feedback</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentsMarks.map((row, idx) => {
                      const hasMark = row.obtained_marks !== '' && row.obtained_marks !== null
                      const isPass = hasMark && !row.is_absent && Number(row.obtained_marks) >= activeDuty.passing_marks
                      const isLocked = activeDuty.is_locked || activeDuty.status === 'Approved'

                      return (
                        <tr key={row.id} className="hover:bg-slate-50/60 transition">
                          {/* Roll Number */}
                          <td className="py-2.5 px-3.5 font-mono font-bold text-slate-700">
                            {row.roll_number}
                          </td>

                          {/* Student Name */}
                          <td className="py-2.5 px-3.5 font-semibold text-slate-900">
                            {row.student_name}
                          </td>

                          {/* Absent Toggle Button */}
                          <td className="py-2.5 px-3.5 text-center">
                            <button
                              type="button"
                              disabled={isLocked}
                              onClick={() => handleToggleAbsent(idx)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase transition cursor-pointer disabled:opacity-50 ${
                                row.is_absent
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              {row.is_absent ? 'Absent' : 'Present'}
                            </button>
                          </td>

                          {/* Obtained Marks Column */}
                          <td className="py-2.5 px-3.5">
                            {row.is_absent ? (
                              <span className="text-rose-600 font-bold font-mono text-xs">0 (Absent)</span>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  max={activeDuty.total_marks}
                                  disabled={isLocked || row.is_absent}
                                  value={row.obtained_marks === null ? '' : row.obtained_marks}
                                  onChange={(e) => handleMarkChange(idx, e.target.value)}
                                  placeholder="0"
                                  className="w-20 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-center font-bold text-xs outline-none focus:border-teal-500 disabled:bg-slate-100 font-mono"
                                />
                                <span className="text-slate-400 font-semibold text-[11px]">
                                  / {activeDuty.total_marks}
                                </span>
                              </div>
                            )}
                          </td>

                          {/* Pass/Fail Status */}
                          <td className="py-2.5 px-3.5">
                            {row.is_absent ? (
                              <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-rose-100 text-rose-800">
                                Absent
                              </span>
                            ) : hasMark ? (
                              <span
                                className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                                  isPass
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : 'bg-rose-100 text-rose-800 border border-rose-200'
                                }`}
                              >
                                {isPass ? 'Passed' : 'Failed'}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">Unmarked</span>
                            )}
                          </td>

                          {/* Remarks */}
                          <td className="py-2.5 px-3.5">
                            <input
                              type="text"
                              disabled={isLocked}
                              value={row.remarks || ''}
                              onChange={(e) => handleRemarksChange(idx, e.target.value)}
                              placeholder="e.g. Good analytical presentation, work on question 3..."
                              className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-teal-500 disabled:bg-slate-100"
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Modal Bottom Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-100 pt-4 text-xs">
              <span className="text-slate-400">
                {activeDuty.is_locked
                  ? '🔒 Mark sheet has been approved and locked by administration.'
                  : '💡 You can save draft at any time and finalize submission once all copies are evaluated.'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveDuty(null)}
                  className="rounded-xl px-4 py-2.5 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>

                {!activeDuty.is_locked && activeDuty.status !== 'Approved' && (
                  <>
                    <button
                      type="button"
                      disabled={savingMarks}
                      onClick={() => handleSaveMarksSheet(false)}
                      className="rounded-xl border border-teal-300 bg-teal-50 px-4 py-2.5 font-bold text-teal-800 hover:bg-teal-100 cursor-pointer disabled:opacity-50"
                    >
                      Save Progress (Draft)
                    </button>
                    <button
                      type="button"
                      disabled={savingMarks}
                      onClick={() => handleSaveMarksSheet(true)}
                      className="rounded-xl bg-teal-700 px-5 py-2.5 font-bold text-white shadow-sm hover:bg-teal-800 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {savingMarks ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                      Submit Mark Sheet to Admin
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}