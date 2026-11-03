"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  CalendarDays,
  Clock,
  MapPin,
  RefreshCw,
  Printer,
  GraduationCap,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/teacher-portal/shell";
import { supabase } from "@/lib/supabase";

interface DatabaseTimetableRow {
        id?: string;
        teacher_code?: string;
        teacher_id?: string;
        teacher_name?: string;
        teacher?: string;
        day_name?: string;
        period_number?: number | string;
        time_range?: string | null;
        subject?: string;
        class_grade?: number | string;
        grade?: number | string;
        section?: string;
        room?: string | number | null;
      }


export interface TimetableSlot {
  id: string;
  day_name: string;
  period_number: number;
  time_range: string | null;
  subject: string;
  class_grade?: number | string;
  grade?: number | string;
  section: string;
  room?: string | number | null;
  teacher_name?: string;
  teacher_code?: string;
  teacher_id?: string;
}

interface LoggedInTeacher {
  id: string;
  emp_code: string;
  name: string;
}

interface PeriodColumnConfig {
  periodNumber: number;
  label: string;
  timeRange: string;
  isDummyTime?: boolean;
}

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Default schedule fallback with [D] indicator if DB time_range is null
const DEFAULT_FALLBACK_PERIODS: Record<number, string> = {
  1: "08:20 AM - 09:05 AM",
  2: "09:05 AM - 09:50 AM",
  3: "10:20 AM - 11:05 AM",
  4: "11:05 AM - 11:50 AM",
  5: "11:50 AM - 12:35 PM",
  6: "12:35 PM - 01:20 PM",
  7: "01:20 PM - 02:00 PM",
};

export default function TeacherTimetablePage() {
  const [teacher, setTeacher] = useState<LoggedInTeacher | null>(null);
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeDayFilter, setActiveDayFilter] = useState<string>("All");

  // 1. Resolve logged-in faculty session from localStorage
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

  // 2. Fetch real database schedule for the logged-in teacher
  const fetchTeacherTimetable = useCallback(async (activeTeacher: LoggedInTeacher) => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const { data: dbRows, error: dbError } = await supabase
        .from("school_timetables")
        .select("*");

      if (dbError) throw dbError;

      if (!dbRows || dbRows.length === 0) {
        setSlots([]);
        setLoading(false);
        return;
      }

      const empTarget = (activeTeacher.emp_code || "").toLowerCase().trim();
      const nameTarget = (activeTeacher.name || "").toLowerCase().trim();
      const firstName = nameTarget.split(" ")[0];

      // Match teacher by code, UUID, or name
    const typedDbRows = dbRows as DatabaseTimetableRow[];

      const teacherSlots: TimetableSlot[] = typedDbRows
        .filter((row) => {
          const rowCode = String(row.teacher_code || "").toLowerCase().trim();
          const rowId = String(row.teacher_id || "").toLowerCase().trim();
          const rowName = String(row.teacher_name || row.teacher || "").toLowerCase().trim();

          const codeMatch = empTarget ? rowCode.includes(empTarget) || rowId.includes(empTarget) : false;
          const nameMatch = nameTarget
            ? rowName.includes(nameTarget) || nameTarget.includes(rowName) || (firstName && rowName.includes(firstName))
            : false;

          return codeMatch || nameMatch;
        })
       .map((r) => ({
          id: String(r.id || Math.random()),
          day_name: String(r.day_name || "Monday"),
          period_number: Number(r.period_number) || 1,
          time_range: r.time_range ? String(r.time_range) : null,
          subject: String(r.subject || "Subject"),
          class_grade: r.class_grade ?? r.grade,
          grade: r.grade ?? r.class_grade,
          section: String(r.section || "A"),
          room: r.room !== undefined && r.room !== null ? String(r.room) : null,
          teacher_name: r.teacher_name ? String(r.teacher_name) : undefined,
          teacher_code: r.teacher_code ? String(r.teacher_code) : undefined,
          teacher_id: r.teacher_id ? String(r.teacher_id) : undefined,
        }));

      setSlots(teacherSlots);
    } catch (err: unknown) {
      setErrorMessage((err as Error).message || "Failed to load faculty timetable from database.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const active = resolveTeacherSession();
    setTeacher(active);
    if (active) {
      fetchTeacherTimetable(active);
    } else {
      setLoading(false);
      setErrorMessage("No active teacher session found in localStorage. Please login.");
    }
  }, [resolveTeacherSession, fetchTeacherTimetable]);

  // Dynamic period columns derived from actual records with [D] indicator for missing times
  const periodColumns = useMemo((): PeriodColumnConfig[] => {
    const map = new Map<number, { timeRange: string; isDummyTime: boolean }>();

    slots.forEach((s) => {
      const pNum = Number(s.period_number) || 0;
      if (pNum > 0 && !map.has(pNum)) {
        if (s.time_range && s.time_range.trim() !== "" && !s.time_range.toLowerCase().includes("scheduled")) {
          map.set(pNum, { timeRange: s.time_range, isDummyTime: false });
        } else {
          // If time_range in DB is null, use standard fallback marked with [D]
          const fallback = DEFAULT_FALLBACK_PERIODS[pNum] || "08:20 AM - 09:05 AM";
          map.set(pNum, { timeRange: `${fallback} [D]`, isDummyTime: true });
        }
      }
    });

    if (map.size > 0) {
      return Array.from(map.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([pNum, val]) => ({
          periodNumber: pNum,
          label: `Period ${pNum}`,
          timeRange: val.timeRange,
          isDummyTime: val.isDummyTime,
        }));
    }

    // Default institutional columns marked with [D] if teacher has zero assigned periods yet
    return [
      { periodNumber: 1, label: "Period 1", timeRange: "08:20 AM - 09:05 AM [D]", isDummyTime: true },
      { periodNumber: 2, label: "Period 2", timeRange: "09:05 AM - 09:50 AM [D]", isDummyTime: true },
      { periodNumber: 3, label: "Period 3", timeRange: "10:20 AM - 11:05 AM [D]", isDummyTime: true },
      { periodNumber: 4, label: "Period 4", timeRange: "11:05 AM - 11:50 AM [D]", isDummyTime: true },
      { periodNumber: 5, label: "Period 5", timeRange: "11:50 AM - 12:35 PM [D]", isDummyTime: true },
      { periodNumber: 6, label: "Period 6", timeRange: "12:35 PM - 01:20 PM [D]", isDummyTime: true },
      { periodNumber: 7, label: "Period 7", timeRange: "01:20 PM - 02:00 PM [D]", isDummyTime: true },
    ];
  }, [slots]);

  const displayedDays = useMemo(() => {
    if (activeDayFilter === "All") return WEEK_DAYS;
    return [activeDayFilter];
  }, [activeDayFilter]);

  const totalTeachingLoad = slots.length;

  return (
    <>
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #print-timetable-sheet,
          #print-timetable-sheet * {
            visibility: visible !important;
          }
          #print-timetable-sheet {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 20px !important;
          }
        }
      `}</style>

      <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <PageHeader
          eyebrow="Faculty Portal"
          title="My Teaching Routine"
          description="Assigned classes, lecture periods, and room allocations verified directly from the master academic schedule."
          action={
            <div className="flex items-center gap-2">
              <button
                onClick={() => window.print()}
                type="button"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:border-[#0f766e] hover:text-[#0f766e] transition cursor-pointer"
              >
                <Printer size={15} />
                <span>Print Sheet</span>
              </button>
              <button
                onClick={() => teacher && fetchTeacherTimetable(teacher)}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f766e] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#115e59] transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                <span>Sync</span>
              </button>
            </div>
          }
        />

        {/* Notice/Error */}
        {errorMessage && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-3">
            <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <strong className="font-semibold block mb-0.5">Notice:</strong>
              <span>{errorMessage}</span>
            </div>
            {teacher && (
              <button
                onClick={() => fetchTeacherTimetable(teacher)}
                className="px-2.5 py-1 bg-white border border-rose-300 rounded-lg text-rose-700 hover:bg-rose-100 font-semibold cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {/* Day Filter Tabs */}
        <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-[#e2e8f0] shadow-sm">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {["All", ...WEEK_DAYS].map((day) => (
              <button
                key={day}
                onClick={() => setActiveDayFilter(day)}
                className={`rounded-xl px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  activeDayFilter === day
                    ? "bg-[#0f766e] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {day}
              </button>
            ))}
          </div>

          <span className="hidden sm:inline-block text-xs font-semibold text-slate-500">
            Faculty: <b className="text-slate-900">{teacher?.name || "Teacher"}</b>
            {teacher?.emp_code && ` (${teacher.emp_code})`}
          </span>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center text-slate-400 bg-white rounded-2xl border border-[#e2e8f0]">
            <Loader2 className="w-8 h-8 animate-spin text-[#0f766e] mb-2" />
            <p className="text-xs font-semibold text-slate-600">Loading your verified academic schedule...</p>
          </div>
        ) : (
          /* ========================================================= */
          /* SECTION 3: COMPLETE MASTER PRINTABLE TABLE (MATCHED UI)   */
          /* ========================================================= */
          <div id="print-timetable-sheet" className="mt-4 rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-sm min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e2e8f0] pb-4 mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Weekly Academic Routine: {teacher?.name || "Faculty Member"}
                </h2>
                <p className="text-xs text-slate-500">
                  {teacher?.emp_code ? `Employee ID: ${teacher.emp_code} · ` : ""}Faculty Teaching Schedule & Allocated Classes
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1 rounded-lg">
                  Weekly Capacity: {totalTeachingLoad} Periods
                </span>
              </div>
            </div>

            <div className="overflow-x-auto w-full">
              <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                    <th className="p-3 border-r border-[#e2e8f0] w-24">Day</th>
                    {periodColumns.map((ps) => (
                      <th
                        key={ps.periodNumber}
                        className="p-3 border-r border-[#e2e8f0] last:border-0 min-w-[135px]"
                      >
                        <div className="font-bold text-slate-800">{ps.label}</div>
                        <div className="text-[10px] font-mono text-slate-400 font-normal">
                          {ps.timeRange}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0]">
                  {displayedDays.map((day) => {
                    const daySlots = slots.filter((s) => s.day_name.toLowerCase() === day.toLowerCase());

                    return (
                      <tr key={day} className="hover:bg-slate-50/50">
                        {/* Day Column */}
                        <td className="p-3 font-bold text-slate-800 border-r border-[#e2e8f0] bg-slate-50/30 align-top">
                          <span className="block leading-tight text-slate-900">{day}</span>
                          <span className="text-[10px] text-slate-400 font-normal block mt-0.5">
                            {daySlots.length} {daySlots.length === 1 ? "Period" : "Periods"}
                          </span>
                        </td>

                        {/* Period Slots */}
                        {periodColumns.map((ps) => {
                          const item = slots.find(
                            (e) =>
                              e.day_name.toLowerCase() === day.toLowerCase() &&
                              Number(e.period_number) === ps.periodNumber
                          );

                          // Real values from DB or clean fallback marked with [D]
                          const classGrade = item?.grade || item?.class_grade;
                          const classLabel = classGrade ? `Class ${classGrade}-${item?.section}` : "Class 1-A [D]";
                          const roomDisplay = item?.room ? `Room ${item.room}` : "R-101 [D]";

                          return (
                            <td
                              key={ps.periodNumber}
                              className="p-3 border-r border-[#e2e8f0] last:border-0 align-top"
                            >
                              {item ? (
                                <div>
                                  {/* Subject Name */}
                                  <b className="text-slate-900 block leading-tight truncate">
                                    {item.subject}
                                  </b>

                                  {/* Class & Section */}
                                  <span className="text-[11px] text-slate-600 block mt-0.5 truncate">
                                    {classLabel}
                                  </span>

                                  {/* Room Location */}
                                  <span className="font-mono text-[10px] text-[#0f766e] block mt-0.5">
                                    {roomDisplay}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-300 font-mono text-[11px] select-none">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}