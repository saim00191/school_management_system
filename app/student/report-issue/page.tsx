'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  AlertCircle,
  CheckCircle2,
  Send,
  Loader2,
  HelpCircle,
  Sparkles,
  ArrowRight,
  UserCheck,
  Clock,
  Clock3,
  XCircle,
  MessageSquare,
  RefreshCw,
  FolderOpen,
  GraduationCap,
  Eye,
  X,
  CalendarCheck,
  Calendar
} from 'lucide-react';

interface StudentData {
  name: string;
  email: string;
  rollNo: string;
  department: string;
  classSection: string;
}

interface IssueReport {
  id: string;
  roll_number: string;
  student_name: string;
  class_section: string | null;
  department: string | null;
  title: string;
  category: string;
  priority: string;
  description: string;
  status: 'pending' | 'in_progress' | 'resolved' | 'rejected';
  admin_remarks: string | null;
  created_at: string;
  updated_at: string;
}

export default function StudentReportIssuesPage() {
  const [student, setStudent] = useState<StudentData | null>(null);
  const [loadingStudent, setLoadingStudent] = useState(true);

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Academics');
  const [priority, setPriority] = useState('Medium');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Status & History states
  const [issues, setIssues] = useState<IssueReport[]>([]);
  const [fetchingIssues, setFetchingIssues] = useState(false);

  // Modals state
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [ticketId, setTicketId] = useState('');
  const [selectedIssueDetail, setSelectedIssueDetail] = useState<IssueReport | null>(null);

  // 1. Fetch student submitted issues
  const fetchStudentIssues = useCallback(async (rollNo: string) => {
    if (!rollNo) return;
    setFetchingIssues(true);
    try {
      const { data, error } = await supabase
        .from('issue_reports')
        .select('*')
        .eq('roll_number', rollNo)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setIssues(data as IssueReport[]);
      }
    } catch (err) {
      console.error('Error loading issues:', err);
    } finally {
      setFetchingIssues(false);
    }
  }, []);

  // 2. Extract student details and combine Grade & Section
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const rawStudent = localStorage.getItem('current_student');
    if (!rawStudent) {
      setErrorMsg('No active student session found. Please log in first.');
      setLoadingStudent(false);
      return;
    }

    try {
      const parsed = JSON.parse(rawStudent);
      const rollNo = parsed.roll_no || parsed.rollNo || parsed.roll_number || '';
      const name = parsed.name || parsed.fullName || parsed.full_name || 'Enrolled Student';
      const email = parsed.email || parsed.student_email || 'student@campus.edu';
      const department = parsed.department || parsed.dept || 'General';

      const rawGrade = parsed.grade || parsed.class || parsed.student_class || '';
      const rawSection = parsed.section || parsed.sec || '';
      let combinedClassSection = 'N/A';

      if (rawGrade && rawSection) {
        combinedClassSection = `${rawGrade} (${rawSection})`;
      } else if (rawGrade) {
        combinedClassSection = rawGrade;
      } else if (rawSection) {
        combinedClassSection = `Sec ${rawSection}`;
      }

      const studentData = {
        rollNo,
        name,
        email,
        department,
        classSection: combinedClassSection
      };

      setStudent(studentData);
      setLoadingStudent(false);

      if (rollNo) {
        fetchStudentIssues(rollNo);

        const channel = supabase
          .channel(`student_issues_table_${rollNo}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'issue_reports',
              filter: `roll_number=eq.${rollNo}`
            },
            () => {
              fetchStudentIssues(rollNo);
            }
          )
          .subscribe();

        return () => {
          supabase.removeChannel(channel);
        };
      }
    } catch {
      setErrorMsg('Invalid session data. Please re-login.');
      setLoadingStudent(false);
    }
  }, [fetchStudentIssues]);

  // 3. Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!student || !student.rollNo) {
      setErrorMsg('Cannot submit issue: Missing student Roll Number.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const { data, error } = await supabase
        .from('issue_reports')
        .insert([
          {
            student_name: student.name,
            student_email: student.email,
            roll_number: student.rollNo,
            department: student.department,
            class_section: student.classSection,
            grade: student.classSection,
            category,
            priority,
            title: title.trim(),
            description: description.trim(),
            status: 'pending'
          }
        ])
        .select()
        .single();

      if (error) throw error;

      if (data) {
        setIssues((prev) => [data as IssueReport, ...prev]);
        setTicketId(data.id.slice(0, 8).toUpperCase());
      }

      setShowSuccessModal(true);
      setTitle('');
      setDescription('');
      setCategory('Academics');
      setPriority('Medium');
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || 'Failed to submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (status: IssueReport['status']) => {
    switch (status) {
      case 'resolved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Resolved
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Clock className="w-3.5 h-3.5 animate-spin" />
            In Progress
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3.5 h-3.5" />
            Rejected
          </span>
        );
      case 'pending':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock3 className="w-3.5 h-3.5" />
            Pending
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#0f766e]/10 text-[#0f766e] rounded-full text-xs font-semibold tracking-wide uppercase mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            Student Helpdesk Portal
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#0f172a] sm:text-4xl">
            Report an Issue
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Highlight academic or campus issues directly to the administration and monitor real-time progress.
          </p>
        </div>

  
        {/* Error Alert */}
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-rose-700 text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Report Form */}
        <form onSubmit={handleSubmit} className="bg-white border border-[#e2e8f0] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <h2 className="text-lg font-bold text-[#0f172a] border-b border-[#e2e8f0] pb-3">
            Submit New Issue Report
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label htmlFor="category" className="block text-sm font-semibold text-[#0f172a] mb-2">
                Issue Category <span className="text-rose-500">*</span>
              </label>
              <select
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
                className="w-full bg-[#f8fafc] border border-[#e2e8f0] text-[#0f172a] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e] transition-all"
              >
                <option value="Academics">Academics & Lectures</option>
                <option value="Examinations">Examinations & Results</option>
                <option value="Fee & Finance">Fee & Payments</option>
                <option value="Hostel">Hostel & Accommodation</option>
                <option value="Library">Library & Book Access</option>
                <option value="Technical & Portal">Technical & Portal Bug</option>
                <option value="Other">Other Issues</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0f172a] mb-2">
                Urgency Priority <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-4 gap-2">
                {['Low', 'Medium', 'High', 'Urgent'].map((lvl) => (
                  <button
                    type="button"
                    key={lvl}
                    onClick={() => setPriority(lvl)}
                    className={`py-2.5 text-xs font-semibold rounded-xl border transition-all ${
                      priority === lvl
                        ? 'bg-[#0f766e] text-white border-[#0f766e] shadow-sm'
                        : 'bg-[#f8fafc] text-slate-600 border-[#e2e8f0] hover:bg-slate-100'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="title" className="block text-sm font-semibold text-[#0f172a] mb-2">
              Issue Subject <span className="text-rose-500">*</span>
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Attendance discrepancy in CS-402 lecture"
              maxLength={150}
              required
              className="w-full bg-[#f8fafc] border border-[#e2e8f0] text-[#0f172a] placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e] transition-all"
            />
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-semibold text-[#0f172a] mb-2">
              Detailed Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide complete details including dates, teacher names, or room numbers..."
              required
              className="w-full bg-[#f8fafc] border border-[#e2e8f0] text-[#0f172a] placeholder-slate-400 rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e] transition-all resize-none"
            ></textarea>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 bg-[#f8fafc] border border-[#e2e8f0] p-3.5 rounded-xl">
            <HelpCircle className="w-4 h-4 text-[#0f766e] flex-shrink-0" />
            <span>
              Your report will be automatically tagged with <strong>{student?.classSection || 'your class details'}</strong> and logged in the tracking table below.
            </span>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={submitting || loadingStudent || !student}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0f766e] text-white text-sm font-semibold shadow-sm hover:bg-[#0d645e] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving to Database...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Submit Issue
                </>
              )}
            </button>
          </div>
        </form>

        {/* -------------------- TRACKING TABLE FORMAT SECTION -------------------- */}
        <div className="bg-white border border-[#e2e8f0] rounded-2xl shadow-sm">
          {/* Table Header Controls */}
          <div className="p-5 sm:p-6 border-b border-[#e2e8f0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-t-2xl">
            <div>
              <h2 className="text-lg font-bold text-[#0f172a] flex items-center gap-2">
                Track Your Reported Issues
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-[#0f766e]/10 text-[#0f766e]">
                  {issues.length}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Showing all queries logged under Roll No: <strong>{student?.rollNo || '...'}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={() => student?.rollNo && fetchStudentIssues(student.rollNo)}
              disabled={fetchingIssues}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-[#f8fafc] hover:bg-slate-100 border border-[#e2e8f0] rounded-xl transition-all self-start sm:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${fetchingIssues ? 'animate-spin text-[#0f766e]' : ''}`} />
              Refresh Status
            </button>
          </div>

          {/* Table */}
          {fetchingIssues && issues.length === 0 ? (
            <div className="py-16 flex flex-col items-center justify-center text-slate-400 gap-2">
              <Loader2 className="w-7 h-7 animate-spin text-[#0f766e]" />
              <p className="text-xs">Loading records from database...</p>
            </div>
          ) : issues.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <FolderOpen className="w-12 h-12 stroke-[1.2] mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">No issues reported yet</p>
              <p className="text-xs text-slate-400 mt-1">Submit your first issue using the form above.</p>
            </div>
          ) : (
            <div className="overflow-x-auto overflow-y-visible">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Ticket</th>
                    <th className="py-3.5 px-4">Subject & Category</th>
                    <th className="py-3.5 px-4">Submitted Time</th>
                    <th className="py-3.5 px-4">Priority</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Admin Action Time</th>
                    <th className="py-3.5 px-4">Admin Remarks</th>
                    <th className="py-3.5 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0] text-slate-700">
                  {issues.map((issue) => {
                    const isUpdatedByAdmin = issue.status !== 'pending';
                    const actionDate = isUpdatedByAdmin && issue.updated_at
                      ? new Date(issue.updated_at).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                      : 'Pending Action';

                    const submittedDate = new Date(issue.created_at).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    });

                    // Thresholds for showing tooltips
                    const isTitleLong = issue.title.length > 32;
                    const isRemarksLong = Boolean(issue.admin_remarks && issue.admin_remarks.length > 28);

                    return (
                      <tr key={issue.id} className="hover:bg-slate-50/80 transition-colors">
                        {/* Ticket Ref */}
                        <td className="py-3.5 px-4 font-mono font-bold text-[#0f766e] whitespace-nowrap">
                          #{issue.id.slice(0, 8).toUpperCase()}
                        </td>

                        {/* Subject & Category with Conditional Tooltip */}
                        <td className="py-3.5 px-4 max-w-[210px]">
                          {isTitleLong ? (
                            <div className="relative group inline-block max-w-full">
                              <span className="font-semibold text-[#0f172a] block truncate cursor-pointer hover:text-[#0f766e] transition-colors">
                                {issue.title}
                              </span>
                              
                              {/* Strict Fixed-Width Tooltip */}
                              <div className="absolute left-0 bottom-full mb-2 hidden group-hover:block z-50 w-60 p-2.5 bg-slate-900 text-white text-[11px] font-normal rounded-xl shadow-xl border border-slate-700 pointer-events-none whitespace-normal break-words leading-relaxed animate-in fade-in zoom-in-95">
                                {issue.title}
                                <div className="absolute top-full left-4 -mt-1 border-4 border-transparent border-t-slate-900"></div>
                              </div>
                            </div>
                          ) : (
                            <span className="font-semibold text-[#0f172a] block">
                              {issue.title}
                            </span>
                          )}

                          <div>
                            <span className="text-[10px] text-slate-500 bg-white border border-[#e2e8f0] px-1.5 py-0.5 rounded mt-1 inline-block">
                              {issue.category}
                            </span>
                          </div>
                        </td>

                        {/* Submitted Time */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-slate-700 font-medium text-[11px]">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            <span>{submittedDate}</span>
                          </div>
                        </td>

                        {/* Priority */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              issue.priority === 'Urgent'
                                ? 'bg-rose-100 text-rose-700'
                                : issue.priority === 'High'
                                ? 'bg-amber-100 text-amber-700'
                                : issue.priority === 'Medium'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {issue.priority}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {renderStatusBadge(issue.status)}
                        </td>

                        {/* Admin Action Date & Time */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isUpdatedByAdmin ? (
                            <div className="flex items-center gap-1.5 text-slate-700 font-medium text-[11px]">
                              <CalendarCheck className="w-3.5 h-3.5 text-[#0f766e]" />
                              <span>{actionDate}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">
                              Not reviewed yet
                            </span>
                          )}
                        </td>

                        {/* Admin Remarks with Conditional Tooltip */}
                        <td className="py-3.5 px-4 max-w-[210px]">
                          {issue.admin_remarks ? (
                            isRemarksLong ? (
                              <div className="relative group inline-block max-w-full">
                                <div className="text-[11px] font-medium text-emerald-800 bg-emerald-50/80 border border-emerald-200 rounded-lg p-1.5 truncate cursor-pointer hover:bg-emerald-100 transition-colors">
                                  {issue.admin_remarks}
                                </div>

                                {/* Strict Fixed-Width Tooltip */}
                                <div className="absolute right-0 bottom-full mb-2 hidden group-hover:block z-50 w-72 p-2.5 bg-slate-900 text-white text-[11px] font-normal rounded-xl shadow-xl border border-slate-700 pointer-events-none whitespace-normal break-words leading-relaxed animate-in fade-in zoom-in-95">
                                  <span className="text-emerald-400 text-[10px] uppercase font-bold block mb-1">
                                    Official Remarks:
                                  </span>
                                  {issue.admin_remarks}
                                  <div className="absolute top-full right-4 -mt-1 border-4 border-transparent border-t-slate-900"></div>
                                </div>
                              </div>
                            ) : (
                              <div className="text-[11px] font-medium text-emerald-800 bg-emerald-50/80 border border-emerald-200 rounded-lg p-1.5 whitespace-normal">
                                {issue.admin_remarks}
                              </div>
                            )
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">
                              Awaiting remarks...
                            </span>
                          )}
                        </td>

                        {/* Eye Button Action */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedIssueDetail(issue)}
                            title="View Full Description & Remarks"
                            className="inline-flex items-center justify-center p-2 rounded-xl bg-white border border-[#e2e8f0] text-slate-600 hover:text-[#0f766e] hover:border-[#0f766e] hover:bg-[#0f766e]/5 transition-all shadow-sm active:scale-95"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* -------------------- DETAIL MODAL (ON EYE CLICK) -------------------- */}
      {selectedIssueDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-[#e2e8f0] space-y-5">
            <div className="flex items-start justify-between border-b border-[#e2e8f0] pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#0f766e] bg-[#0f766e]/10 px-2 py-0.5 rounded-md">
                    #{selectedIssueDetail.id.slice(0, 8).toUpperCase()}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#f8fafc] border border-[#e2e8f0] text-slate-700">
                    {selectedIssueDetail.category}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#0f172a] mt-2">
                  {selectedIssueDetail.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedIssueDetail(null)}
                className="text-slate-400 hover:text-slate-600 transition p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-[#f8fafc] border border-[#e2e8f0] p-3 rounded-xl">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Class & Section</span>
                <span className="font-semibold text-[#0f172a]">
                  {selectedIssueDetail.class_section || student?.classSection || 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Priority Status</span>
                <span className="font-semibold text-[#0f172a]">
                  {selectedIssueDetail.priority}
                </span>
              </div>
              <div className="col-span-2 pt-1 border-t border-[#e2e8f0]">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Submission Date</span>
                <span className="text-slate-700">
                  {new Date(selectedIssueDetail.created_at).toLocaleString('en-US', {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                  })}
                </span>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                Issue Description Message
              </label>
              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-3.5 text-xs text-[#0f172a] leading-relaxed whitespace-pre-line max-h-48 overflow-y-auto">
                {selectedIssueDetail.description}
              </div>
            </div>

            <div className="border-t border-[#e2e8f0] pt-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Admin Status & Feedback
                </span>
                <div>{renderStatusBadge(selectedIssueDetail.status)}</div>
              </div>

              {selectedIssueDetail.admin_remarks ? (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-800 text-xs font-bold">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Official Admin Remarks:
                  </div>
                  <p className="text-xs text-slate-800 leading-relaxed font-medium whitespace-normal break-words">
                    {selectedIssueDetail.admin_remarks}
                  </p>
                  {selectedIssueDetail.updated_at && (
                    <span className="text-[10px] text-emerald-700/80 block pt-1">
                      Action Timestamp: {new Date(selectedIssueDetail.updated_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  )}
                </div>
              ) : (
                <div className="p-3 bg-slate-50 border border-[#e2e8f0] rounded-xl text-xs text-slate-500 italic flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <span>Awaiting administrative review and remarks.</span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setSelectedIssueDetail(null)}
                className="w-full py-2.5 px-4 bg-[#0f766e] hover:bg-[#0d645e] text-white rounded-xl text-xs font-semibold transition active:scale-95 shadow-sm"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* -------------------- SUBMITTED SUCCESS MODAL -------------------- */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#e2e8f0] text-center">
            <div className="w-16 h-16 bg-[#0f766e]/10 text-[#0f766e] rounded-full flex items-center justify-center mx-auto mb-4 ring-8 ring-[#0f766e]/5">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <h3 className="text-xl font-bold text-[#0f172a]">
              Response Submitted!
            </h3>
            
            <p className="mt-2 text-sm text-slate-600">
              Your issue has been saved to the database. You can track status and admin replies in the table below.
            </p>

            <div className="my-5 p-3.5 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl flex items-center justify-between text-xs font-medium">
              <span className="text-slate-500">Tracking Reference:</span>
              <span className="font-mono font-bold text-[#0f766e] bg-[#0f766e]/10 px-2.5 py-1 rounded-md">
                #{ticketId}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#0f766e] hover:bg-[#0d645e] text-white rounded-xl text-sm font-semibold transition-all shadow-sm active:scale-95"
            >
              <span>View In Table</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}