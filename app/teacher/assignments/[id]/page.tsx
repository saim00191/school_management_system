'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileText,
  Filter,
  RefreshCw,
  Search,
  Send,
  UserCheck,
  UserX,
} from 'lucide-react'
import { Card, PageHeader, Pill } from '@/components/teacher-portal/shell'

interface StudentSubmission {
  studentId: string
  rollNumber: string
  name: string
  avatar: string
  submittedAt: string | null
  status: 'Submitted' | 'Late' | 'Pending'
  fileUrl?: string
  obtainedMarks?: number | ''
  feedback?: string
}

const mockAssignmentDetail = {
  id: 'asg-1',
  title: "Newton's Laws of Motion & Real World Dynamics",
  subject: 'Physics',
  className: 'Grade 10-A',
  totalMarks: 50,
  dueDate: '2026-10-15',
  updatedCount: 1,
  lastUpdatedAt: '13 Oct 2026, 05:40 PM',
  description:
    'Solve the theoretical problems from chapter 4 (pages 45-47). Make sure to attach graphs, friction calculations, and real-world experiments observed in Lab 2.',
  submissions: [
    { studentId: 'st-1', rollNumber: '101', name: 'Ayesha Khan', avatar: 'AK', submittedAt: '12 Oct 2026, 04:30 PM', status: 'Submitted', fileUrl: 'newton_laws_ayesha.pdf', obtainedMarks: 46, feedback: 'Well structured and clear diagrams.' },
    { studentId: 'st-2', rollNumber: '102', name: 'Hamza Ahmed', avatar: 'HA', submittedAt: '13 Oct 2026, 09:15 AM', status: 'Submitted', fileUrl: 'hamza_physics_assign.pdf', obtainedMarks: '', feedback: '' },
    { studentId: 'st-3', rollNumber: '103', name: 'Maryam Fatima', avatar: 'MF', submittedAt: null, status: 'Pending' },
    { studentId: 'st-4', rollNumber: '104', name: 'Usman Raza', avatar: 'UR', submittedAt: '13 Oct 2026, 11:20 AM', status: 'Late', fileUrl: 'usman_report.pdf', obtainedMarks: 38, feedback: 'Formulas missing in question 3.' },
    { studentId: 'st-5', rollNumber: '105', name: 'Hira Shah', avatar: 'HS', submittedAt: null, status: 'Pending' },
    { studentId: 'st-6', rollNumber: '106', name: 'Daniyal Ali', avatar: 'DA', submittedAt: '11 Oct 2026, 02:00 PM', status: 'Submitted', fileUrl: 'daniyal_dynamics.docx', obtainedMarks: 42, feedback: 'Good effort.' },
  ] as StudentSubmission[],
}

export default function AssignmentDetailPage() {
  const params = useParams()
  const router = useRouter()

  const [assignment, setAssignment] = useState(mockAssignmentDetail)
  const [tab, setTab] = useState<'All' | 'Submitted' | 'Pending'>('All')
  const [search, setSearch] = useState('')

  // Mark & feedback updates
  const handleUpdateGrade = (studentId: string, markValue: string, feedbackValue: string) => {
    setAssignment((prev) => ({
      ...prev,
      submissions: prev.submissions.map((sub) => {
        if (sub.studentId === studentId) {
          return {
            ...sub,
            obtainedMarks: markValue === '' ? '' : Math.min(Number(markValue), prev.totalMarks),
            feedback: feedbackValue,
          }
        }
        return sub
      }),
    }))
  }

  // Filter students
  const filteredSubmissions = useMemo(() => {
    return assignment.submissions.filter((sub) => {
      const matchesTab =
        tab === 'All'
          ? true
          : tab === 'Submitted'
          ? sub.status === 'Submitted' || sub.status === 'Late'
          : sub.status === 'Pending'

      const matchesSearch =
        sub.name.toLowerCase().includes(search.toLowerCase()) ||
        sub.rollNumber.includes(search)

      return matchesTab && matchesSearch
    })
  }, [assignment.submissions, tab, search])

  const submittedCount = assignment.submissions.filter((s) => s.status !== 'Pending').length
  const pendingCount = assignment.submissions.filter((s) => s.status === 'Pending').length
  const gradedCount = assignment.submissions.filter((s) => typeof s.obtainedMarks === 'number').length

  return (
    <>
      {/* Back button */}
      <div className="mb-4">
        <Link
          href="/teacher/assignments"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-teal-700 transition"
        >
          <ArrowLeft size={15} /> Back to All Assignments
        </Link>
      </div>

      <PageHeader
        title={assignment.title}
        eyebrow={`${assignment.className} • ${assignment.subject}`}
        description="Detailed student submission portal. Review uploaded files, assign marks, and view unsubmitted students."
        action={
          <div className="flex items-center gap-2">
            <button
              onClick={() => alert('Sending bulk deadline reminder to all pending students via SMS/Portal.')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-700 shadow-sm"
            >
              <Send size={14} /> Send Reminder to Pending ({pendingCount})
            </button>
          </div>
        }
      />

      {/* Overview & Update Notice Card */}
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr] mb-6">
        <Card className="p-6">
          {assignment.updatedCount > 0 && (
            <div className="mb-4 inline-flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-1.5 text-xs font-medium text-amber-900 border border-amber-200/70">
              <RefreshCw size={13} className="text-amber-700" />
              <span>
                <b>Updated {assignment.updatedCount} times</b> • Last changed on {assignment.lastUpdatedAt}
              </span>
            </div>
          )}

          <h3 className="text-sm font-bold text-slate-900">Task Instructions</h3>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
            {assignment.description}
          </p>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl border border-slate-100 p-3">
              <p className="text-slate-400">Class Deadline</p>
              <p className="mt-1 font-bold text-slate-800">{assignment.dueDate}</p>
            </div>
            <div className="rounded-xl border border-slate-100 p-3">
              <p className="text-slate-400">Maximum Marks</p>
              <p className="mt-1 font-bold text-slate-800">{assignment.totalMarks} Marks</p>
            </div>
            <div className="rounded-xl border border-slate-100 p-3">
              <p className="text-slate-400">Submission Rate</p>
              <p className="mt-1 font-bold text-teal-700">
                {Math.round((submittedCount / assignment.submissions.length) * 100)}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 p-3">
              <p className="text-slate-400">Marked / Graded</p>
              <p className="mt-1 font-bold text-slate-800">{gradedCount} Students</p>
            </div>
          </div>
        </Card>

        {/* Quick Submission Metrics */}
        <Card className="p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Submission Progress</h3>
            <p className="mt-1 text-xs text-slate-400">Overview of current student responses</p>

            <div className="mt-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-slate-600">
                  <UserCheck size={16} className="text-emerald-600" /> Submitted
                </span>
                <b className="text-slate-900">{submittedCount} students</b>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100">
                <div
                  className="h-2 rounded-full bg-emerald-500"
                  style={{ width: `${(submittedCount / assignment.submissions.length) * 100}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs pt-2">
                <span className="flex items-center gap-2 font-medium text-slate-600">
                  <UserX size={16} className="text-rose-500" /> Missing / Pending
                </span>
                <b className="text-slate-900">{pendingCount} students</b>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100">
                <div
                  className="h-2 rounded-full bg-rose-400"
                  style={{ width: `${(pendingCount / assignment.submissions.length) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-teal-50 p-3.5 text-xs text-teal-800">
            All submitted files are scanned and available for preview and scoring below.
          </div>
        </Card>
      </div>

      {/* Detailed Submissions Table */}
      <Card>
        {/* Table Controls */}
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setTab('All')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'All' ? 'bg-teal-700 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              All Enrolled ({assignment.submissions.length})
            </button>
            <button
              onClick={() => setTab('Submitted')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'Submitted' ? 'bg-teal-700 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              Submitted ({submittedCount})
            </button>
            <button
              onClick={() => setTab('Pending')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'Pending' ? 'bg-teal-700 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              Not Submitted ({pendingCount})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by student name or roll..."
              className="h-9 w-full rounded-xl border border-slate-200 pl-8 pr-3 text-xs outline-none focus:border-teal-500"
            />
          </div>
        </div>

        {/* Records */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-400">
              <tr>
                <th className="px-5 py-3.5 font-medium">Roll #</th>
                <th className="px-5 py-3.5 font-medium">Student Name</th>
                <th className="px-5 py-3.5 font-medium">Turned In Date</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">Submitted Document</th>
                <th className="px-5 py-3.5 font-medium">Marks (/{assignment.totalMarks})</th>
                <th className="px-5 py-3.5 font-medium">Teacher Feedback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSubmissions.map((sub) => (
                <tr key={sub.studentId} className="hover:bg-slate-50/60 transition">
                  <td className="px-5 py-4 font-mono font-semibold text-slate-500">{sub.rollNumber}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-7 items-center justify-center rounded-full bg-teal-100 text-[10px] font-bold text-teal-800">
                        {sub.avatar}
                      </div>
                      <span className="font-semibold text-slate-800">{sub.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-slate-500 font-mono text-[11px]">
                    {sub.submittedAt ?? <span className="text-slate-300">—</span>}
                  </td>
                  <td className="px-5 py-4">
                    <Pill tone={sub.status === 'Submitted' ? 'green' : sub.status === 'Late' ? 'amber' : 'rose'}>
                      {sub.status}
                    </Pill>
                  </td>
                  <td className="px-5 py-4">
                    {sub.fileUrl ? (
                      <a
                        href="#"
                        onClick={(e) => {
                          e.preventDefault()
                          alert(`Downloading file: ${sub.fileUrl}`)
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-teal-700 hover:bg-teal-50"
                      >
                        <FileText size={13} /> {sub.fileUrl}
                      </a>
                    ) : (
                      <span className="text-slate-400 italic text-[11px]">No file submitted</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    {sub.status !== 'Pending' ? (
                      <input
                        type="number"
                        min={0}
                        max={assignment.totalMarks}
                        value={sub.obtainedMarks}
                        placeholder="Marks"
                        onChange={(e) => handleUpdateGrade(sub.studentId, e.target.value, sub.feedback || '')}
                        className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-800 outline-none focus:border-teal-500"
                      />
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    {sub.status !== 'Pending' ? (
                      <input
                        type="text"
                        value={sub.feedback || ''}
                        placeholder="Add remarks..."
                        onChange={(e) =>
                          handleUpdateGrade(sub.studentId, String(sub.obtainedMarks ?? ''), e.target.value)
                        }
                        className="h-8 w-full min-w-44 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-700 outline-none focus:border-teal-500"
                      />
                    ) : (
                      <span className="text-slate-400 italic text-[11px]">Awaiting submission</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}