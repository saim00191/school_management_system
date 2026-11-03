'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Search,
  Filter,
  MessageSquare,
  ShieldCheck,
  RefreshCw,
  Edit3,
  Loader2,
  Check,
  X,
  Eye,
  Calendar,
  CalendarCheck,
  Clock,
  Clock3,
  CheckCircle2,
  XCircle,
  GraduationCap
} from 'lucide-react';

interface IssueReport {
  id: string;
  student_name: string;
  student_email: string | null;
  roll_number: string;
  class_section?: string | null;
  grade?: string | null;
  section?: string | null;
  department: string | null;
  category: string;
  priority: string;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'resolved' | 'rejected';
  admin_remarks: string | null;
  created_at: string;
  updated_at: string;
}

export default function AdminReportedIssuesPage() {
  const [issues, setIssues] = useState<IssueReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  // Modals state
  const [selectedIssueForRemarks, setSelectedIssueForRemarks] = useState<IssueReport | null>(null);
  const [selectedIssueForView, setSelectedIssueForView] = useState<IssueReport | null>(null);
  const [remarksText, setRemarksText] = useState('');
  const [savingRemarks, setSavingRemarks] = useState(false);

  // 1. Fetch all issues
  const fetchAllIssues = async () => {
    try {
      const { data, error } = await supabase
        .from('issue_reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setIssues((data as IssueReport[]) || []);
    } catch (err) {
      console.error('Error fetching admin issues:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // 2. Initial load + Realtime Sync
  useEffect(() => {
    fetchAllIssues();

    const channel = supabase
      .channel('admin_issue_reports_realtime_table')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'issue_reports' },
        () => {
          fetchAllIssues();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // 3. Status Change Handler
  const handleStatusChange = async (id: string, newStatus: IssueReport['status']) => {
    setUpdatingId(id);
    try {
      const { error } = await supabase
        .from('issue_reports')
        .update({ status: newStatus })
        .eq('id', id);

      if (error) throw error;

      setIssues((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
      );
    } catch (err: unknown) {
      const errObj = err as Error;
      alert(`Failed to update status: ${errObj.message}`);
    } finally {
      setUpdatingId(null);
    }
  };

  // 4. Save Remarks Handler
  const handleSaveRemarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIssueForRemarks) return;

    setSavingRemarks(true);
    try {
      const { error } = await supabase
        .from('issue_reports')
        .update({ admin_remarks: remarksText.trim() })
        .eq('id', selectedIssueForRemarks.id);

      if (error) throw error;

      setIssues((prev) =>
        prev.map((item) =>
          item.id === selectedIssueForRemarks.id
            ? { ...item, admin_remarks: remarksText.trim() }
            : item
        )
      );
      setSelectedIssueForRemarks(null);
      setRemarksText('');
    } catch (err: unknown) {
      const errObj = err as Error;
      alert(`Failed to save remarks: ${errObj.message}`);
    } finally {
      setSavingRemarks(false);
    }
  };

  // 5. Open remarks modal
  const openRemarksModal = (issue: IssueReport) => {
    setSelectedIssueForRemarks(issue);
    setRemarksText(issue.admin_remarks || '');
  };

  // Metrics summary
  const metrics = useMemo(() => {
    return {
      total: issues.length,
      pending: issues.filter((i) => i.status === 'pending').length,
      inProgress: issues.filter((i) => i.status === 'in_progress').length,
      resolved: issues.filter((i) => i.status === 'resolved').length
    };
  }, [issues]);

  // Filtered issues
  const filteredIssues = useMemo(() => {
    return issues.filter((issue) => {
      const classInfo = issue.class_section || issue.grade || '';
      const matchesSearch =
        issue.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        issue.roll_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        issue.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        classInfo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (issue.student_email && issue.student_email.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || issue.status === statusFilter;
      const matchesCategory = categoryFilter === 'all' || issue.category === categoryFilter;
      const matchesPriority = priorityFilter === 'all' || issue.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesCategory && matchesPriority;
    });
  }, [issues, searchQuery, statusFilter, categoryFilter, priorityFilter]);

  // Helper for Priority Badges
  const renderPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'Urgent':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700">Urgent</span>;
      case 'High':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700">High</span>;
      case 'Medium':
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-700">Medium</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600">Low</span>;
    }
  };

  // Helper for Status Badge in Modal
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
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#0f766e]/10 text-[#0f766e] rounded-full text-xs font-semibold tracking-wide uppercase mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              Administrative Control Panel
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0f172a]">
              Student Issue Reports Management
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Live database tracking of grievances, quick status resolution, and remarks submission.
            </p>
          </div>

          <button
            onClick={() => {
              setRefreshing(true);
              fetchAllIssues();
            }}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-[#e2e8f0] rounded-xl text-xs font-semibold text-slate-700 transition shadow-sm self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#0f766e]' : ''}`} />
            Sync Database
          </button>
        </div>

        {/* Live Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-4 shadow-sm">
            <span className="text-xs text-slate-500 font-medium uppercase tracking-wider">Total Reports</span>
            <p className="text-2xl font-black text-[#0f172a] mt-1">{metrics.total}</p>
          </div>
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-4 shadow-sm">
            <span className="text-xs text-amber-600 font-medium uppercase tracking-wider flex items-center gap-1">
              <Clock3 className="w-3.5 h-3.5" /> Pending
            </span>
            <p className="text-2xl font-black text-amber-600 mt-1">{metrics.pending}</p>
          </div>
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-4 shadow-sm">
            <span className="text-xs text-blue-600 font-medium uppercase tracking-wider flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> In Progress
            </span>
            <p className="text-2xl font-black text-blue-600 mt-1">{metrics.inProgress}</p>
          </div>
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-4 shadow-sm">
            <span className="text-xs text-emerald-600 font-medium uppercase tracking-wider flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Resolved
            </span>
            <p className="text-2xl font-black text-emerald-600 mt-1">{metrics.resolved}</p>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="bg-white border border-[#e2e8f0] rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search student, roll, class, title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#f8fafc] border border-[#e2e8f0] rounded-xl pl-9 pr-3 py-2 text-xs text-[#0f172a] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
              />
            </div>

            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-xs text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
              >
                <option value="all">Status: All</option>
                <option value="pending">Status: Pending</option>
                <option value="in_progress">Status: In Progress</option>
                <option value="resolved">Status: Resolved</option>
                <option value="rejected">Status: Rejected</option>
              </select>
            </div>

            <div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-xs text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
              >
                <option value="all">Category: All</option>
                <option value="Academics">Academics</option>
                <option value="Examinations">Examinations</option>
                <option value="Fee & Finance">Fee & Finance</option>
                <option value="Hostel">Hostel</option>
                <option value="Library">Library</option>
                <option value="Technical & Portal">Technical & Portal</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="w-full bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-xs text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
              >
                <option value="all">Priority: All</option>
                <option value="Urgent">Priority: Urgent</option>
                <option value="High">Priority: High</option>
                <option value="Medium">Priority: Medium</option>
                <option value="Low">Priority: Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Clean Professional Table */}
        <div className="bg-white border border-[#e2e8f0] rounded-2xl shadow-sm">
          <div className="p-4 sm:p-5 border-b border-[#e2e8f0] flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0f172a] flex items-center gap-2">
              All Submitted Issues
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-[#0f766e]/10 text-[#0f766e]">
                {filteredIssues.length}
              </span>
            </h2>
            <span className="text-[11px] text-slate-400">
              Auto-updating via Supabase Realtime
            </span>
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-[#0f766e]" />
              <p className="text-xs">Loading records from database...</p>
            </div>
          ) : filteredIssues.length === 0 ? (
            <div className="py-20 text-center text-slate-400">
              <Filter className="w-10 h-10 stroke-[1.2] mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">No reported issues found</p>
              <p className="text-xs text-slate-400 mt-1">Try resetting search filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto overflow-y-visible">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Ticket</th>
                    <th className="py-3.5 px-4">Student Details</th>
                    <th className="py-3.5 px-4">Subject & Category</th>
                    <th className="py-3.5 px-4">Submitted Time</th>
                    <th className="py-3.5 px-4">Priority</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Admin Remarks</th>
                    <th className="py-3.5 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0] text-slate-700">
                  {filteredIssues.map((issue) => {
                    const submittedDate = new Date(issue.created_at).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    });

                    const isTitleLong = issue.title.length > 28;
                    const isRemarksLong = Boolean(issue.admin_remarks && issue.admin_remarks.length > 24);
                    const classLabel = issue.class_section || issue.grade || 'N/A';

                    return (
                      <tr key={issue.id} className="hover:bg-slate-50/80 transition-colors">
                        {/* Ticket Ref */}
                        <td className="py-3.5 px-4 font-mono font-bold text-[#0f766e] whitespace-nowrap">
                          #{issue.id.slice(0, 8).toUpperCase()}
                        </td>

                        {/* Student Details */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-bold text-[#0f172a]">{issue.student_name}</div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                            <span className="font-medium text-slate-700">{issue.roll_number}</span>
                            <span>•</span>
                            <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold">
                              {classLabel}
                            </span>
                          </div>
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
                          {renderPriorityBadge(issue.priority)}
                        </td>

                        {/* Status Select Box */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <select
                            value={issue.status}
                            disabled={updatingId === issue.id}
                            onChange={(e) => handleStatusChange(issue.id, e.target.value as IssueReport['status'])}
                            className={`text-[11px] font-semibold rounded-lg px-2.5 py-1.5 border focus:outline-none focus:ring-2 focus:ring-[#0f766e] transition ${
                              issue.status === 'resolved'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : issue.status === 'in_progress'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : issue.status === 'rejected'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            <option value="pending">Pending</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                            <option value="rejected">Rejected</option>
                          </select>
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
                              No remarks
                            </span>
                          )}
                        </td>

                        {/* Action Buttons: View Details + Edit Remarks */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedIssueForView(issue)}
                              title="View Full Complaint & Details"
                              className="p-1.5 rounded-lg bg-white border border-[#e2e8f0] text-slate-600 hover:text-[#0f766e] hover:border-[#0f766e] transition shadow-sm active:scale-95"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openRemarksModal(issue)}
                              title="Add or Edit Official Remarks"
                              className="p-1.5 rounded-lg bg-white border border-[#e2e8f0] text-slate-600 hover:text-[#0f766e] hover:border-[#0f766e] transition shadow-sm active:scale-95"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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

      {/* -------------------- VIEW DETAILS MODAL -------------------- */}
      {selectedIssueForView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-[#e2e8f0] space-y-4">
            <div className="flex items-start justify-between border-b border-[#e2e8f0] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#0f766e] bg-[#0f766e]/10 px-2 py-0.5 rounded-md">
                    #{selectedIssueForView.id.slice(0, 8).toUpperCase()}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#f8fafc] border border-[#e2e8f0] text-slate-700">
                    {selectedIssueForView.category}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#0f172a] mt-2">
                  {selectedIssueForView.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedIssueForView(null)}
                className="text-slate-400 hover:text-slate-600 transition p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Student Session Metadata */}
            <div className="grid grid-cols-2 gap-2 text-xs bg-[#f8fafc] border border-[#e2e8f0] p-3 rounded-xl">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Student Name</span>
                <span className="font-semibold text-[#0f172a]">{selectedIssueForView.student_name}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Roll Number</span>
                <span className="font-semibold text-[#0f172a]">{selectedIssueForView.roll_number}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Class & Section</span>
                <span className="font-semibold text-[#0f172a]">
                  {selectedIssueForView.class_section || selectedIssueForView.grade || 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Department</span>
                <span className="font-semibold text-[#0f172a]">{selectedIssueForView.department || 'General'}</span>
              </div>
              {selectedIssueForView.student_email && (
                <div className="col-span-2 pt-1 border-t border-[#e2e8f0]">
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">Student Email</span>
                  <span className="text-slate-700 font-medium">{selectedIssueForView.student_email}</span>
                </div>
              )}
            </div>

            {/* Complete Complaint Description */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Full Description Message
              </label>
              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-3.5 text-xs text-[#0f172a] leading-relaxed whitespace-pre-line max-h-44 overflow-y-auto">
                {selectedIssueForView.description}
              </div>
            </div>

            {/* Remarks State */}
            <div className="border-t border-[#e2e8f0] pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Current Resolution Status
                </span>
                <div>{renderStatusBadge(selectedIssueForView.status)}</div>
              </div>

              {selectedIssueForView.admin_remarks ? (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <div className="flex items-center gap-1.5 text-emerald-800 text-xs font-bold mb-1">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Admin Remarks:
                  </div>
                  <p className="text-xs text-slate-800 leading-relaxed font-medium whitespace-normal break-words">
                    {selectedIssueForView.admin_remarks}
                  </p>
                </div>
              ) : (
                <span className="text-xs text-slate-400 italic block">
                  No official administration remarks submitted yet.
                </span>
              )}
            </div>

            {/* Close Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setSelectedIssueForView(null)}
                className="w-full py-2.5 px-4 bg-[#0f766e] hover:bg-[#0d645e] text-white rounded-xl text-xs font-semibold transition active:scale-95 shadow-sm"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* -------------------- ADMIN REMARKS EDITOR MODAL -------------------- */}
      {selectedIssueForRemarks && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-[#e2e8f0] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#e2e8f0]">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#0f766e]" />
                <h3 className="text-base font-bold text-[#0f172a]">
                  Add / Update Remarks
                </h3>
              </div>
              <button
                onClick={() => setSelectedIssueForRemarks(null)}
                className="text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRemarks} className="space-y-4">
              <div className="text-xs text-slate-600 bg-[#f8fafc] border border-[#e2e8f0] p-3 rounded-xl">
                <p>
                  <strong>Issue:</strong> #{selectedIssueForRemarks.id.slice(0, 8).toUpperCase()} - {selectedIssueForRemarks.title}
                </p>
                <p className="mt-1">
                  <strong>Student:</strong> {selectedIssueForRemarks.student_name} ({selectedIssueForRemarks.roll_number})
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0f172a] uppercase tracking-wider mb-2">
                  Official Administrative Remarks
                </label>
                <textarea
                  rows={4}
                  value={remarksText}
                  onChange={(e) => setRemarksText(e.target.value)}
                  placeholder="e.g. Your examination records have been reviewed. The corrected marks will reflect on the portal by tomorrow afternoon."
                  required
                  className="w-full bg-[#f8fafc] border border-[#e2e8f0] text-[#0f172a] placeholder-slate-400 rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#0f766e] transition resize-none"
                ></textarea>
                <span className="text-[11px] text-slate-400 block mt-1">
                  These remarks will immediately appear on the student's status tracking table.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedIssueForRemarks(null)}
                  className="px-4 py-2 border border-[#e2e8f0] rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRemarks}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#0f766e] hover:bg-[#0d645e] text-white rounded-xl text-xs font-semibold transition active:scale-95 disabled:opacity-50"
                >
                  {savingRemarks ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving to Database...
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Save Remarks
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}