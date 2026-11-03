'use client'

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import {
  GraduationCap,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  Search,
  BookOpen,
  UserCheck,
  Lock,
  Unlock,
  Eye,
  Trash2,
  RefreshCw,
  Loader2,
  UploadCloud,
  FileText,
  X,
  Layers,
  Award,
  ChevronRight,
  TrendingUp
} from 'lucide-react'

export interface ExamGradingTask {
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

export interface StudentMarkEntry {
  id: string
  grading_assignment_id?: string
  student_id: string
  roll_number: string
  student_name: string
  obtained_marks: number | null
  is_absent: boolean
  remarks: string | null
}

interface TimetableTeacherLookup {
  grade: number
  section: string
  subject: string
  teacher_id: string | null
  teacher_code: string | null
  teacher_name: string
}

interface DatabaseTimetableRow {
  class_grade?: number | string | null
  section?: string | null
  subject?: string | null
  teacher_id?: string | null
  teacher_code?: string | null
  teacher_name?: string | null
}

interface DatabaseStudentRow {
  id: string | number
  roll_no?: string | null
  name?: string | null
  full_name?: string | null
  grade?: number | string | null
  section?: string | null
}

interface DatabaseMarkRow {
  id: string
  student_id: string
  roll_number: string
  student_name: string
  marks_data?: Record<string, { obtained_marks: number | null; is_absent: boolean; remarks: string | null }> | null
}

export default function AdminAcademicsExamsPage() {
  const [tasks, setTasks] = useState<ExamGradingTask[]>([])
  const [timetableRecords, setTimetableRecords] = useState<TimetableTeacherLookup[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // Filters & Tabs
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('All')
  const [gradeFilter, setGradeFilter] = useState<string>('All')

  // Modals state
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false)
  const [reviewingTask, setReviewingTask] = useState<ExamGradingTask | null>(null)
  const [studentMarksList, setStudentMarksList] = useState<StudentMarkEntry[]>([])
  const [loadingStudentMarks, setLoadingStudentMarks] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Assign Form State
  const [formExamTitle, setFormExamTitle] = useState('Midterm Examinations 2026')
  const [formExamType, setFormExamType] = useState('Midterm')
  const [formGrade, setFormGrade] = useState<number>(1)
  const [formSection, setFormSection] = useState<string>('A')
  const [formTotalMarks, setFormTotalMarks] = useState<number>(100)
  const [formPassingMarks, setFormPassingMarks] = useState<number>(40)
  const [formDeadline, setFormDeadline] = useState<string>('')
  const [formInstructions, setFormInstructions] = useState<string>('')
  const [formFile, setFormFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // 1. Fetch live assignments and timetable mapping
  const loadExamTasksAndTimetable = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)

    try {
      // A. Load Exam Grading Tasks
      const { data: dbTasks, error: tasksErr } = await supabase
        .from('exam_grading_assignments')
        .select('*')
        .order('created_at', { ascending: false })

      if (tasksErr) throw tasksErr
      setTasks(dbTasks || [])

      const { data: dbTimetable, error: ttErr } = await supabase
        .from('school_timetables')
        .select('class_grade, section, subject, teacher_id, teacher_code, teacher_name')

      if (!ttErr && dbTimetable) {
        const typedTimetable = dbTimetable as DatabaseTimetableRow[]
        const parsed: TimetableTeacherLookup[] = typedTimetable
          .filter((row) => row.subject && row.teacher_name)
          .map((row) => {
            const numG = parseInt(String(row.class_grade || 1).replace(/\D/g, ''), 10) || 1
            return {
              grade: numG,
              section: String(row.section || 'A').trim().toUpperCase(),
              subject: String(row.subject).trim(),
              teacher_id: row.teacher_id || null,
              teacher_code: row.teacher_code || null,
              teacher_name: String(row.teacher_name).trim(),
            }
          })
        setTimetableRecords(parsed)
      }
    } catch (err: unknown) {
      const errorObj = err as Error
      setErrorMessage(`Failed to load examinations data: ${errorObj.message}`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadExamTasksAndTimetable()
  }, [loadExamTasksAndTimetable])

  // Get unique subjects and their assigned teachers for the selected grade and section
  const uniqueSubjectsForClass = useMemo(() => {
    const matched = timetableRecords.filter(
      (t) => t.grade === formGrade && t.section === formSection
    )
    const subjectMap = new Map<string, TimetableTeacherLookup>()
    matched.forEach((m) => {
      if (!subjectMap.has(m.subject)) {
        subjectMap.set(m.subject, m)
      }
    })
    return Array.from(subjectMap.values())
  }, [timetableRecords, formGrade, formSection])

  // Upload marking scheme file
  const uploadMarkingScheme = async (file: File): Promise<string | null> => {
    try {
      const ext = file.name.substring(file.name.lastIndexOf('.'))
      const base = file.name.substring(0, file.name.lastIndexOf('.')).replace(/[^a-zA-Z0-9_-]/g, '_')
      const path = `exam_rubrics/${Date.now()}_${base}${ext}`

      const { error: upErr } = await supabase.storage
        .from('assignment_attachments')
        .upload(path, file, { upsert: true })

      if (upErr) throw upErr

      const { data } = supabase.storage
        .from('assignment_attachments')
        .getPublicUrl(path)

      return data.publicUrl
    } catch {
      return null
    }
  }

  // 2. Assign Exam Grading Task to ALL Teachers (Bulk)
  const handleAssignMarkingTask = async (e: React.FormEvent) => {
    e.preventDefault()

    if (uniqueSubjectsForClass.length === 0) {
      setNotification({
        type: 'error',
        message: 'No subjects/teachers found for this class and section.',
      })
      return
    }

    if (!formDeadline) {
      setNotification({
        type: 'error',
        message: 'Please select a submission deadline for paper checking.',
      })
      return
    }

    setIsSubmitting(true)

    try {
      let uploadedFileUrl: string | null = null

      if (formFile) {
        uploadedFileUrl = await uploadMarkingScheme(formFile)
      }

      // A. Fetch enrolled students
      const { data: enrolledStudents, error: studentFetchErr } =
        await supabase
          .from('students')
          .select('id, roll_no, name, full_name, grade, section')

      if (studentFetchErr) {
        throw new Error(
          `Failed to fetch students: ${studentFetchErr.message}`
        )
      }

      const typedStudents = (enrolledStudents || []) as DatabaseStudentRow[]

      // B. Filter students by selected grade and section
      const matchingStudents = typedStudents.filter(
        (st) => {
          const numGrade = parseInt(
            String(st.grade || '').replace(/\D/g, ''),
            10
          )

          const cleanSec = String(st.section || '')
            .trim()
            .toUpperCase()

          return (
            numGrade === formGrade &&
            cleanSec === String(formSection).trim().toUpperCase()
          )
        }
      )

      if (matchingStudents.length === 0) {
        throw new Error(
          'No enrolled students found in the selected class and section.'
        )
      }

      // C. Create subject-wise grading assignments for teachers
      const tasksToInsert = uniqueSubjectsForClass.map((sub) => ({
        exam_title: formExamTitle.trim(),
        exam_type: formExamType,
        academic_session: '2026-2027',
        grade: formGrade,
        section: formSection,
        subject_name: sub.subject,
        teacher_id: sub.teacher_id,
        teacher_code: sub.teacher_code,
        teacher_name: sub.teacher_name,
        total_marks: Number(formTotalMarks),
        passing_marks: Number(formPassingMarks),
        total_students_enrolled: matchingStudents.length,
        marks_uploaded_count: 0,
        submission_deadline: formDeadline,
        instructions: formInstructions.trim() || null,
        answer_key_url: uploadedFileUrl,
        status: 'Pending' as const,
        is_locked: false,
      }))

      const { data: createdTasks, error: taskErr } = await supabase
        .from('exam_grading_assignments')
        .insert(tasksToInsert)
        .select()

      if (taskErr) {
        console.error("❌ Task Insert Error:", taskErr)
        throw new Error(
          `Failed to insert exam assignments: ${taskErr.message}`
        )
      }

      if (!createdTasks || createdTasks.length === 0) {
        throw new Error('No grading assignments were created.')
      }

      // D. Create ONE Marks Row per Student with a JSONB Object for all subjects
      const markEntries = matchingStudents.map((st) => {
        const initialMarksData: Record<string, { obtained_marks: number | null; is_absent: boolean; remarks: string | null }> = {}
        uniqueSubjectsForClass.forEach((sub) => {
          initialMarksData[sub.subject] = { obtained_marks: null, is_absent: false, remarks: null }
        })

        return {
          exam_title: formExamTitle.trim(),
          student_id: String(st.id || st.roll_no),
          roll_number: String(st.roll_no || 'N/A'),
          student_name: String(st.full_name || st.name || 'Student'),
          marks_data: initialMarksData,
        }
      })

      // E. Insert marks records using upsert
      const { error: marksErr } = await supabase
        .from('student_exam_marks')
        .upsert(markEntries, {
          onConflict: 'student_id,exam_title',
        })

      if (marksErr) {
        console.error('==========================================')
        console.error('❌ Error inserting student marks:', marksErr)
        console.error('Message:', marksErr.message)
        console.error('Details:', marksErr.details)
        console.error('==========================================')
        throw new Error(`Failed to initialize student marks records: ${marksErr.message}`)
      }

      // F. Update UI
      setTasks((prev) => [
        ...(createdTasks as ExamGradingTask[]),
        ...prev,
      ])

      setIsAssignModalOpen(false)
      setFormFile(null)
      setFormInstructions('')

      setNotification({
        type: 'success',
        message: `Successfully assigned ${createdTasks.length} tasks and generated consolidated JSON marks sheets for ${matchingStudents.length} students.`,
      })

    } catch (err: unknown) {
      const errorObj = err as Error
      console.error('Bulk assign error:', errorObj)

      setNotification({
        type: 'error',
        message: `Failed to assign bulk tasks: ${errorObj.message || errorObj}`,
      })
    } finally {
      setIsSubmitting(false)
      setTimeout(() => setNotification(null), 4000)
    }
  }

  const handleOpenReviewModal = async (task: ExamGradingTask) => {
    setReviewingTask(task)
    setLoadingStudentMarks(true)

    try {
      // 1. Fetch existing marks by exam_title (JSONB compatible)
      const { data: existingMarks, error } = await supabase
        .from('student_exam_marks')
        .select('*')
        .eq('exam_title', task.exam_title)
        .order('roll_number', { ascending: true })

      if (error) throw error

      const typedExistingMarks = (existingMarks || []) as DatabaseMarkRow[]

      if (typedExistingMarks.length > 0) {
        const formatted: StudentMarkEntry[] = typedExistingMarks.map((row) => {
          const subData = row.marks_data?.[task.subject_name] || { obtained_marks: null, is_absent: false, remarks: null }
          return {
            id: row.id,
            grading_assignment_id: task.id,
            student_id: row.student_id,
            roll_number: row.roll_number,
            student_name: row.student_name,
            obtained_marks: subData.obtained_marks,
            is_absent: subData.is_absent,
            remarks: subData.remarks,
          }
        })
        setStudentMarksList(formatted)
      } else {
        // Fallback: Fetch students and initialize
        const { data: enrolledStudents, error: studentErr } = await supabase
          .from('students')
          .select('id, roll_no, name, full_name, grade, section')

        if (studentErr) throw studentErr

        const typedEnrolled = (enrolledStudents || []) as DatabaseStudentRow[]

        const matchingStudents = typedEnrolled.filter((st) => {
          const numGrade = parseInt(String(st.grade || '').replace(/\D/g, ''), 10)
          const cleanSec = String(st.section || '').trim().toUpperCase()
          return numGrade === task.grade && cleanSec === task.section.trim().toUpperCase()
        })

        if (matchingStudents.length > 0) {
          const markEntries = matchingStudents.map((st) => ({
            exam_title: task.exam_title,
            student_id: String(st.id || st.roll_no),
            roll_number: String(st.roll_no || 'N/A'),
            student_name: String(st.full_name || st.name || 'Student'),
            marks_data: {
              [task.subject_name]: { obtained_marks: null, is_absent: false, remarks: null }
            }
          }))

          await supabase
            .from('student_exam_marks')
            .upsert(markEntries, { onConflict: 'student_id,exam_title' })

          const { data: freshMarks } = await supabase
            .from('student_exam_marks')
            .select('*')
            .eq('exam_title', task.exam_title)
            .order('roll_number', { ascending: true })

          const typedFreshMarks = (freshMarks || []) as DatabaseMarkRow[]

          const formattedFresh: StudentMarkEntry[] = typedFreshMarks.map((row) => {
            const subData = row.marks_data?.[task.subject_name] || { obtained_marks: null, is_absent: false, remarks: null }
            return {
              id: row.id,
              grading_assignment_id: task.id,
              student_id: row.student_id,
              roll_number: row.roll_number,
              student_name: row.student_name,
              obtained_marks: subData.obtained_marks,
              is_absent: subData.is_absent,
              remarks: subData.remarks,
            }
          })

          setStudentMarksList(formattedFresh)
        } else {
          setStudentMarksList([])
        }
      }
    } catch (err: unknown) {
      const errorObj = err as Error
      console.error("Could not load marks sheet:", errorObj)
      alert(`Could not load marks sheet: ${errorObj.message || errorObj}`)
    } finally {
      setLoadingStudentMarks(false)
    }
  }

  // 4. Lock / Approve Examination Result
  const handleToggleLockStatus = async (taskId: string, currentLock: boolean) => {
    try {
      const newStatus = !currentLock
      const { error } = await supabase
        .from('exam_grading_assignments')
        .update({
          is_locked: newStatus,
          status: newStatus ? 'Approved' : 'In Progress',
          updated_at: new Date().toISOString(),
        })
        .eq('id', taskId)

      if (error) throw error

      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, is_locked: newStatus, status: newStatus ? 'Approved' : 'In Progress' } : t))
      )

      if (reviewingTask?.id === taskId) {
        setReviewingTask((prev) => (prev ? { ...prev, is_locked: newStatus, status: newStatus ? 'Approved' : 'In Progress' } : null))
      }
    } catch (err: unknown) {
      const errorObj = err as Error
      alert(`Failed to update status: ${errorObj.message}`)
    }
  }

  // 5. Delete Grading Task
  const handleDeleteTask = async (taskId: string) => {
    if (!confirm('Are you sure you want to delete this grading assignment? Student marks data will be removed.')) return

    try {
      const { error } = await supabase
        .from('exam_grading_assignments')
        .delete()
        .eq('id', taskId)

      if (error) throw error
      setTasks((prev) => prev.filter((t) => t.id !== taskId))
    } catch (err: unknown) {
      const errorObj = err as Error
      alert(`Failed to delete: ${errorObj.message}`)
    }
  }

  // Statistics Calculation
  const stats = useMemo(() => {
    const total = tasks.length
    const pending = tasks.filter((t) => t.status === 'Pending').length
    const inProgress = tasks.filter((t) => t.status === 'In Progress').length
    const approved = tasks.filter((t) => t.status === 'Approved' || t.is_locked).length
    return { total, pending, inProgress, approved }
  }, [tasks])

  // Filtered Tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchesSearch =
        t.exam_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.subject_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.teacher_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        `Grade ${t.grade}-${t.section}`.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesStatus = statusFilter === 'All' ? true : t.status === statusFilter
      const matchesGrade = gradeFilter === 'All' ? true : t.grade === Number(gradeFilter)

      return matchesSearch && matchesStatus && matchesGrade
    })
  }, [tasks, searchQuery, statusFilter, gradeFilter])

  // Review Sheet Computed Metrics
  const reviewMetrics = useMemo(() => {
    if (studentMarksList.length === 0) return { evaluated: 0, passed: 0, failed: 0, average: '0' }
    const graded = studentMarksList.filter((s) => s.obtained_marks !== null && !s.is_absent)
    const evaluated = graded.length
    const passingScore = reviewingTask?.passing_marks || 40
    const passed = graded.filter((s) => (s.obtained_marks || 0) >= passingScore).length
    const failed = graded.filter((s) => (s.obtained_marks || 0) < passingScore).length
    const totalScore = graded.reduce((acc, curr) => acc + (curr.obtained_marks || 0), 0)
    const average = evaluated > 0 ? (totalScore / evaluated).toFixed(1) : '0'

    return { evaluated, passed, failed, average }
  }, [studentMarksList, reviewingTask])

  return (
    <div className="min-h-screen bg-slate-50/60 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-teal-700">
            <GraduationCap size={22} />
            <span className="text-xs font-bold uppercase tracking-wider">Examination & Assessment Control</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Exam Evaluation & Marks Upload Manager
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Assign paper checking duties to subject teachers, verify marks entry, audit class progress, and lock official results.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={loadExamTasksAndTimetable}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-teal-700' : ''} />
            Sync DB
          </button>
          <button
            onClick={() => setIsAssignModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-800 transition cursor-pointer"
          >
            <Plus size={16} /> Assign Paper Checking
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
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
          <button onClick={() => setNotification(null)} className="opacity-70 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-3">
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          <span className="flex-1">{errorMessage}</span>
          <button
            onClick={loadExamTasksAndTimetable}
            className="px-2.5 py-1 bg-white border border-rose-300 rounded-lg text-rose-700 hover:bg-rose-100 font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-800">
            <BookOpen size={20} />
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Duties</span>
            <span className="text-xl font-black text-slate-900">{stats.total} Assigned</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-800">
            <Clock size={20} />
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Pending Checking</span>
            <span className="text-xl font-black text-slate-900">{stats.pending} Papers</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200/80 flex items-center justify-center text-indigo-800">
            <TrendingUp size={20} />
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Under Evaluation</span>
            <span className="text-xl font-black text-slate-900">{stats.inProgress} Tasks</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-800">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Approved & Locked</span>
            <span className="text-xl font-black text-slate-900">{stats.approved} Verified</span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-2.5 text-slate-400" size={16} />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by exam, subject, teacher, or class..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-teal-500 shadow-2xs"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
          >
            <option value="All">All Grades (1–10)</option>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((g) => (
              <option key={g} value={g}>Class {g}</option>
            ))}
          </select>

          {(['All', 'Pending', 'In Progress', 'Approved'] as const).map((tab) => (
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

      {/* Main Table Content */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="w-8 h-8 animate-spin text-teal-700 mb-2" />
          <p className="text-xs font-medium text-slate-500">Loading exam evaluation records...</p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="py-20 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 p-6">
          <GraduationCap className="w-12 h-12 stroke-[1.2] mx-auto mb-2 text-slate-300" />
          <h3 className="text-base font-bold text-slate-700">No Assessment Duties Scheduled</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            Click &quot;Assign Paper Checking&quot; to allocate copy evaluation to teachers based on your institutional timetable.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left border-collapse min-w-[900px] text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">Exam Assessment</th>
                <th className="py-3.5 px-4">Class & Subject</th>
                <th className="py-3.5 px-4">Allocated Faculty</th>
                <th className="py-3.5 px-4">Marking Progress</th>
                <th className="py-3.5 px-4">Checking Deadline</th>
                <th className="py-3.5 px-4">Audit Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTasks.map((task) => {
                const total = task.total_students_enrolled || 0
                const uploaded = task.marks_uploaded_count || 0
                const percent = total > 0 ? Math.round((uploaded / total) * 100) : 0

                return (
                  <tr key={task.id} className="hover:bg-slate-50/60 transition">
                    {/* Exam Name */}
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <span className="block text-xs font-bold text-slate-800">{task.exam_title}</span>
                      <span className="text-[10px] text-slate-400 font-normal uppercase">{task.exam_type} · {task.total_marks} Marks</span>
                    </td>

                    {/* Class & Subject */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                          Grade {task.grade}-{task.section}
                        </span>
                        <strong className="text-slate-800 font-bold">{task.subject_name}</strong>
                      </div>
                    </td>

                    {/* Faculty */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <UserCheck size={14} className="text-teal-700 shrink-0" />
                        <div>
                          <strong className="block text-slate-800 font-bold">{task.teacher_name}</strong>
                          {task.teacher_code && (
                            <span className="font-mono text-[10px] text-slate-400">{task.teacher_code}</span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Progress */}
                    <td className="py-3.5 px-4 min-w-[160px]">
                      <div className="flex items-center justify-between text-[11px] mb-1 font-medium text-slate-600">
                        <span>{uploaded} / {total} Marked</span>
                        <span className="font-bold text-teal-800">{percent}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            percent === 100 ? 'bg-emerald-600' : 'bg-teal-600'
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </td>

                    {/* Deadline */}
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 font-bold text-[9px] text-rose-700 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-md">
                        <Calendar size={12} className="text-rose-600" />
                        {task.submission_deadline}
                      </span>
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center text-[9px] gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          task.is_locked
                            ? 'bg-slate-100 text-slate-700 border border-slate-200'
                            : task.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : task.status === 'In Progress'
                            ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {task.is_locked ? <Lock size={10} /> : null}
                        {task.is_locked ? 'Locked' : task.status}
                      </span>
                    </td>

                    {/* Action buttons */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleOpenReviewModal(task)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[9px] whitespace-nowrap rounded-lg bg-teal-50 border border-teal-200 text-teal-800 font-semibold hover:bg-teal-100 transition cursor-pointer"
                          title="View and audit student marks"
                        >
                          <Eye size={13} />
                          <span>Review Sheet</span>
                        </button>
                        <button
                          onClick={() => handleToggleLockStatus(task.id, task.is_locked)}
                          className={`p-1.5 rounded-lg border transition cursor-pointer ${
                            task.is_locked
                              ? 'border-slate-200 text-slate-500 hover:text-slate-800'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                          title={task.is_locked ? 'Unlock result sheet' : 'Lock & approve final marks'}
                        >
                          {task.is_locked ? <Unlock size={14} /> : <Lock size={14} />}
                        </button>
                        <button
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                          title="Delete duty"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ========================================================
          ASSIGN PAPER CHECKING MODAL (1-CLICK BULK ASSIGNMENT)
          ======================================================== */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Assign Paper Checking Duty</h2>
                <p className="text-xs text-slate-400">
                  Tasks will be assigned to all subject teachers auto-matched from the master timetable in one click.
                </p>
              </div>
              <button
                onClick={() => setIsAssignModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAssignMarkingTask} className="flex flex-col gap-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="font-semibold text-slate-700">
                  Examination Session *
                  <input
                    required
                    value={formExamTitle}
                    onChange={(e) => setFormExamTitle(e.target.value)}
                    placeholder="e.g. Midterm Examination 2026"
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-teal-500"
                  />
                </label>

                <label className="font-semibold text-slate-700">
                  Assessment Type *
                  <select
                    value={formExamType}
                    onChange={(e) => setFormExamType(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs outline-none focus:border-teal-500 bg-white"
                  >
                    <option value="Midterm">Midterm Examination</option>
                    <option value="Final Term">Final Term Examination</option>
                    <option value="Monthly Assessment">Monthly Assessment Test</option>
                    <option value="Pre-Board Exam">Pre-Board Mock Examination</option>
                  </select>
                </label>
              </div>

              {/* Class & Section */}
              <div className="grid grid-cols-2 gap-3">
                <label className="font-semibold text-slate-700">
                  Class / Grade *
                  <select
                    value={formGrade}
                    onChange={(e) => setFormGrade(Number(e.target.value))}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs outline-none focus:border-teal-500 bg-white"
                  >
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((g) => (
                      <option key={g} value={g}>Class {g}</option>
                    ))}
                  </select>
                </label>

                <label className="font-semibold text-slate-700">
                  Section *
                  <select
                    value={formSection}
                    onChange={(e) => setFormSection(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs outline-none focus:border-teal-500 bg-white"
                  >
                    <option value="A">Section A</option>
                    <option value="B">Section B</option>
                  </select>
                </label>
              </div>

              {/* Summary of Bulk Assignment Auto-Detected from Timetable */}
              <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 mt-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-600 uppercase">
                    Subjects to be Assigned ({uniqueSubjectsForClass.length})
                  </span>
                  <span className="text-[10px] font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded">
                    Auto-Matched
                  </span>
                </div>
                {uniqueSubjectsForClass.length > 0 ? (
                  <ul className="space-y-2">
                    {uniqueSubjectsForClass.map((sub, idx) => (
                      <li key={idx} className="flex items-center justify-between text-xs border-b border-teal-100 pb-1.5 last:border-0 last:pb-0">
                        <span className="font-bold text-slate-800">{sub.subject}</span>
                        <span className="text-slate-600 flex items-center gap-1 bg-white px-2 py-0.5 rounded shadow-xs">
                          <UserCheck size={12} className="text-teal-600"/> 
                          {sub.teacher_name}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-amber-800 italic mt-1 bg-amber-100/50 p-2 rounded">
                    No subjects/teachers found in master timetable for Class {formGrade}-{formSection}. Please setup the timetable first.
                  </p>
                )}
              </div>

              {/* Marks & Deadline */}
              <div className="grid grid-cols-3 gap-3">
                <label className="font-semibold text-slate-700">
                  Total Marks *
                  <input
                    type="number"
                    min={10}
                    required
                    value={formTotalMarks}
                    onChange={(e) => setFormTotalMarks(Number(e.target.value))}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-teal-500 font-bold"
                  />
                </label>

                <label className="font-semibold text-slate-700">
                  Passing Marks *
                  <input
                    type="number"
                    min={5}
                    required
                    value={formPassingMarks}
                    onChange={(e) => setFormPassingMarks(Number(e.target.value))}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-teal-500 font-bold"
                  />
                </label>

                <label className="font-semibold text-slate-700">
                  Checking Deadline *
                  <input
                    type="date"
                    required
                    value={formDeadline}
                    onChange={(e) => setFormDeadline(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-rose-300 bg-rose-50/40 px-3 text-xs outline-none focus:border-rose-600 font-bold text-rose-900"
                  />
                </label>
              </div>

              {/* Instructions */}
              <label className="font-semibold text-slate-700">
                Checking Guidelines / Special Instructions
                <textarea
                  rows={2}
                  value={formInstructions}
                  onChange={(e) => setFormInstructions(e.target.value)}
                  placeholder="e.g. Follow standardized rubric, record grace marks separately, green ink for marking..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-teal-500"
                />
              </label>

              {/* Solution / Rubric Attachment */}
              <div className="rounded-xl border border-slate-200 p-3 bg-slate-50/60">
                <p className="font-semibold text-slate-700 mb-1.5">Attach Solution Scheme / Marking Rubric (PDF)</p>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) setFormFile(f)
                  }}
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                />

                {formFile ? (
                  <div className="flex items-center justify-between rounded-lg border border-teal-200 bg-white p-2">
                    <span className="text-xs font-medium text-teal-900 truncate">{formFile.name}</span>
                    <button
                      type="button"
                      onClick={() => setFormFile(null)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 p-2.5 text-slate-600 hover:border-teal-400 cursor-pointer"
                  >
                    <UploadCloud size={16} />
                    <span>Upload Rubric File (PDF/DOC)</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 mt-2">
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  disabled={isSubmitting}
                  className="rounded-xl px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || uniqueSubjectsForClass.length === 0}
                  className="rounded-xl bg-teal-700 px-5 py-2 font-semibold text-white shadow-sm hover:bg-teal-800 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 size={14} className="animate-spin" />}
                  Assign Tasks to All Instructors
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          REVIEW MARKS SHEET MODAL
          ======================================================== */}
      {reviewingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-100 text-teal-800">
                    Grade {reviewingTask.grade}-{reviewingTask.section}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                    {reviewingTask.subject_name}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">
                    Total: {reviewingTask.total_marks} Marks
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 leading-snug">{reviewingTask.exam_title}</h2>
                <p className="text-xs text-slate-400">
                  Assigned Examiner: <strong className="text-slate-700">{reviewingTask.teacher_name}</strong> &bull; Deadline: {reviewingTask.submission_deadline}
                </p>
              </div>
              <button
                onClick={() => setReviewingTask(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Audit Metrics */}
            <div className="grid grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 mb-4 text-xs">
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-semibold">Copies Checked</span>
                <strong className="text-base font-bold text-slate-900">
                  {reviewMetrics.evaluated} / {studentMarksList.length}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-semibold">Passed Students</span>
                <strong className="text-base font-bold text-emerald-700">{reviewMetrics.passed}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-semibold">Failed Students</span>
                <strong className="text-base font-bold text-rose-700">{reviewMetrics.failed}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-semibold">Class Average</span>
                <strong className="text-base font-bold text-teal-800">{reviewMetrics.average} / {reviewingTask.total_marks}</strong>
              </div>
            </div>

            {/* Student Marks Table */}
            {loadingStudentMarks ? (
              <div className="py-16 text-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-teal-700 mx-auto mb-2" />
                <span className="text-xs">Loading uploaded marks sheet...</span>
              </div>
            ) : studentMarksList.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No students enrolled in this section yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 mb-4">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100/70 text-[11px] font-bold text-slate-600">
                      <th className="py-2.5 px-3">Roll No</th>
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Marks Obtained</th>
                      <th className="py-2.5 px-3">Percentage</th>
                      <th className="py-2.5 px-3">Teacher Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentMarksList.map((entry) => {
                      const isGraded = entry.obtained_marks !== null && !entry.is_absent
                      const isPass = isGraded && (entry.obtained_marks || 0) >= reviewingTask.passing_marks
                      const percent = isGraded ? Math.round(((entry.obtained_marks || 0) / reviewingTask.total_marks) * 100) : 0

                      return (
                        <tr key={entry.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-700">{entry.roll_number}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{entry.student_name}</td>
                          <td className="py-2.5 px-3">
                            {entry.is_absent ? (
                              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">Absent</span>
                            ) : entry.obtained_marks !== null ? (
                              <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${isPass ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                                {isPass ? 'Passed' : 'Failed'}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 font-medium text-[10px]">Pending</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            {entry.is_absent ? (
                              '—'
                            ) : entry.obtained_marks !== null ? (
                              <span>{entry.obtained_marks} / {reviewingTask.total_marks}</span>
                            ) : (
                              <span className="text-slate-400 italic">Not Uploaded</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">
                            {isGraded ? `${percent}%` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 italic max-w-xs truncate">
                            {entry.remarks || 'No remarks added'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
              <span className="text-slate-400">
                {reviewingTask.is_locked
                  ? '🔒 This examination result is finalized and locked from changes.'
                  : '🔓 Teacher can still make changes until approved.'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setReviewingTask(null)}
                  className="rounded-xl px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => handleToggleLockStatus(reviewingTask.id, reviewingTask.is_locked)}
                  className={`rounded-xl px-5 py-2 font-semibold text-white shadow-sm flex items-center gap-1.5 cursor-pointer transition ${
                    reviewingTask.is_locked
                      ? 'bg-slate-700 hover:bg-slate-800'
                      : 'bg-emerald-700 hover:bg-emerald-800'
                  }`}
                >
                  {reviewingTask.is_locked ? <Unlock size={14} /> : <Lock size={14} />}
                  {reviewingTask.is_locked ? 'Unlock for Edits' : 'Approve & Lock Official Results'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}