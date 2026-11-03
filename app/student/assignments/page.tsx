'use client'

import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Paperclip,
  UploadCloud,
  X,
  AlertCircle,
  Loader2,
  ExternalLink,
  Search,
  Check,
  Award,
  RefreshCw,
  Eye,
  User,
  Layers
} from 'lucide-react'

export interface AssignmentSubmission {
  id: string
  assignment_id: string
  student_id: string
  roll_number: string
  student_name: string
  file_name: string | null
  file_url: string | null
  submitted_at: string
  status: 'Submitted' | 'Late' | 'Pending'
  obtained_marks: number | null
  feedback: string | null
  graded_at: string | null
}

export interface StudentAssignment {
  id: string
  title: string
  description: string | null
  task_type: 'assignment' | 'homework'
  grade: number
  section: string
  subject_name: string
  teacher_name: string
  total_marks: number
  due_date: string
  allow_online_submission: boolean
  attachment_name: string | null
  attachment_url: string | null
  status: 'Active' | 'Reviewing' | 'Closed'
  created_at: string
  my_submission?: AssignmentSubmission | null
}

interface ResolvedStudentProfile {
  id: string
  name: string
  rollNumber: string
  grade: number
  section: string
  rawSource: string
}

function parseGrade(raw: unknown): number {
  if (!raw) return 8
  const match = String(raw).match(/\d+/)
  return match ? parseInt(match[0], 10) : 8
}

function parseSection(raw: unknown): string {
  if (!raw) return 'A'
  const str = String(raw).trim()
  const withoutPrefix = str.replace(/^(section|sec|grade|class)\s*[-_:]?\s*/i, '').trim()
  const singleLetterMatch = withoutPrefix.match(/\b([A-Za-z])\b/)
  if (singleLetterMatch) return singleLetterMatch[1].toUpperCase()
  const lastCharMatch = str.match(/([A-Za-z])\s*$/)
  return lastCharMatch ? lastCharMatch[1].toUpperCase() : 'A'
}

function formatUploadDateTime(dateStr: string): string {
  if (!dateStr) return ''
  try {
    const d = new Date(dateStr)
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d)
  } catch {
    return dateStr
  }
}

export default function StudentAssignmentsPage() {
  const [student, setStudent] = useState<ResolvedStudentProfile | null>(null)
  const [assignments, setAssignments] = useState<StudentAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<string>('All')

  // Modals state
  const [viewingAssignment, setViewingAssignment] = useState<StudentAssignment | null>(null)
  const [activeSubmissionAssignment, setActiveSubmissionAssignment] = useState<StudentAssignment | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [submissionError, setSubmissionError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const isJuniorClass = useMemo(() => {
    return student ? student.grade <= 8 : true
  }, [student])

  // Resolve Student
  const resolveStudentSession = useCallback(async (): Promise<ResolvedStudentProfile | null> => {
  let candidateData: Record<string, string | number | undefined> | null = null
    let detectedSource = 'none'

    try {
      const res = await fetch('/api/auth/student-session', { cache: 'no-store' })
      if (res.ok) {
        const body = await res.json()
        if (body.student) {
          candidateData = body.student
          detectedSource = 'cookie'
        }
      }
    } catch {}

    if (!candidateData && typeof window !== 'undefined') {
      const keys = ['student', 'current_student', 'student_session', 'user', 'auth_student', 'login_data']
      for (const key of keys) {
        const item = localStorage.getItem(key)
        if (item) {
          try {
            const parsed = JSON.parse(item)
            if (parsed.roll_no || parsed.rollNumber || parsed.rollNo || parsed.id) {
              candidateData = parsed
              detectedSource = key
              break
            }
          } catch {}
        }
      }
    }

    if (!candidateData) return null

    const rawStudentId = candidateData.id || candidateData.student_id || ''
    const studentId = String(rawStudentId)

    const rawRollNo = candidateData.roll_no || candidateData.rollNumber || candidateData.rollNo || candidateData.username || ''
    const rollNo = String(rawRollNo)
    // Yahan String() wrap kar dein taake number/undefined bhi safely string ban jaye
    const rawName = candidateData.name || candidateData.full_name || candidateData.student_name || 'Student'
    const studentName = String(rawName)

    let grade = parseGrade(candidateData.grade || candidateData.class_grade || candidateData.class)
    let section = parseSection(candidateData.section || candidateData.sec || candidateData.class_section)

    if (!candidateData.grade || !candidateData.section) {
      try {
        let query = supabase.from('students').select('*')
        if (studentId) query = query.eq('id', studentId)
        else if (rollNo) query = query.eq('roll_no', rollNo)

        const { data: dbStudent } = await query.maybeSingle()
        if (dbStudent) {
          grade = parseGrade(dbStudent.grade || dbStudent.class)
          section = parseSection(dbStudent.section)
        }
      } catch {}
    }

    return {
      id: studentId,
      name: studentName,
      rollNumber: rollNo,
      grade,
      section,
      rawSource: detectedSource,
    }
  }, [])

  // Fetch Coursework (Sab se taza notification / task sab se pehle aayega)
  const fetchStudentCoursework = useCallback(async (activeStudent: ResolvedStudentProfile) => {
    setLoading(true)
    setErrorMessage(null)

    try {
      const numericGrade = parseInt(String(activeStudent.grade).replace(/\D/g, ''), 10) || 8
      const cleanSection = parseSection(activeStudent.section)

      // Query database ordered by newest first
      let query = supabase
        .from('academic_assignments')
        .select('*')
        .eq('grade', numericGrade)

      if (cleanSection) {
        query = query.ilike('section', cleanSection)
      }

      // Most recent first
      const { data: rawAssignments, error: asgError } = await query.order('created_at', { ascending: false })

      if (asgError) throw asgError

      if (rawAssignments && rawAssignments.length > 0) {
        const assignmentIds = rawAssignments.map((a) => a.id)
        const { data: submissionsData } = await supabase
          .from('assignment_submissions')
          .select('*')
          .in('assignment_id', assignmentIds)
          .eq('roll_number', activeStudent.rollNumber)

        const subMap = new Map<string, AssignmentSubmission>()
        submissionsData?.forEach((sub) => subMap.set(sub.assignment_id, sub))

        setAssignments(
          rawAssignments.map((item) => ({
            ...item,
            my_submission: subMap.get(item.id) || null,
          }))
        )
      } else {
        setAssignments([])
      }
    } catch (err: unknown) {
      setErrorMessage((err as Error).message || 'Failed to load assignments.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    resolveStudentSession().then((res) => {
      if (isMounted) {
        setStudent(res)
        if (res) {
          fetchStudentCoursework(res)
        } else {
          setLoading(false)
          setErrorMessage('No active student session found. Please login.')
        }
      }
    })
    return () => {
      isMounted = false
    }
  }, [resolveStudentSession, fetchStudentCoursework])

  // Submission handler
  const handleFileUploadAndSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeSubmissionAssignment || !selectedFile || !student) return

    setIsUploading(true)
    setSubmissionError(null)

    try {
      const fileExt = selectedFile.name.substring(selectedFile.name.lastIndexOf('.'))
      const baseName = selectedFile.name
        .substring(0, selectedFile.name.lastIndexOf('.'))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
      const filePath = `submissions/${activeSubmissionAssignment.id}/${student.rollNumber}_${Date.now()}_${baseName}${fileExt}`

      const { error: uploadError } = await supabase.storage
        .from('assignment_attachments')
        .upload(filePath, selectedFile, { cacheControl: '3600', upsert: true })

      if (uploadError) throw new Error(uploadError.message)

      const { data: urlData } = supabase.storage
        .from('assignment_attachments')
        .getPublicUrl(filePath)

      const now = new Date()
      const dueDate = new Date(`${activeSubmissionAssignment.due_date}T23:59:59`)
      const submissionStatus: 'Submitted' | 'Late' = now > dueDate ? 'Late' : 'Submitted'

      if (activeSubmissionAssignment.my_submission?.id) {
        const { error: updateErr } = await supabase
          .from('assignment_submissions')
          .update({
            file_name: selectedFile.name,
            file_url: urlData.publicUrl,
            submitted_at: now.toISOString(),
            status: submissionStatus,
          })
          .eq('id', activeSubmissionAssignment.my_submission.id)

        if (updateErr) throw updateErr
      } else {
        const { error: insertErr } = await supabase
          .from('assignment_submissions')
          .insert([
            {
              assignment_id: activeSubmissionAssignment.id,
              student_id: student.id && student.id.length === 36 ? student.id : '00000000-0000-0000-0000-000000000000',
              roll_number: student.rollNumber,
              student_name: student.name,
              file_name: selectedFile.name,
              file_url: urlData.publicUrl,
              submitted_at: now.toISOString(),
              status: submissionStatus,
            },
          ])

        if (insertErr) throw insertErr
      }

      setActiveSubmissionAssignment(null)
      setSelectedFile(null)
      await fetchStudentCoursework(student)
    } catch (err: unknown) {
      setSubmissionError((err as Error).message || 'Submission failed. Please try again.')
    } finally {
      setIsUploading(false)
    }
  }

  // Filter Tabs
  const filterTabs = useMemo(() => {
    if (isJuniorClass) {
      return ['All', 'Active', 'Closed']
    }
    return ['All', 'Active', 'Closed', 'Pending', 'Submitted', 'Homework']
  }, [isJuniorClass])

  // Filtered & Sorted Assignments (Guarantee newest first)
  const filteredAssignments = useMemo(() => {
    return assignments
      .filter((item) => {
        const matchesSearch =
          item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.subject_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.teacher_name.toLowerCase().includes(searchQuery.toLowerCase())

        if (!matchesSearch) return false

        if (activeTab === 'Active') return item.status === 'Active'
        if (activeTab === 'Closed') return item.status === 'Closed'
        if (activeTab === 'Homework') return item.task_type === 'homework'
        if (activeTab === 'Pending') return item.task_type === 'assignment' && !item.my_submission
        if (activeTab === 'Submitted') return item.task_type === 'assignment' && Boolean(item.my_submission)

        return true
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }, [assignments, searchQuery, activeTab])

  const activeCount = useMemo(() => assignments.filter((a) => a.status === 'Active').length, [assignments])
  const closedCount = useMemo(() => assignments.filter((a) => a.status === 'Closed').length, [assignments])

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-8 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Assignments & Homework</h1>
          <p className="mt-1 text-xs text-slate-500">
            Real-time coursework, upload history, and classroom tasks.
          </p>
        </div>

        {student ? (
          <div className="flex items-center gap-3 bg-white border border-slate-200/80 rounded-2xl p-2.5 px-4 shadow-xs self-start md:self-auto">
            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800 font-bold text-xs">
              {student.name.charAt(0)}
            </div>
            <div className="text-left">
              <span className="block text-xs font-bold text-slate-800 leading-tight">{student.name}</span>
              <span className="text-[11px] font-medium text-slate-400">
                Grade {student.grade}-{student.section} &bull; Roll #{student.rollNumber}
              </span>
            </div>
            <button
              onClick={() => fetchStudentCoursework(student)}
              title="Refresh assignments"
              className="ml-2 p-1.5 text-slate-400 hover:text-teal-700 hover:bg-slate-50 rounded-lg transition"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin text-teal-600' : ''} />
            </button>
          </div>
        ) : (
          <div className="text-xs text-amber-700 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200">
            Resolving student credentials...
          </div>
        )}
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-3">
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          <span className="flex-1">{errorMessage}</span>
          {student && (
            <button
              onClick={() => fetchStudentCoursework(student)}
              className="px-2.5 py-1 bg-white border border-rose-300 rounded-lg text-rose-700 hover:bg-rose-100 font-semibold"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
            <span>Active Tasks</span>
            <CheckCircle2 size={15} className="text-emerald-500" />
          </div>
          <span className="text-2xl font-black text-slate-900">{activeCount}</span>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
            <span>Closed / Past</span>
            <Clock size={15} className="text-slate-400" />
          </div>
          <span className="text-2xl font-black text-slate-900">{closedCount}</span>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
            <span>Total Tasks</span>
            <BookOpen size={15} className="text-teal-600" />
          </div>
          <span className="text-2xl font-black text-slate-900">{assignments.length}</span>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-2.5 text-slate-400" size={16} />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, subject, or faculty..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-teal-500 shadow-xs"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {filterTabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                activeTab === tab
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Assignments Grid */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-teal-700 mb-2" />
          <p className="text-xs font-medium text-slate-500">Loading course assignments...</p>
        </div>
      ) : filteredAssignments.length === 0 ? (
        <div className="py-20 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
          <BookOpen className="w-10 h-10 stroke-[1.2] mx-auto mb-2 text-slate-300" />
          <p className="text-sm font-semibold text-slate-700">No matching tasks found</p>
          <p className="text-xs text-slate-400 mt-1">No tasks recorded under this filter for your section.</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredAssignments.map((task) => {
            const isHomework = task.task_type === 'homework'
            const hasSubmitted = Boolean(task.my_submission)
            const submission = task.my_submission
            const isClosed = task.status === 'Closed'

            return (
              <div
                key={task.id}
                onClick={() => setViewingAssignment(task)}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between hover:border-teal-400 hover:shadow-md transition group"
              >
                <div>
                  {/* Category Badges & Task Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          isHomework
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                        }`}
                      >
                        {isHomework ? 'Daily Homework' : 'Assignment'}
                      </span>
                      {/* Bold Subject Badge */}
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-extrabold bg-teal-50 text-teal-900 border border-teal-200">
                        {task.subject_name}
                      </span>
                    </div>

                    {/* Active vs Closed Badge */}
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isClosed
                          ? 'bg-slate-100 text-slate-500 border border-slate-200'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      }`}
                    >
                      {task.status}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-teal-700 transition leading-snug">
                    {task.title}
                  </h3>

                  {/* Teacher Name Bold & Prominent */}
                  <p className="mt-1 text-xs text-slate-500">
                    Faculty: <strong className="font-extrabold text-slate-900">{task.teacher_name}</strong>
                  </p>

                  {/* Upload Time & Date */}
                  {task.created_at && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 text-[10px] text-teal-800 bg-teal-50/70 border border-teal-100/80 px-2.5 py-1 rounded-md font-medium">
                      <Clock size={11} className="text-teal-600" />
                      <span>Uploaded: <strong className="font-semibold">{formatUploadDateTime(task.created_at)}</strong></span>
                    </div>
                  )}

                  {/* Description preview */}
                  <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {task.description || 'No detailed instructions provided.'}
                  </p>

                  {/* Teacher Resource File */}
                  {task.attachment_name && task.attachment_url && (
                    <div className="mt-3" onClick={(e) => e.stopPropagation()}>
                      <a
                        href={task.attachment_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-100 bg-teal-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-100/70 transition"
                      >
                        <Paperclip size={13} className="text-teal-700 shrink-0" />
                        <span className="truncate max-w-[180px]">{task.attachment_name}</span>
                        <ExternalLink size={11} className="text-teal-600 shrink-0" />
                      </a>
                    </div>
                  )}

                  {/* Due Date & Marks Prominent */}
                  <div className="mt-4 flex items-center justify-between text-xs border-t border-slate-100 pt-3">
                    <span className="flex items-center gap-1.5 text-slate-700">
                      <Calendar size={13} className="text-rose-600" />
                      Deadline: <strong className="font-extrabold text-rose-700">{task.due_date}</strong>
                    </span>
                    <span className="font-extrabold text-slate-900">
                      {isHomework ? 'Notebook Check' : `${task.total_marks} Marks`}
                    </span>
                  </div>

                  {/* Graded Banner */}
                  {submission && submission.obtained_marks !== null && (
                    <div className="mt-3 p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/60 text-xs">
                      <div className="flex items-center justify-between font-bold text-emerald-900">
                        <span className="flex items-center gap-1.5">
                          <Award size={13} className="text-emerald-700" /> Result:
                        </span>
                        <span className="font-extrabold text-emerald-800">
                          {submission.obtained_marks} / {task.total_marks}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Action Footer */}
                <div className="mt-5 border-t border-slate-100 pt-3.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-teal-700 flex items-center gap-1">
                    <Eye size={13} /> View Full Details
                  </span>

                  {!isHomework && task.allow_online_submission && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setActiveSubmissionAssignment(task)
                        setSelectedFile(null)
                        setSubmissionError(null)
                      }}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 ${
                        hasSubmitted
                          ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          : 'bg-teal-700 text-white hover:bg-teal-800 shadow-xs'
                      }`}
                    >
                      <UploadCloud size={13} />
                      {hasSubmitted ? 'Resubmit' : 'Turn In'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* FULL DETAILS MODAL */}
      {viewingAssignment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setViewingAssignment(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      viewingAssignment.task_type === 'homework'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-indigo-100 text-indigo-800'
                    }`}
                  >
                    {viewingAssignment.task_type === 'homework' ? 'Daily Homework' : 'Assignment'}
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      viewingAssignment.status === 'Closed'
                        ? 'bg-slate-100 text-slate-600'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {viewingAssignment.status}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 leading-snug">{viewingAssignment.title}</h2>
              </div>
              <button
                onClick={() => setViewingAssignment(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs">
              {/* Meta Grid with Bold Teacher, Subject, and Due Date */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-slate-700">
                <div className="flex items-center gap-2">
                  <User size={16} className="text-teal-700 shrink-0" />
                  <div>
                    <span className="block text-[10px] text-slate-400 font-medium uppercase">Teacher</span>
                    <strong className="font-black text-slate-900 text-xs">{viewingAssignment.teacher_name}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Layers size={16} className="text-teal-700 shrink-0" />
                  <div>
                    <span className="block text-[10px] text-slate-400 font-medium uppercase">Subject</span>
                    <strong className="font-black text-teal-800 text-xs">{viewingAssignment.subject_name}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Clock size={16} className="text-teal-700 shrink-0" />
                  <div>
                    <span className="block text-[10px] text-slate-400 font-medium uppercase">Uploaded On</span>
                    <span className="font-semibold text-slate-700">{formatUploadDateTime(viewingAssignment.created_at)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar size={16} className="text-rose-600 shrink-0" />
                  <div>
                    <span className="block text-[10px] text-slate-400 font-medium uppercase">Submission Deadline</span>
                    <strong className="font-black text-rose-700 text-xs">{viewingAssignment.due_date}</strong>
                  </div>
                </div>
              </div>

              {/* Instructions / Description */}
              <div>
                <h4 className="font-bold text-slate-800 mb-1.5">Task Instructions / Description</h4>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-slate-600 whitespace-pre-wrap leading-relaxed">
                  {viewingAssignment.description || 'No detailed instructions given.'}
                </div>
              </div>

              {/* Attachment if present */}
              {viewingAssignment.attachment_name && viewingAssignment.attachment_url && (
                <div>
                  <h4 className="font-bold text-slate-800 mb-1.5">Attached Worksheet / Question Paper</h4>
                  <a
                    href={viewingAssignment.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between p-3 rounded-xl border border-teal-200 bg-teal-50/50 hover:bg-teal-100/50 transition font-semibold text-teal-900"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText size={18} className="text-teal-700 shrink-0" />
                      <span className="truncate">{viewingAssignment.attachment_name}</span>
                    </div>
                    <ExternalLink size={14} className="text-teal-700 shrink-0" />
                  </a>
                </div>
              )}

              {/* Submission Status */}
              <div>
                <h4 className="font-bold text-slate-800 mb-1.5">Your Submission Status</h4>
                {viewingAssignment.task_type === 'homework' ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-teal-700 shrink-0" />
                    <span>Physical homework check (Bring diary/notebook to class).</span>
                  </div>
                ) : viewingAssignment.my_submission ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1.5">
                    <div className="flex items-center justify-between font-semibold">
                      <span>Status: <strong className="font-bold">{viewingAssignment.my_submission.status}</strong></span>
                      <span>
                        Marks:{' '}
                        <strong className="font-bold">
                          {viewingAssignment.my_submission.obtained_marks !== null
                            ? `${viewingAssignment.my_submission.obtained_marks} / ${viewingAssignment.total_marks}`
                            : 'Pending Grading'}
                        </strong>
                      </span>
                    </div>
                    {viewingAssignment.my_submission.file_name && (
                      <p className="text-[11px] text-emerald-800 truncate">
                        File: {viewingAssignment.my_submission.file_name}
                      </p>
                    )}
                    {viewingAssignment.my_submission.feedback && (
                      <p className="text-[11px] italic text-emerald-900">
                        Teacher Feedback: &ldquo;{viewingAssignment.my_submission.feedback}&rdquo;
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                    Not submitted yet.
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setViewingAssignment(null)}
                className="rounded-xl px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer text-xs"
              >
                Close
              </button>
              {viewingAssignment.task_type === 'assignment' && viewingAssignment.allow_online_submission && (
                <button
                  type="button"
                  onClick={() => {
                    const task = viewingAssignment
                    setViewingAssignment(null)
                    setActiveSubmissionAssignment(task)
                    setSelectedFile(null)
                    setSubmissionError(null)
                  }}
                  className="rounded-xl bg-teal-700 px-4 py-2 font-semibold text-white shadow-xs hover:bg-teal-800 cursor-pointer text-xs flex items-center gap-1.5"
                >
                  <UploadCloud size={14} />
                  {viewingAssignment.my_submission ? 'Resubmit Solution' : 'Submit Assignment'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBMISSION MODAL */}
      {activeSubmissionAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {activeSubmissionAssignment.my_submission ? 'Resubmit Assignment' : 'Submit Assignment'}
                </h2>
                <p className="text-xs text-slate-400">{activeSubmissionAssignment.title}</p>
              </div>
              <button
                onClick={() => {
                  setActiveSubmissionAssignment(null)
                  setSelectedFile(null)
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {submissionError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {submissionError}
              </div>
            )}

            <form onSubmit={handleFileUploadAndSubmit} className="flex flex-col gap-4 text-xs">
              <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) setSelectedFile(file)
                  }}
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.zip"
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText size={18} className="text-teal-700 shrink-0" />
                      <div className="overflow-hidden">
                        <span className="block truncate text-xs font-semibold text-slate-800">
                          {selectedFile.name}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-5 text-center text-slate-600 hover:border-teal-400 hover:bg-teal-50/30 transition cursor-pointer"
                  >
                    <UploadCloud size={24} className="text-slate-400" />
                    <div>
                      <span className="block font-semibold text-slate-700">Click to upload your solution</span>
                      <span className="text-[11px] text-slate-400">PDF, Word, or Document up to 15MB</span>
                    </div>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <span>Subject: <strong className="font-bold text-slate-900">{activeSubmissionAssignment.subject_name}</strong></span>
                <span>Deadline: <strong className="font-bold text-rose-700">{activeSubmissionAssignment.due_date}</strong></span>
              </div>

              <div className="mt-2 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubmissionAssignment(null)
                    setSelectedFile(null)
                  }}
                  disabled={isUploading}
                  className="rounded-xl px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedFile || isUploading}
                  className="rounded-xl bg-teal-700 px-5 py-2 font-semibold text-white shadow-xs hover:bg-teal-800 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isUploading && <Loader2 size={14} className="animate-spin" />}
                  {isUploading ? 'Submitting...' : 'Confirm & Turn In'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}