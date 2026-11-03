'use client'

import { useMemo, useState, useRef, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import {
  Calendar,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
  X,
  BookOpen,
  CheckCircle2,
  Info,
  Loader2,
  AlertCircle,
  CalendarDays,
  MapPin,
  Clock
} from 'lucide-react'
import { Card, PageHeader, Pill } from '@/components/teacher-portal/shell'

export interface StudentSubmission {
  id: string
  assignment_id: string
  student_id: string
  roll_number: string
  student_name: string
  file_name?: string | null
  file_url?: string | null
  submitted_at: string
  status: 'Submitted' | 'Late' | 'Pending'
  obtained_marks?: number | null
  feedback?: string | null
}

export interface AssignmentRecord {
  id: string
  teacher_id?: string | null
  teacher_code?: string | null
  teacher_name: string
  title: string
  description: string | null
  task_type: 'assignment' | 'homework'
  grade: number
  section: string
  subject_name: string
  total_marks: number
  due_date: string
  allow_online_submission: boolean
  attachment_name?: string | null
  attachment_url?: string | null
  status: 'Active' | 'Reviewing' | 'Closed'
  updated_count: number
  last_updated_at: string | null
  created_at: string
  submissions?: StudentSubmission[]
}

 interface TimetableDatabaseRow {
          id?: string;
          grade?: number | string;
          class_grade?: number | string;
          section?: string;
          teacher_code?: string;
          teacher_id?: string;
          teacher_name?: string;
          subject?: string;
          day_name?: string;
          time_range?: string;
          room?: string | number;
          period_number?: number | string;
        }

interface AssignedClassOption {
  className: string
  grade: number
  section: string
  subjects: { name: string; code: string }[]
}

// Har din ki alag routine structure
export interface DayScheduleItem {
  day: string
  timeRange: string
  period?: string | number
  room?: string
}

interface LoggedInTeacherState {
  id: string
  emp_code: string
  name: string
}

function parseClassIdentifier(className: string): { grade: number; section: string } {
  const gradeMatch = className.match(/\d+/)
  const grade = gradeMatch ? parseInt(gradeMatch[0], 10) : 1

  const sectionMatch =
    className.match(/[-_\s]([A-Za-z])$/) ||
    className.match(/\b([A-Za-z])\b$/)
  const section = sectionMatch ? sectionMatch[1].toUpperCase() : 'A'

  return { grade, section }
}

const WEEK_DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function TeacherAssignmentsPage() {
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([])
  const [assignedClasses, setAssignedClasses] = useState<AssignedClassOption[]>([])
  const [loadingSubjects, setLoadingSubjects] = useState(true)
  const [loadingAssignments, setLoadingAssignments] = useState(true)
  const [teacherSession, setTeacherSession] = useState<LoggedInTeacherState | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Har din ki alag list save hogi
  const [classSchedulesList, setClassSchedulesList] = useState<DayScheduleItem[]>([])
  const [loadingSchedule, setLoadingSchedule] = useState(false)

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState<AssignmentRecord | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Closed'>('All')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [createFile, setCreateFile] = useState<File | null>(null)
  const [editFile, setEditFile] = useState<File | null>(null)
  const createFileInputRef = useRef<HTMLInputElement | null>(null)
  const editFileInputRef = useRef<HTMLInputElement | null>(null)

  const [createForm, setCreateForm] = useState({
    title: '',
    taskType: 'assignment' as 'assignment' | 'homework',
    className: '',
    subject: '',
    totalMarks: 50,
    dueDate: '',
    description: '',
    attachmentName: null as string | null,
    attachmentUrl: null as string | null,
    allowOnlineSubmission: true,
  })

  const [editForm, setEditForm] = useState({
    title: '',
    taskType: 'assignment' as 'assignment' | 'homework',
    subject: '',
    className: '',
    totalMarks: 50,
    dueDate: '',
    description: '',
    attachmentName: null as string | null,
    attachmentUrl: null as string | null,
    allowOnlineSubmission: true,
    status: 'Active' as AssignmentRecord['status'],
  })

  const fetchAssignments = useCallback(async (teacherInfo: LoggedInTeacherState | null) => {
    setLoadingAssignments(true)
    try {
      let query = supabase
        .from('academic_assignments')
        .select(`
          *,
          submissions:assignment_submissions(*)
        `)
        .order('created_at', { ascending: false })

      if (teacherInfo?.emp_code) {
        query = query.eq('teacher_code', teacherInfo.emp_code)
      } else if (teacherInfo?.name) {
        query = query.ilike('teacher_name', `%${teacherInfo.name}%`)
      }

      const { data, error } = await query
      if (error) throw error
      setAssignments(data || [])
    } catch (err: unknown) {
      setErrorMessage(`Failed to load assignments: ${(err as Error).message}`)
    } finally {
      setLoadingAssignments(false)
    }
  }, [])

  // 1. Fetch exact schedule details separated day-by-day from school_timetables
  const fetchTimetableSchedule = useCallback(
    async (
      className: string,
      subjectName: string,
      teacherInfo?: LoggedInTeacherState | null
    ) => {
      if (!className) {
        setClassSchedulesList([])
        return
      }

      setLoadingSchedule(true)
      try {
        const { grade, section } = parseClassIdentifier(className)

        const { data, error } = await supabase
          .from('school_timetables')
          .select('*')
          .eq('section', section)

        if (error) {
          setClassSchedulesList([])
          return
        }

      

        if (data && data.length > 0) {
          let matchedRows = (data as TimetableDatabaseRow[]).filter((row) => {
            const rowGrade = parseInt(String(row.grade || row.class_grade || '').replace(/\D/g, ''), 10)
            return rowGrade === grade
          })

          if (teacherInfo && (teacherInfo.name || teacherInfo.emp_code)) {
            const empTarget = (teacherInfo.emp_code || '').toLowerCase().trim()
            const nameTarget = (teacherInfo.name || '').toLowerCase().trim()
            const firstName = nameTarget.split(' ')[0]

            const filteredByTeacher = matchedRows.filter((row) => {
              const rowCode = String(row.teacher_code || '').toLowerCase().trim()
              const rowId = String(row.teacher_id || '').toLowerCase().trim()
              const rowName = String(row.teacher_name || '').toLowerCase().trim()

              const codeMatch = empTarget ? rowCode.includes(empTarget) || rowId.includes(empTarget) : false
              const nameMatch = nameTarget
                ? rowName.includes(nameTarget) || nameTarget.includes(rowName) || (firstName && rowName.includes(firstName))
                : false

              return codeMatch || nameMatch
            })

            if (filteredByTeacher.length > 0) {
              matchedRows = filteredByTeacher
            }
          }

          if (subjectName) {
            const targetSubject = subjectName.toLowerCase().trim()
            const subMatched = matchedRows.filter((r) => {
              const rSub = String(r.subject || '').toLowerCase().trim()
              return rSub.includes(targetSubject) || targetSubject.includes(rSub)
            })
            if (subMatched.length > 0) {
              matchedRows = subMatched
            }
          }

          if (matchedRows.length > 0) {
            const dayMap = new Map<string, DayScheduleItem>()

            matchedRows.forEach((row) => {
              const d = row.day_name || 'Weekly'
              const time = row.time_range || '08:20 AM - 09:05 AM'
              const room = row.room ? `Room ${row.room}` : 'Classroom'
              const period = row.period_number ? `Period ${row.period_number}` : 'Scheduled Period'

              if (!dayMap.has(d)) {
                dayMap.set(d, {
                  day: d,
                  timeRange: time,
                  period: period,
                  room: room,
                })
              }
            })

            // Days ko standard order (Mon to Sat) ke mutabiq sort karein
            const sortedSchedule = Array.from(dayMap.values()).sort((a, b) => {
              const indexA = WEEK_DAYS_ORDER.indexOf(a.day)
              const indexB = WEEK_DAYS_ORDER.indexOf(b.day)
              if (indexA !== -1 && indexB !== -1) return indexA - indexB
              return a.day.localeCompare(b.day)
            })

            setClassSchedulesList(sortedSchedule)
          } else {
            setClassSchedulesList([])
          }
        } else {
          setClassSchedulesList([])
        }
      } catch {
        setClassSchedulesList([])
      } finally {
        setLoadingSchedule(false)
      }
    },
    []
  )

  // 2. Fetch Teacher's assigned classes & subjects DIRECTLY from school_timetables
  const fetchTeacherSubjects = useCallback(async () => {
    setLoadingSubjects(true)
    setErrorMessage(null)

    try {
      let teacherInfo: LoggedInTeacherState = { id: '', emp_code: '', name: '' }

      if (typeof window !== 'undefined') {
        const rawTeacher = localStorage.getItem('current_teacher')
        if (rawTeacher) {
          try {
            const parsed = JSON.parse(rawTeacher)
            teacherInfo = {
              id: parsed.id || '',
              emp_code: parsed.emp_code || parsed.empCode || '',
              name: parsed.full_name || parsed.name || parsed.teacher || parsed.username || '',
            }
            setTeacherSession(teacherInfo)
          } catch {}
        }
      }

      if (!teacherInfo.name && !teacherInfo.emp_code) {
        setErrorMessage('No active teacher session found. Please login.')
        setAssignedClasses([])
        setLoadingSubjects(false)
        return
      }

      await fetchAssignments(teacherInfo)

      const teacherName = (teacherInfo.name || '').toLowerCase().trim()
      const teacherEmp = (teacherInfo.emp_code || '').toLowerCase().trim()
      const teacherFirstName = teacherName.split(' ')[0]

      const { data: timetableData, error: timetableErr } = await supabase
        .from('school_timetables')
        .select('*')

      if (timetableErr) throw timetableErr

      if (timetableData && timetableData.length > 0) {
       const matchedTimetable = (timetableData as TimetableDatabaseRow[]).filter((row) => {
          const rowCode = String(row.teacher_code || '').toLowerCase().trim()
          const rowId = String(row.teacher_id || '').toLowerCase().trim()
          const rowName = String(row.teacher_name || '').toLowerCase().trim()

          const codeMatch = teacherEmp ? rowCode.includes(teacherEmp) || rowId.includes(teacherEmp) : false
          const nameMatch = teacherName
            ? rowName.includes(teacherName) || teacherName.includes(rowName) || (teacherFirstName && rowName.includes(teacherFirstName))
            : false

          return codeMatch || nameMatch
        })

        if (matchedTimetable.length > 0) {
          const groupedFromTimetable: { [key: string]: { name: string; code: string }[] } = {}

          matchedTimetable.forEach((row) => {
            const grVal = row.grade || row.class_grade
            const gradeStr = grVal ? `Grade ${grVal}` : 'Class'
            const sec = row.section ? `-${row.section}` : ''
            const cid = `${gradeStr}${sec}`.trim()
            const subName = row.subject || 'Subject'

            if (!groupedFromTimetable[cid]) groupedFromTimetable[cid] = []
            if (!groupedFromTimetable[cid].some((s) => s.name === subName)) {
              groupedFromTimetable[cid].push({ name: subName, code: '' })
            }
          })

          const classesList: AssignedClassOption[] = Object.keys(groupedFromTimetable).map((cid) => {
            const { grade, section } = parseClassIdentifier(cid)
            return {
              className: cid,
              grade,
              section,
              subjects: groupedFromTimetable[cid],
            }
          })

          setAssignedClasses(classesList)

          if (classesList.length > 0) {
            const firstClass = classesList[0]
            const firstSub = firstClass.subjects[0]?.name || ''
            const isSenior = firstClass.grade === 9 || firstClass.grade === 10

            setCreateForm((prev) => ({
              ...prev,
              className: firstClass.className,
              subject: firstSub,
              taskType: isSenior ? 'assignment' : 'homework',
              allowOnlineSubmission: isSenior,
              totalMarks: isSenior ? 50 : 0,
            }))
            fetchTimetableSchedule(firstClass.className, firstSub, teacherInfo)
          }
        } else {
          setErrorMessage(`No assigned timetable slots found for faculty member: "${teacherInfo.name || teacherInfo.emp_code}".`)
          setAssignedClasses([])
        }
      } else {
        setErrorMessage('No timetable records found in the institutional database.')
        setAssignedClasses([])
      }
    } catch (err: unknown) {
      setErrorMessage(`Error: ${ (err as Error).message || 'Could not load timetable data' }`)
      setAssignedClasses([])
    } finally {
      setLoadingSubjects(false)
    }
  }, [fetchAssignments, fetchTimetableSchedule])

  useEffect(() => {
    fetchTeacherSubjects()
  }, [fetchTeacherSubjects])

  const isSeniorClass = (className: string) => {
    const { grade } = parseClassIdentifier(className)
    return grade === 9 || grade === 10
  }

  const availableSubjectsForSelectedClass = useMemo(() => {
    const found = assignedClasses.find((c) => c.className === createForm.className)
    return found ? found.subjects : []
  }, [assignedClasses, createForm.className])

  const uploadAttachment = async (file: File): Promise<{ fileName: string; fileUrl: string } | null> => {
    try {
      const extension = file.name.substring(file.name.lastIndexOf('.'))
      const baseName = file.name
        .substring(0, file.name.lastIndexOf('.'))
        .replace(/[^a-zA-Z0-9_-]/g, '_')

      const uniquePath = `assignments/${Date.now()}_${baseName}${extension}`

      const { error: uploadError } = await supabase.storage
        .from('assignment_attachments')
        .upload(uniquePath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type || 'application/octet-stream',
        })

      if (uploadError) throw uploadError

      const { data } = supabase.storage
        .from('assignment_attachments')
        .getPublicUrl(uniquePath)

      return { fileName: file.name, fileUrl: data.publicUrl }
    } catch (err: unknown) {
      throw new Error((err as Error).message || 'File upload failed')
    }
  }

  const handleCreateClassChange = (selectedClassName: string) => {
    const isSenior = isSeniorClass(selectedClassName)
    const found = assignedClasses.find((c) => c.className === selectedClassName)
    const firstSubject = found && found.subjects.length > 0 ? found.subjects[0].name : ''

    setCreateForm((prev) => ({
      ...prev,
      className: selectedClassName,
      subject: firstSubject,
      taskType: isSenior ? 'assignment' : 'homework',
      totalMarks: isSenior ? 50 : 0,
      allowOnlineSubmission: isSenior,
    }))

    fetchTimetableSchedule(selectedClassName, firstSubject, teacherSession)
  }

  const handleCreateSubjectChange = (newSubject: string) => {
    setCreateForm((prev) => ({ ...prev, subject: newSubject }))
    fetchTimetableSchedule(createForm.className, newSubject, teacherSession)
  }

  const handleTaskTypeChange = (type: 'assignment' | 'homework') => {
    if (type === 'homework') {
      setCreateForm((prev) => ({
        ...prev,
        taskType: 'homework',
        allowOnlineSubmission: false,
        totalMarks: 0,
      }))
    } else {
      setCreateForm((prev) => ({
        ...prev,
        taskType: 'assignment',
        allowOnlineSubmission: true,
        totalMarks: prev.totalMarks === 0 ? 50 : prev.totalMarks,
      }))
    }
  }

  const handleOpenEdit = (assignment: AssignmentRecord) => {
    setEditingAssignment(assignment)
    setEditFile(null)
    setEditForm({
      title: assignment.title,
      taskType: assignment.task_type,
      subject: assignment.subject_name,
      className: `Grade ${assignment.grade}-${assignment.section}`,
      totalMarks: assignment.total_marks,
      dueDate: assignment.due_date,
      description: assignment.description || '',
      attachmentName: assignment.attachment_name || null,
      attachmentUrl: assignment.attachment_url || null,
      allowOnlineSubmission: assignment.allow_online_submission,
      status: assignment.status,
    })
  }

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!createForm.title || !createForm.dueDate) return

    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      let attachmentName = createForm.attachmentName
      let attachmentUrl = createForm.attachmentUrl

      if (createFile) {
        const uploadRes = await uploadAttachment(createFile)
        if (uploadRes) {
          attachmentName = uploadRes.fileName
          attachmentUrl = uploadRes.fileUrl
        }
      }

      const { grade, section } = parseClassIdentifier(createForm.className)
      const isSenior = grade === 9 || grade === 10
      const validatedTaskType = isSenior ? createForm.taskType : 'homework'
      const validatedOnlineSub = isSenior ? createForm.allowOnlineSubmission : false
      const teacherDisplayName = teacherSession?.name || 'Faculty Member'

      const assignmentPayload = {
        teacher_id: teacherSession?.id && teacherSession.id.length === 36 ? teacherSession.id : null,
        teacher_code: teacherSession?.emp_code || null,
        teacher_name: teacherDisplayName,
        title: createForm.title.trim(),
        description: createForm.description?.trim() || null,
        task_type: validatedTaskType,
        grade,
        section,
        subject_name: createForm.subject,
        total_marks: validatedTaskType === 'homework' ? 0 : Number(createForm.totalMarks),
        due_date: createForm.dueDate,
        allow_online_submission: validatedOnlineSub,
        attachment_name: attachmentName,
        attachment_url: attachmentUrl,
        status: 'Active',
      }

      const { data: createdAssignment, error: assignmentError } = await supabase
        .from('academic_assignments')
        .insert([assignmentPayload])
        .select(`*, submissions:assignment_submissions(*)`)
        .single()

      if (assignmentError) throw assignmentError

      const notifCategory = validatedTaskType === 'homework' ? 'Homework' : 'Assignment'
      const notificationTitle = `New ${notifCategory}: ${createForm.subject} from ${teacherDisplayName}`

      const notificationPayload = {
        assignment_id: createdAssignment.id,
        grade,
        section,
        title: notificationTitle,
        task_type: validatedTaskType,
        subject_name: createForm.subject,
        teacher_name: teacherDisplayName,
        due_date: createForm.dueDate,
        read_by: [],
      }

      const { error: notifError } = await supabase
        .from('homework_and_assignment_notifications')
        .insert([notificationPayload])

      if (notifError) {
        console.warn('Notification insert log:', notifError.message)
      }

      setAssignments((prev) => [createdAssignment, ...prev])
      setIsCreateOpen(false)
      setCreateFile(null)
      setCreateForm((prev) => ({
        ...prev,
        title: '',
        dueDate: '',
        description: '',
        attachmentName: null,
        attachmentUrl: null,
      }))
    } catch (err: unknown) {
      setErrorMessage(`Failed to create assignment: ${(err as Error).message || 'Server error'}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingAssignment) return

    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      let attachmentName = editForm.attachmentName
      let attachmentUrl = editForm.attachmentUrl

      if (editFile) {
        const uploadRes = await uploadAttachment(editFile)
        if (uploadRes) {
          attachmentName = uploadRes.fileName
          attachmentUrl = uploadRes.fileUrl
        }
      }

      const { error } = await supabase
        .from('academic_assignments')
        .update({
          title: editForm.title.trim(),
          description: editForm.description?.trim() || null,
          due_date: editForm.dueDate,
          total_marks: editForm.taskType === 'homework' ? 0 : Number(editForm.totalMarks),
          status: editForm.status,
          attachment_name: attachmentName,
          attachment_url: attachmentUrl,
        })
        .eq('id', editingAssignment.id)

      if (error) throw error

      await fetchAssignments(teacherSession)
      setEditingAssignment(null)
    } catch (err: unknown) {
      setErrorMessage(`Failed to update assignment: ${(err as Error).message}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteAssignment = async (id: string) => {
    if (!confirm('Are you sure you want to delete this task? Submissions will also be removed.')) return

    try {
      const { error } = await supabase
        .from('academic_assignments')
        .delete()
        .eq('id', id)

      if (error) throw error

      setAssignments((prev) => prev.filter((a) => a.id !== id))
    } catch (err: unknown) {
      alert(`Could not delete assignment: ${(err as Error).message}`)
    }
  }

  const filteredAssignments = useMemo(() => {
    return assignments.filter((item) => {
      const classStr = `Grade ${item.grade}-${item.section}`
      const matchesSearch =
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        classStr.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.subject_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.task_type.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesStatus = statusFilter === 'All' || item.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [assignments, searchQuery, statusFilter])

  return (
    <>
      <PageHeader
        title="Assignments & Homework"
        description="Assigned classes and timetable schedule verified directly with your institutional database."
        action={
          <button
            onClick={() => {
              setIsCreateOpen(true)
              if (createForm.className && createForm.subject) {
                fetchTimetableSchedule(createForm.className, createForm.subject, teacherSession)
              }
            }}
            disabled={assignedClasses.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus size={16} /> Assign New Task
          </button>
        }
      />

      {errorMessage && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-3">
          <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <strong className="font-semibold block mb-0.5">Notice:</strong>
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={fetchTeacherSubjects}
            className="px-2.5 py-1 bg-white border border-rose-300 rounded-lg text-rose-700 hover:bg-rose-100 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-2.5 text-slate-400" size={16} />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, subject, class, or type..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-teal-500 shadow-sm"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchTeacherSubjects}
            disabled={loadingSubjects || loadingAssignments}
            title="Refresh database records"
            className="p-2 border border-slate-200 bg-white rounded-xl text-slate-600 hover:text-teal-700 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={15} className={loadingSubjects || loadingAssignments ? 'animate-spin text-teal-700' : ''} />
          </button>

          {(['All', 'Active', 'Closed'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                statusFilter === tab
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {loadingAssignments ? (
        <div className="py-20 flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-teal-700 mb-2" />
          <p className="text-xs font-medium text-slate-500">Loading assignments and records...</p>
        </div>
      ) : filteredAssignments.length === 0 ? (
        <div className="py-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
          <BookOpen className="w-10 h-10 stroke-[1.2] mx-auto mb-2 text-slate-300" />
          <p className="text-sm font-semibold text-slate-600">No tasks published yet</p>
          <p className="text-xs text-slate-400 mt-1">Click &quot;Assign New Task&quot; to give homework or assignments to your classes.</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredAssignments.map((assignment) => {
            const isHomework = assignment.task_type === 'homework'
            const subs = assignment.submissions || []
            const totalStudents = subs.length
            const submittedCount = subs.filter(
              (s) => s.status === 'Submitted' || s.status === 'Late'
            ).length
            const percentage = totalStudents > 0 ? Math.round((submittedCount / totalStudents) * 100) : 0

            return (
              <Card key={assignment.id} className="p-5 flex flex-col justify-between hover:border-slate-300 transition">
                <div>
                  {assignment.updated_count > 0 && (
                    <div className="mb-3.5 flex items-center justify-between rounded-lg bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-900 border border-amber-200/60">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <RefreshCw size={12} className="text-amber-700" />
                        Updated: {assignment.updated_count} {assignment.updated_count === 1 ? 'time' : 'times'}
                      </span>
                      {assignment.last_updated_at && (
                        <span className="text-[10px] text-amber-700">
                          {new Date(assignment.last_updated_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-3">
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
                      <Pill tone="blue">{`Grade ${assignment.grade}-${assignment.section}`}</Pill>
                      <Pill tone="slate">{assignment.subject_name}</Pill>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Pill tone={assignment.status === 'Active' ? 'green' : 'slate'}>
                        {assignment.status}
                      </Pill>
                      <button
                        onClick={() => handleOpenEdit(assignment)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700 transition cursor-pointer"
                        title="Edit Task & Deadline"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button
                        onClick={() => handleDeleteAssignment(assignment.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                        title="Delete Task"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <h3 className="mt-3 text-sm font-bold text-slate-900 leading-snug">
                    {assignment.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {assignment.description || 'No description provided.'}
                  </p>

                  {assignment.attachment_name && (
                    <div className="mt-3">
                      {assignment.attachment_url ? (
                        <a
                          href={assignment.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-100 bg-teal-50/60 px-2.5 py-1 text-[11px] font-medium text-teal-800 hover:underline"
                        >
                          <Paperclip size={12} className="text-teal-700" />
                          <span className="truncate max-w-[200px]">{assignment.attachment_name}</span>
                          <ExternalLink size={10} />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                          <Paperclip size={12} />
                          <span className="truncate max-w-[200px]">{assignment.attachment_name}</span>
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-3">
                    <span className="flex items-center gap-1.5 font-medium text-slate-700">
                      <Calendar size={14} className="text-teal-700" /> Deadline: {assignment.due_date}
                    </span>
                    <span className="font-semibold text-slate-700">
                      {isHomework ? (
                        <span className="text-slate-500 font-normal">Physical Check</span>
                      ) : (
                        `${assignment.total_marks} Marks`
                      )}
                    </span>
                  </div>

                  {!isHomework && assignment.allow_online_submission ? (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium text-slate-600">Submissions</span>
                        <span className="font-bold text-teal-800">
                          {submittedCount} {totalStudents > 0 ? `/ ${totalStudents} (${percentage}%)` : 'Received'}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            percentage === 100 ? 'bg-emerald-600' : 'bg-teal-600'
                          }`}
                          style={{ width: `${Math.min(percentage || (submittedCount > 0 ? 100 : 0), 100)}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 text-[11px] text-slate-600 flex items-center gap-2">
                      <CheckCircle2 size={14} className="text-teal-700 shrink-0" />
                      <span>Physical homework check (Notebook/Diary) in class</span>
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4 flex gap-2">
                  {!isHomework && assignment.allow_online_submission ? (
                    <Link
                      href={`/teacher/assignments/${assignment.id}`}
                      className="flex flex-1 items-center justify-start px-3 gap-2 rounded-xl bg-teal-50 py-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition"
                    >
                      <Eye size={15} /> Review Submissions ({subs.length}) <ExternalLink size={13} />
                    </Link>
                  ) : (
                    <div className="flex flex-1 items-center justify-start px-3 gap-2 rounded-xl bg-slate-100 py-2.5 text-xs font-semibold text-slate-700">
                      <BookOpen size={15} /> Physical Mode
                    </div>
                  )}
                  <button
                    onClick={() => handleOpenEdit(assignment)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-teal-300 hover:text-teal-700 transition cursor-pointer"
                    title="Quick Edit"
                  >
                    <Edit3 size={15} />
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* CREATE TASK MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Assign Homework / Task</h2>
               
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="flex flex-col gap-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="font-semibold text-slate-700">
                  Your Assigned Class *
                  <select
                    value={createForm.className}
                    onChange={(e) => handleCreateClassChange(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs outline-none focus:border-teal-500 bg-white"
                  >
                    {assignedClasses.length === 0 ? (
                      <option value="">No classes found</option>
                    ) : (
                      assignedClasses.map((ac, idx) => (
                        <option key={idx} value={ac.className}>
                          {ac.className}
                        </option>
                      ))
                    )}
                  </select>
                </label>

                <label className="font-semibold text-slate-700">
                  Subject *
                  <select
                    value={createForm.subject}
                    onChange={(e) => handleCreateSubjectChange(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs outline-none focus:border-teal-500 bg-white"
                  >
                    {availableSubjectsForSelectedClass.map((sub, idx) => (
                      <option key={idx} value={sub.name}>
                        {sub.name} {sub.code ? `(${sub.code})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* TIMETABLE ROUTINE DETAILS - HAR DIN KO ALAG ALAG SHOW KAR RAHA HAI */}
              {loadingSchedule ? (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center gap-2 text-slate-500 text-xs">
                  <Loader2 size={14} className="animate-spin text-teal-700" />
                  <span>Loading class routine schedule...</span>
                </div>
              ) : classSchedulesList.length > 0 ? (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/40 p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between border-b border-teal-200/60 pb-2">
                    <span className="flex items-center gap-1.5 font-bold text-teal-900 text-[12px]">
                      <CalendarDays size={14} className="text-teal-700" />
                      Class Schedule: {createForm.className} ({createForm.subject})
                    </span>
                    <span className="text-[8px] whitespace-nowrap font-semibold text-teal-800 bg-teal-100/80 px-2 py-0.5 rounded-full">
                      {classSchedulesList.length} {classSchedulesList.length === 1 ? 'Day' : 'Days'} / Week
                    </span>
                  </div>

                  {/* Har din ko alag clean card box me display */}
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                    {classSchedulesList.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-teal-100 shadow-2xs hover:border-teal-300 transition"
                      >
                        {/* Day & Period */}
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md font-extrabold text-[11px] bg-teal-700 text-white min-w-[75px] text-center">
                            {item.day}
                          </span>
                          <span className="text-[9px] font-bold text-slate-700">
                            {item.period}
                          </span>
                        </div>

                        {/* Timing & Room */}
                        <div className="flex items-center gap-3 self-end sm:self-auto text-[11px]">
                          <span className="flex items-center gap-1 text-[10px] font-mono font-semibold text-teal-900 bg-teal-50/80 px-2 py-0.5 rounded border border-teal-200/50">
                            <Clock size={11} className="text-teal-700" />
                            {item.timeRange}
                          </span>
                          <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-700 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                            <MapPin size={11} className="text-slate-500" />
                            {item.room}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-[11px] flex items-center gap-2">
                  <Info size={15} className="text-amber-700 shrink-0" />
                  <span>
                    No scheduled timetable slots found for {createForm.className} with subject &quot;{createForm.subject}&quot;.
                  </span>
                </div>
              )}

              <div>
                <span className="block font-semibold text-slate-700 mb-1.5">
                  Task Category
                </span>
                {isSeniorClass(createForm.className) ? (
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => handleTaskTypeChange('homework')}
                      className={`py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                        createForm.taskType === 'homework'
                          ? 'bg-white text-teal-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Daily Homework (Notebook)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTaskTypeChange('assignment')}
                      className={`py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                        createForm.taskType === 'assignment'
                          ? 'bg-teal-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Assignment (Graded & Online)
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200/80 p-2.5 text-[11px] text-amber-900 font-medium">
                    <Info size={15} className="text-amber-700 shrink-0" />
                    <span>
                      Standard Daily Homework locked for {createForm.className}. Online graded assignments are only permitted for Senior classes (Grade 9 & 10).
                    </span>
                  </div>
                )}
              </div>

              <label className="font-semibold text-slate-700">
                Title *
                <input
                  required
                  placeholder={
                    createForm.taskType === 'homework'
                      ? 'e.g. Chapter 4 Exercise Questions'
                      : 'e.g. Lab Experiment Report & Findings'
                  }
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-teal-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="font-semibold text-slate-700">
                  Submission Deadline *
                  <input
                    type="date"
                    required
                    value={createForm.dueDate}
                    onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-teal-500"
                  />
                </label>

                {createForm.taskType === 'assignment' ? (
                  <label className="font-semibold text-slate-700">
                    Total Marks (Graded) *
                    <input
                      type="number"
                      min={5}
                      required
                      value={createForm.totalMarks}
                      onChange={(e) => setCreateForm({ ...createForm, totalMarks: Number(e.target.value) })}
                      className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-teal-500"
                    />
                  </label>
                ) : (
                  <div className="flex flex-col justify-center">
                    <span className="font-semibold text-slate-700">Submission Mode</span>
                    <span className="mt-1.5 flex items-center h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-xs">
                      Physical Check (Notebook/Diary)
                    </span>
                  </div>
                )}
              </div>

              <label className="font-semibold text-slate-700">
                Instructions / Questions
                <textarea
                  rows={3}
                  placeholder="Add details, questions, book page numbers..."
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-xs outline-none focus:border-teal-500"
                />
              </label>

              <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                <p className="font-semibold text-slate-700 mb-1.5">
                  Attach Question Paper or Reference Document (Optional)
                </p>
                <input
                  type="file"
                  ref={createFileInputRef}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      setCreateFile(file)
                      setCreateForm((prev) => ({ ...prev, attachmentName: file.name }))
                    }
                  }}
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt"
                  className="hidden"
                />

                {createForm.attachmentName ? (
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-2.5">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText size={16} className="text-teal-700 shrink-0" />
                      <span className="truncate text-xs font-medium text-slate-800">
                        {createForm.attachmentName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateFile(null)
                        setCreateForm((prev) => ({ ...prev, attachmentName: null, attachmentUrl: null }))
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      title="Remove Attachment"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => createFileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 p-3.5 text-center text-slate-600 hover:border-teal-400 hover:bg-teal-50/30 transition cursor-pointer"
                  >
                    <UploadCloud size={20} className="text-slate-400" />
                    <span className="font-semibold text-slate-700">
                      Click to upload question paper or study material
                    </span>
                    <span className="text-[10px] text-slate-400">PDF, DOC, DOCX up to 15MB</span>
                  </button>
                )}
              </div>

              <div className="mt-2 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  disabled={isSubmitting}
                  className="rounded-xl px-4 py-2.5 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-teal-700 px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-teal-800 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 size={14} className="animate-spin" />}
                  Publish {createForm.taskType === 'homework' ? 'Homework' : 'Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editingAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Edit {editingAssignment.task_type === 'homework' ? 'Homework' : 'Assignment'}
                </h2>
                <p className="text-xs text-slate-400">Update deadline, attached worksheet, or instructions.</p>
              </div>
              <button
                onClick={() => setEditingAssignment(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="flex flex-col gap-3.5 text-xs">
              <label className="font-semibold text-slate-700">
                Title
                <input
                  required
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-teal-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="font-semibold text-slate-700">
                  Class
                  <input
                    disabled
                    value={editForm.className}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs bg-slate-100 text-slate-500"
                  />
                </label>

                <label className="font-semibold text-slate-700">
                  Subject
                  <input
                    disabled
                    value={editForm.subject}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs bg-slate-100 text-slate-500"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="font-semibold text-slate-700">
                  Deadline *
                  <input
                    type="date"
                    required
                    value={editForm.dueDate}
                    onChange={(e) => setEditForm({ ...editForm, dueDate: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-xl border border-teal-300 bg-teal-50/30 px-3 text-xs outline-none focus:border-teal-600 font-semibold text-teal-900"
                  />
                </label>

                {editForm.taskType === 'assignment' ? (
                  <label className="font-semibold text-slate-700">
                    Total Marks
                    <input
                      type="number"
                      min={5}
                      value={editForm.totalMarks}
                      onChange={(e) => setEditForm({ ...editForm, totalMarks: Number(e.target.value) })}
                      className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-teal-500"
                    />
                  </label>
                ) : (
                  <div className="flex flex-col justify-center">
                    <span className="font-semibold text-slate-700">Mode</span>
                    <span className="mt-1.5 flex items-center h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-xs">
                      Physical
                    </span>
                  </div>
                )}

                <label className="font-semibold text-slate-700">
                  Status
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as AssignmentRecord['status'] })}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs outline-none focus:border-teal-500 bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Closed">Closed</option>
                  </select>
                </label>
              </div>

              <label className="font-semibold text-slate-700">
                Instructions
                <textarea
                  rows={3}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-xs outline-none focus:border-teal-500"
                />
              </label>

              <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                <p className="font-semibold text-slate-700 mb-2">Attached Document / PDF</p>
                <input
                  type="file"
                  ref={editFileInputRef}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      setEditFile(file)
                      setEditForm((prev) => ({ ...prev, attachmentName: file.name }))
                    }
                  }}
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt"
                  className="hidden"
                />

                {editForm.attachmentName ? (
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-2.5">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText size={16} className="text-teal-700 shrink-0" />
                      <span className="truncate text-xs font-medium text-slate-800">
                        {editForm.attachmentName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditFile(null)
                        setEditForm((prev) => ({ ...prev, attachmentName: null, attachmentUrl: null }))
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      title="Remove Attachment"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => editFileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 p-3 text-slate-600 hover:border-teal-400 hover:bg-teal-50/30 transition cursor-pointer"
                  >
                    <UploadCloud size={16} className="text-slate-400" />
                    <span>Upload new worksheet / PDF document</span>
                  </button>
                )}
              </div>

              <div className="mt-2 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingAssignment(null)}
                  disabled={isSubmitting}
                  className="rounded-xl px-4 py-2.5 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-teal-700 px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-teal-800 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 size={14} className="animate-spin" />}
                  Save & Update Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}