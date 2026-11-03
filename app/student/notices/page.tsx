"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Megaphone,
  Pin,
  Check,
  CheckCheck,
  Clock,
  Paperclip,
  ExternalLink,
  Loader2,
  Inbox,
  Calendar,
  Filter,
  ArrowRight,
  BookOpen,
} from "lucide-react";
import { PageHeader, Card, Pill } from "@/components/student-portal/shell";
import { supabase } from "@/lib/supabase";

interface NoticeAttachment {
  name?: string;
  url?: string;
  [key: string]: unknown;
}



interface DatabaseNoticeReadRow {
  notice_id: string;
}


interface Notice {
  id: string;
  title: string;
  description: string;
  audience: string[];
  category: string[];
  date: string;
  timestamp: number;
  isPinned: boolean;
attachments?: NoticeAttachment[];
  isSeen: boolean;
  sourceType?: "notice" | "assignment_notification";
  subjectName?: string;
  teacherName?: string;
  dueDate?: string;
}


export default function StudentNoticesPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState("ALL");

  const getLoggedInStudent = () => {
    if (typeof window === "undefined") {
      return { rollNo: null, studentId: null, grade: null, section: null };
    }

    const candidateKeys = [
      "current_student",
      "student",
      "student_session",
      "user",
      "auth_student",
      "login_data",
    ];

    let raw: string | null = null;
    for (const key of candidateKeys) {
      const val = localStorage.getItem(key);
      if (val) {
        raw = val;
        break;
      }
    }

    if (!raw) {
      return { rollNo: null, studentId: null, grade: null, section: null };
    }

    try {
      const parsed = JSON.parse(raw);
      const rollNo = parsed.roll_no || parsed.rollNo || parsed.username || null;
      const studentId = parsed.id || parsed.student_id || rollNo;

      const rawGrade = parsed.grade || parsed.class_grade || parsed.class || "";
      const grade = parseInt(String(rawGrade).replace(/\D/g, ""), 10) || null;

      let rawSection = parsed.section || parsed.sec || parsed.class_section || "";
      let section: string | null = null;
      if (rawSection) {
        const cleanedSec = String(rawSection).replace(/^(section|sec|grade|class)\s*[-_:]?\s*/i, "").trim();
        const singleMatch = cleanedSec.match(/\b([A-Za-z])\b/) || String(rawSection).match(/([A-Za-z])\s*$/);
        section = singleMatch ? singleMatch[1].toUpperCase() : String(rawSection).trim().toUpperCase();
      }

      return { rollNo, studentId, grade, section };
    } catch {
      return { rollNo: null, studentId: null, grade: null, section: null };
    }
  };

  const loadStudentNotices = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { rollNo, studentId, grade, section } = getLoggedInStudent();

    try {
      // 1. Fetch Official School Circulars
      const { data: dbNotices, error: noticeErr } = await supabase
        .from("notices")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });

      if (noticeErr) throw noticeErr;

      // 2. Fetch Read Receipts (from notice_reads)
      let readNoticeIds = new Set<string>();
      if (rollNo) {
        const { data: readData } = await supabase
          .from("notice_reads")
          .select("notice_id")
          .eq("roll_no", rollNo);

        const typedReadData = (readData || []) as DatabaseNoticeReadRow[];
        readNoticeIds = new Set(typedReadData.map((r) => r.notice_id));
      }

      const validNotices: Notice[] = (dbNotices || [])
        .filter((n) => {
          const auds = Array.isArray(n.audience) ? n.audience : [n.audience];
          return (
            auds.includes("All") ||
            auds.includes("Students") ||
            auds.includes("Parents & Students")
          );
        })
        .map((n) => ({
          id: n.id,
          title: n.title,
          description: n.description || "",
          audience: Array.isArray(n.audience) ? n.audience : [n.audience],
          category: Array.isArray(n.category) ? n.category : [n.category],
          date: n.created_at
            ? new Date(n.created_at).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "Recent",
          timestamp: n.created_at ? new Date(n.created_at).getTime() : 0,
          isPinned: !!n.is_pinned,
          attachments: Array.isArray(n.attachments) ? n.attachments : [],
          isSeen: readNoticeIds.has(n.id),
          sourceType: "notice" as const,
        }));

      // 3. Fetch Homework & Assignment Notifications
      let taskNotices: Notice[] = [];
      try {
        let taskQuery = supabase
          .from("homework_and_assignment_notifications")
          .select("*")
          .order("created_at", { ascending: false });

        if (grade) {
          taskQuery = taskQuery.eq("grade", grade);
        }
        if (section) {
          taskQuery = taskQuery.ilike("section", section);
        }

        const { data: taskData, error: taskErr } = await taskQuery;

        if (!taskErr && taskData) {
          taskNotices = (taskData || []).map((t) => {
            const readList: string[] = Array.isArray(t.read_by) ? t.read_by : [];
            const isSeen = Boolean(
              (studentId && readList.includes(String(studentId))) ||
              (rollNo && readList.includes(String(rollNo)))
            );

            const categoryName = t.task_type === "homework" ? "Homework" : "Assignment";
            const dueFormatted = t.due_date
              ? new Date(t.due_date).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : "Soon";

            return {
              id: t.id,
              title: t.title || `New ${categoryName} Assigned`,
              description: t.message || "",
              audience: ["Students"],
              category: [categoryName],
              date: t.created_at
                ? new Date(t.created_at).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "Recent",
              timestamp: t.created_at ? new Date(t.created_at).getTime() : 0,
              isPinned: false,
              attachments: [],
              isSeen,
              sourceType: "assignment_notification" as const,
              subjectName: t.subject_name || "General Subject",
              teacherName: t.teacher_name || "Faculty",
              dueDate: dueFormatted,
            };
          });
        }
      } catch {
        // Non-blocking fallback
      }

      // 4. Merge Both Feeds & Sort Strictly by Most Recent First (Pinned first)
      const merged = [...validNotices, ...taskNotices].sort((a, b) => {
        if (a.isPinned !== b.isPinned) {
          return a.isPinned ? -1 : 1;
        }
        return b.timestamp - a.timestamp;
      });

      setNotices(merged);
    } catch {
      // Error handled safely
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudentNotices();
  }, [loadStudentNotices]);

  const handleMarkAsSeen = async (noticeId: string) => {
    if (!supabase) return;
    const { rollNo, studentId } = getLoggedInStudent();
    if (!rollNo && !studentId) return;

    const targetNotice = notices.find((n) => n.id === noticeId);

    try {
      if (targetNotice?.sourceType === "assignment_notification") {
        const userIdentifier = String(studentId || rollNo);
        const { data: currentItem, error: fetchErr } = await supabase
          .from("homework_and_assignment_notifications")
          .select("read_by")
          .eq("id", noticeId)
          .single();

        if (fetchErr) throw fetchErr;

        const existingReads: string[] = Array.isArray(currentItem?.read_by) ? currentItem.read_by : [];
        if (!existingReads.includes(userIdentifier)) {
          const updated = [...existingReads, userIdentifier];
          const { error: updateErr } = await supabase
            .from("homework_and_assignment_notifications")
            .update({ read_by: updated })
            .eq("id", noticeId);

          if (updateErr) throw updateErr;
        }
      } else {
        const { error: upsertErr } = await supabase.from("notice_reads").upsert(
          {
            notice_id: noticeId,
            roll_no: rollNo || studentId,
            read_at: new Date().toISOString(),
          },
          { onConflict: "notice_id,roll_no" }
        );

        if (upsertErr) throw upsertErr;
      }

      setNotices((prev) =>
        prev.map((n) => (n.id === noticeId ? { ...n, isSeen: true } : n))
      );
    } catch {
      // Non-blocking error handling
    }
  };

  const filteredNotices = notices.filter((n) =>
    filterCategory === "ALL" ? true : n.category.includes(filterCategory)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Announcements & Circulars"
        title="Notice Board"
        description="Official announcements, holiday schedules, examination notices, and institutional directives."
      />

      {/* Filter and stats row */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-[#e2e8f0] p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-slate-400" />
          <span className="text-xs font-semibold text-slate-700">Filter Category:</span>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#0f766e]"
          >
            <option value="ALL">All Circulars</option>
            <option value="Assignment">Assignments</option>
            <option value="Homework">Homework</option>
            <option value="Examination">Examination</option>
            <option value="Fee & Accounts">Fee & Accounts</option>
            <option value="Holidays">Holidays</option>
            <option value="Events & Sports">Events & Sports</option>
            <option value="General">General</option>
          </select>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-[#0f766e]">
            <CheckCheck size={16} className="text-blue-500" /> Seen (Double Tick)
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-amber-600">
            <Clock size={14} className="text-amber-500" /> Pending (Unread)
          </span>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 text-slate-400">
          <Loader2 size={30} className="animate-spin text-[#0f766e] mb-2" />
          <p className="text-xs">Fetching notices from school board...</p>
        </div>
      ) : filteredNotices.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#e2e8f0] bg-white py-20 px-4 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-teal-50 text-[#0f766e] mb-3">
            <Inbox size={28} />
          </div>
          <h3 className="text-base font-bold text-slate-800">No notices found</h3>
          <p className="mt-1 text-xs text-slate-500">
            There are currently no announcements for your class.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNotices.map((item) => {
            const isTaskAlert = item.sourceType === "assignment_notification";

            return (
              <Card
                key={item.id}
                className={`flex flex-col justify-between transition-all ${
                  !item.isSeen ? "border-l-4 border-l-amber-500 bg-amber-50/15" : ""
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="grid size-10 place-items-center rounded-xl bg-teal-50 text-[#0f766e]">
                        {isTaskAlert ? <BookOpen size={18} /> : <Megaphone size={18} />}
                      </div>
                      {item.isPinned && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-teal-100/70 px-2 py-0.5 text-[11px] font-bold text-[#0f766e]">
                          <Pin size={11} className="rotate-45" /> Pinned
                        </span>
                      )}
                    </div>

                    {/* Seen Status Badge with Double Tick Marks */}
                    <div>
                      {item.isSeen ? (
                        <span
                          title="Seen / Read by you"
                          className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-bold text-blue-700 shadow-2xs"
                        >
                          <CheckCheck size={14} className="text-blue-600" />
                          <span>Seen</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => handleMarkAsSeen(item.id)}
                          title="Click to mark as Seen"
                          className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-700 hover:bg-amber-100 transition cursor-pointer"
                        >
                          <Check size={13} className="text-amber-600" />
                          <span>Pending</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-3.5 text-base font-bold text-slate-900 leading-snug">
                    {item.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {item.category.map((cat, idx) => (
                      <Pill key={idx} tone={cat === "Homework" ? "amber" : "teal"}>
                        {cat}
                      </Pill>
                    ))}
                    <span className="ml-auto flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar size={12} /> {item.date}
                    </span>
                  </div>

                  {/* Task Specific Details: Bold Teacher, Subject & Due Date */}
                  {isTaskAlert ? (
                    <div className="mt-3 space-y-1.5 rounded-xl border border-teal-100 bg-teal-50/40 p-3 text-xs">
                      {item.subjectName && (
                        <div className="flex items-center justify-between text-slate-700">
                          <span className="text-slate-500 font-medium">Subject:</span>
                          <strong className="font-extrabold text-teal-900 text-xs">{item.subjectName}</strong>
                        </div>
                      )}
                      {item.teacherName && (
                        <div className="flex items-center justify-between text-slate-700">
                          <span className="text-slate-500 font-medium">Teacher:</span>
                          <strong className="font-extrabold text-slate-900 text-xs">{item.teacherName}</strong>
                        </div>
                      )}
                      {item.dueDate && (
                        <div className="flex items-center justify-between border-t border-teal-200/50 pt-1.5 text-slate-700">
                          <span className="text-slate-500 font-medium">Due Date:</span>
                          <strong className="font-extrabold text-rose-700 text-xs">{item.dueDate}</strong>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs leading-relaxed text-slate-600 whitespace-pre-line">
                      {item.description}
                    </p>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                  {/* "View Homework / Assignment" Navigation Link for Task Alerts */}
                  {isTaskAlert && (
                    <Link
                      href="/student/assignments"
                      onClick={() => handleMarkAsSeen(item.id)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 transition shadow-2xs"
                    >
                      <BookOpen size={14} className="text-[#0f766e]" />
                      <span>View Homework & Tasks</span>
                      <ArrowRight size={13} />
                    </Link>
                  )}

                  {/* Attachments Section for General School Circulars */}
                  {item.attachments && item.attachments.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                        Attachments ({item.attachments.length})
                      </span>
                      {item.attachments.map((att: NoticeAttachment, idx: number) => (
                        <a
                          key={idx}
                          href={att.url || "#"}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => handleMarkAsSeen(item.id)}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:text-[#0f766e] hover:border-teal-300 transition"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <Paperclip size={12} className="text-[#0f766e]" />
                            <span className="truncate">{att.name || "Attachment"}</span>
                          </div>
                          <ExternalLink size={12} className="shrink-0 text-slate-400" />
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Mark as Seen Button if unread */}
                  {!item.isSeen && (
                    <button
                      onClick={() => handleMarkAsSeen(item.id)}
                      className="w-full py-1.5 rounded-lg bg-[#0f766e] text-white text-xs font-bold hover:bg-[#115e59] transition flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <CheckCheck size={14} /> Mark as Read / Seen
                    </button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}