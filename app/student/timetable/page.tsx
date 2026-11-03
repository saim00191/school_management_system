"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  CalendarDays,
  Printer,
  School,
  MapPin,
  Coffee,
  Loader2,
  AlertCircle,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

// ==========================================
// DATA STRUCTURES
// ==========================================

export interface PeriodSlot {
  periodNumber: number;
  label: string;
  timeRange: string;
  durationMinutes: number;
}

export interface TimetableSlot {
  id: string;
  classGrade: number;
  section: string;
  day: string;
  periodNumber: number;
  subject: string;
  teacherName: string;
  room: string;
  timeRange?: string;
}

export interface StudentProfile {
  id: string;
  name: string;
  rollNo: string;
  classGrade: number | null;
  section: string;
  academicYear: string;
  schoolName: string;
  campusName: string;
}

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

// Har din ke liye "B-R-E-A-K" ka ek ek letter
const BREAK_LETTERS: Record<string, string> = {
  Monday: "B",
  Tuesday: "R",
  Wednesday: "E",
  Thursday: "A",
  Friday: "K",
};

// Standard institutional bell timing schedules
const WING_SCHEDULES = {
  primary: {
    name: "Primary Wing",
    hours: "08:00 AM – 12:35 PM",
    recess: "09:50 AM – 10:20 AM",
    totalPeriods: 5,
    slots: [
      { periodNumber: 1, label: "Period 1", timeRange: "08:20 AM - 09:05 AM", durationMinutes: 45 },
      { periodNumber: 2, label: "Period 2", timeRange: "09:05 AM - 09:50 AM", durationMinutes: 45 },
      { periodNumber: 3, label: "Period 3", timeRange: "10:20 AM - 11:05 AM", durationMinutes: 45 },
      { periodNumber: 4, label: "Period 4", timeRange: "11:05 AM - 11:50 AM", durationMinutes: 45 },
      { periodNumber: 5, label: "Period 5", timeRange: "11:50 AM - 12:35 PM", durationMinutes: 45 },
    ],
  },
  middle: {
    name: "Middle Wing",
    hours: "08:00 AM – 01:20 PM",
    recess: "10:35 AM – 11:05 AM",
    totalPeriods: 6,
    slots: [
      { periodNumber: 1, label: "Period 1", timeRange: "08:20 AM - 09:05 AM", durationMinutes: 45 },
      { periodNumber: 2, label: "Period 2", timeRange: "09:05 AM - 09:50 AM", durationMinutes: 45 },
      { periodNumber: 3, label: "Period 3", timeRange: "09:50 AM - 10:35 AM", durationMinutes: 45 },
      { periodNumber: 4, label: "Period 4", timeRange: "11:05 AM - 11:50 AM", durationMinutes: 45 },
      { periodNumber: 5, label: "Period 5", timeRange: "11:50 AM - 12:35 PM", durationMinutes: 45 },
      { periodNumber: 6, label: "Period 6", timeRange: "12:35 PM - 01:20 PM", durationMinutes: 45 },
    ],
  },
  senior: {
    name: "Senior Wing",
    hours: "08:00 AM – 02:00 PM",
    recess: "10:35 AM – 11:05 AM",
    totalPeriods: 7,
    slots: [
      { periodNumber: 1, label: "Period 1", timeRange: "08:20 AM - 09:05 AM", durationMinutes: 45 },
      { periodNumber: 2, label: "Period 2", timeRange: "09:05 AM - 09:50 AM", durationMinutes: 45 },
      { periodNumber: 3, label: "Period 3", timeRange: "09:50 AM - 10:35 AM", durationMinutes: 45 },
      { periodNumber: 4, label: "Period 4", timeRange: "11:05 AM - 11:50 AM", durationMinutes: 45 },
      { periodNumber: 5, label: "Period 5", timeRange: "11:50 AM - 12:35 PM", durationMinutes: 45 },
      { periodNumber: 6, label: "Period 6", timeRange: "12:35 PM - 01:20 PM", durationMinutes: 45 },
      { periodNumber: 7, label: "Period 7 (Lab / Elective)", timeRange: "01:20 PM - 02:00 PM", durationMinutes: 40 },
    ],
  },
};

// Helper: Safely parse integer grade from string/number ("Grade 4" -> 4)
function extractGradeNumber(rawGrade: unknown): number | null {
  if (rawGrade === null || rawGrade === undefined) return null;
  if (typeof rawGrade === "number") return rawGrade;
  const match = String(rawGrade).match(/\d+/);
  return match ? parseInt(match[0], 10) : null;
}

export default function StudentTimetablePage() {
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"weekly" | "today">("weekly");
  const [selectedDay, setSelectedDay] = useState<string>("Monday");

  // Logged-in student details state
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [timetableSlots, setTimetableSlots] = useState<TimetableSlot[]>([]);

  // 1. Get logged-in student info from localStorage
  const getLoggedInSession = () => {
    if (typeof window === "undefined") return null;
    const rawStudent = localStorage.getItem("current_student");
    if (!rawStudent) return null;
    try {
      return JSON.parse(rawStudent);
    } catch {
      return null;
    }
  };

  // Determine active grade wing schedule based on student's actual class
  const wingConfig = useMemo(() => {
    const grade = student?.classGrade || 1;
    if (grade <= 5) return WING_SCHEDULES.primary;
    if (grade <= 8) return WING_SCHEDULES.middle;
    return WING_SCHEDULES.senior;
  }, [student?.classGrade]);

  // Set today's day of week on initial mount
  useEffect(() => {
    const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
    if (WEEK_DAYS.includes(today)) {
      setSelectedDay(today);
    } else {
      setSelectedDay("Monday");
    }
  }, []);

  // 2. Fetch Student Profile and Class Timetable
  const loadStudentTimetable = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const session = getLoggedInSession();

      if (!session) {
        throw new Error("No active student session found.");
      }

      const studentIdentifier = session.roll_no || session.rollNo || session.id;

      let dbStudent = null;
      if (studentIdentifier) {
        const { data } = await supabase
          .from("students")
          .select("*")
          .eq("roll_no", String(studentIdentifier))
          .maybeSingle();

        if (data) dbStudent = data;
      }

      const activeData = dbStudent || session;

      const parsedGrade = extractGradeNumber(
        activeData.grade || activeData.class_grade || activeData.classGrade
      );

      const rawSectionStr = String(activeData.section || activeData.class_section || "A").trim();
      const cleanSection = rawSectionStr.replace(/section/i, "").trim() || rawSectionStr;
      const fullSection = `Section ${cleanSection}`;

      if (!parsedGrade) {
        throw new Error("Student ki Class/Grade profile me verify nahi ho saki.");
      }

      setStudent({
        id: String(activeData.id || studentIdentifier || ""),
        name: activeData.name || activeData.full_name || "Student",
        rollNo: String(activeData.roll_no || activeData.rollNo || studentIdentifier || ""),
        classGrade: parsedGrade,
        section: cleanSection,
        academicYear: activeData.academic_year || activeData.session || "2026 - 2027",
        schoolName: activeData.school_name || "The Educators Cambridge Campus",
        campusName: activeData.campus || "Main Branch",
      });

      const { data: scheduleData, error: scheduleErr } = await supabase
        .from("school_timetables")
        .select("*")
        .eq("class_grade", parsedGrade)
        .or(`section.eq.${cleanSection},section.eq.${fullSection},section.ilike.${cleanSection}`)
        .order("period_number", { ascending: true });

      if (scheduleErr) {
        throw new Error(`Timetable database error: ${scheduleErr.message}`);
      }

      if (!scheduleData || scheduleData.length === 0) {
        setTimetableSlots([]);
        return;
      }

      setTimetableSlots(
        scheduleData.map((row) => ({
          id: String(row.id),
          classGrade: Number(row.class_grade),
          section: String(row.section),
          day: String(row.day_name || row.day || ""),
          periodNumber: Number(row.period_number),
          subject: row.subject || "Subject",
          teacherName: row.teacher_name || "Teacher",
          room: row.room || "Room",
          timeRange: row.time_range,
        }))
      );
    } catch (err: unknown) {
      setErrorMessage((err as Error).message || "Failed to load timetable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudentTimetable();
  }, [loadStudentTimetable]);

  // Today's list of lectures
  const todayLectures = useMemo(() => {
    return timetableSlots.filter((slot) => slot.day === selectedDay);
  }, [timetableSlots, selectedDay]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap");

        .student-timetable-root,
        .student-timetable-root * {
          font-family: "Poppins", sans-serif !important;
        }

        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-schedule-area,
          #printable-schedule-area * {
            visibility: visible !important;
          }
          #printable-schedule-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 24px !important;
            box-shadow: none !important;
            border: none !important;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="student-timetable-root min-h-screen w-full max-w-full overflow-x-hidden bg-[#f8fafc] text-[#0f172a] p-4 sm:p-6 lg:p-8">
        
        {/* Error Alert Banner */}
        {errorMessage && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 flex items-start justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-2.5">
              <AlertCircle size={20} className="shrink-0 text-red-600 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold">Timetable Load Error</h4>
                <p className="text-xs text-red-700 mt-0.5">{errorMessage}</p>
              </div>
            </div>
            <button
              onClick={loadStudentTimetable}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-100 hover:bg-red-200 px-3 py-1.5 text-xs font-semibold text-red-900 transition"
            >
              <RefreshCw size={13} /> Retry
            </button>
          </div>
        )}

        {/* TOP HEADER & ACTION CONTROLS */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#e2e8f0] pb-5">
          <div>
            <div className="flex items-center gap-2 text-[#0f766e]">
              <CalendarDays size={22} />
              <span className="text-xs font-bold uppercase tracking-wider">
                Academic Curriculum & Timetable
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0f172a] mt-1">
              Class Schedule: {student?.classGrade ? `Grade ${student.classGrade} – Section ${student.section}` : "Loading..."}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Personalized class routine, subject instructors, and institutional bell schedule.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 no-print">
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-xl border border-[#e2e8f0] bg-white p-1 shadow-2xs">
              <button
                onClick={() => setViewMode("weekly")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "weekly"
                    ? "bg-[#0f766e] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Weekly Grid
              </button>
              <button
                onClick={() => setViewMode("today")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "today"
                    ? "bg-[#0f766e] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Day Routine
              </button>
            </div>

            {/* Print Schedule Button */}
            <button
              onClick={handlePrint}
              disabled={loading || timetableSlots.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#e2e8f0] px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-[#0f766e] hover:text-[#0f766e] active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
            >
              <Printer size={15} />
              Print Schedule
            </button>
          </div>
        </div>

        {/* VIEW A: FULL WEEKLY TIMETABLE GRID */}
        {viewMode === "weekly" && (
          <div id="printable-schedule-area" className="mt-6 rounded-2xl border border-[#e2e8f0] bg-white shadow-sm overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#e2e8f0] bg-slate-50/70 p-5 gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <School size={18} className="text-[#0f766e]" />
                  <h2 className="text-base font-bold text-slate-900">
                    Master Weekly Timetable: {student?.classGrade ? `Grade ${student.classGrade} – Section ${student.section}` : "Loading..."}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {student?.schoolName || "The Educators"} · Verified Institutional Academic Schedule
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-white border border-[#e2e8f0] px-3 py-1 text-xs font-semibold text-slate-600">
                  {wingConfig.totalPeriods} Periods / Day
                </span>
              </div>
            </div>

            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-2">
                <Loader2 size={26} className="animate-spin text-[#0f766e]" />
                <span className="text-xs font-medium">Fetching verified class timetable...</span>
              </div>
            ) : timetableSlots.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                <AlertCircle size={24} className="text-slate-300" />
                <span>
                  Grade {student?.classGrade} ({student?.section}) ke liye timetable database me majood nahi hai.
                </span>
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs border-collapse min-w-[760px]">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] bg-slate-100/70 text-[11px] font-semibold text-slate-700">
                      <th className="p-3.5 border-r border-[#e2e8f0] w-28 uppercase tracking-wider text-slate-500">
                        Day
                      </th>
                      {wingConfig.slots.map((ps) => (
                        <React.Fragment key={ps.periodNumber}>
                          <th className="p-3.5 border-r border-[#e2e8f0] last:border-0 min-w-[135px]">
                            <div className="font-bold text-slate-900">{ps.label}</div>
                            <div className="text-[10px] font-mono text-slate-500 font-normal">
                              {ps.timeRange}
                            </div>
                          </th>
                          {/* Period 3 ke baad BREAK Header column */}
                          {ps.periodNumber === 3 && (
                            <th className="p-3 border-r border-[#e2e8f0] bg-amber-50/70 text-center min-w-[85px]">
                              <div className="font-black text-amber-900 tracking-widest text-[11px]">BREAK</div>
                              <div className="text-[9px] font-mono text-amber-700 font-normal">{wingConfig.recess}</div>
                            </th>
                          )}
                        </React.Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {WEEK_DAYS.map((day) => {
                      const isToday = day === new Date().toLocaleDateString("en-US", { weekday: "long" });

                      return (
                        <tr
                          key={day}
                          className={`transition ${
                            isToday ? "bg-teal-50/20" : "hover:bg-slate-50/60"
                          }`}
                        >
                          <td className="p-3.5 font-bold border-r border-[#e2e8f0] bg-slate-50/50">
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-900">{day}</span>
                              {isToday && (
                                <span className="size-1.5 rounded-full bg-[#0f766e] no-print" title="Today" />
                              )}
                            </div>
                          </td>

                          {wingConfig.slots.map((ps) => {
                            const slot = timetableSlots.find(
                              (s) => s.day.toLowerCase() === day.toLowerCase() && s.periodNumber === ps.periodNumber
                            );

                            return (
                              <React.Fragment key={ps.periodNumber}>
                                <td className="p-3.5 border-r border-[#e2e8f0] last:border-0 align-top">
                                  {slot ? (
                                    <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-2.5 transition hover:border-[#0f766e]/40">
                                      <b className="text-slate-900 block font-bold leading-tight">
                                        {slot.subject}
                                      </b>
                                      <span className="text-[11px] text-slate-600 block mt-1">
                                        {slot.teacherName}
                                      </span>
                                      <span className="mt-1.5 inline-block font-mono text-[9px] font-bold text-[#0f766e] bg-white border border-teal-200/70 px-1.5 py-0.5 rounded">
                                        {slot.room}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="p-2 text-slate-300 font-mono text-center">
                                      —
                                    </div>
                                  )}
                                </td>

                                {/* Period 3 ke baad BREAK Cell jisme har din ka specific letter aayega (B, R, E, A, K) */}
                                {ps.periodNumber === 3 && (
                                  <td className="p-3.5 border-r border-[#e2e8f0] bg-amber-50/40 align-middle text-center">
                                    <div className="flex flex-col items-center justify-center py-2">
                                      <span className="text-2xl font-black text-amber-700 tracking-wider select-none font-mono">
                                        {BREAK_LETTERS[day] || "•"}
                                      </span>
                                      <span className="text-[9px] font-semibold text-amber-600 uppercase tracking-widest mt-0.5">
                                        Recess
                                      </span>
                                    </div>
                                  </td>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-[#e2e8f0] bg-slate-50/60 px-5 py-3 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <Coffee size={14} className="text-[#0f766e]" />
                Daily Recess Period: <b className="font-mono text-slate-700">{wingConfig.recess}</b>
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Official Campus Routine
              </span>
            </div>
          </div>
        )}

        {/* VIEW B: SINGLE DAY LECTURE TIMELINE */}
        {viewMode === "today" && (
          <div className="mt-6 space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1 no-print">
              {WEEK_DAYS.map((day) => (
                <button
                  key={day}
                  onClick={() => setSelectedDay(day)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition border ${
                    selectedDay === day
                      ? "border-[#0f766e] bg-[#0f766e] text-white shadow-xs"
                      : "border-[#e2e8f0] bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-3 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Lectures for {selectedDay}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {student ? `Grade ${student.classGrade} – Section ${student.section}` : "Loading..."}
                  </p>
                </div>
                <span className="rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-bold text-[#0f766e]">
                  {todayLectures.length} Lectures Scheduled
                </span>
              </div>

              {loading ? (
                <div className="py-12 text-center text-slate-400">
                  <Loader2 size={24} className="animate-spin text-[#0f766e] mx-auto mb-2" />
                  Loading lectures...
                </div>
              ) : todayLectures.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No lectures scheduled for {selectedDay}.
                </div>
              ) : (
                <div className="space-y-3">
                  {wingConfig.slots.map((ps) => {
                    const lecture = todayLectures.find((s) => s.periodNumber === ps.periodNumber);

                    return (
                      <React.Fragment key={ps.periodNumber}>
                        <div
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 transition hover:bg-slate-50"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="flex size-11 items-center justify-center rounded-xl bg-white border border-[#e2e8f0] text-sm font-bold text-slate-800 shadow-2xs">
                              P{ps.periodNumber}
                            </div>
                            <div>
                              <span className="block text-xs font-bold text-slate-800">
                                {ps.label}
                              </span>
                              <span className="block font-mono text-[11px] text-slate-500">
                                {ps.timeRange}
                              </span>
                            </div>
                          </div>

                          {lecture ? (
                            <div className="flex flex-1 flex-col sm:flex-row sm:items-center justify-between gap-2 border-t sm:border-t-0 border-slate-200 pt-2 sm:pt-0 sm:pl-6">
                              <div>
                                <h4 className="text-sm font-bold text-slate-900">
                                  {lecture.subject}
                                </h4>
                                <p className="text-xs text-slate-600 flex items-center gap-1.5 mt-0.5">
                                  <UserCheck size={13} className="text-[#0f766e]" />
                                  {lecture.teacherName}
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-[#0f766e]">
                                  <MapPin size={12} />
                                  {lecture.room}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="text-xs italic text-slate-400">
                              Unassigned Free Period
                            </div>
                          )}
                        </div>

                        {/* Timeline view me Period 3 ke baad Recess Break Card */}
                        {ps.periodNumber === 3 && (
                          <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-amber-900">
                            <div className="flex items-center gap-3">
                              <div className="flex size-9 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                                <Coffee size={18} />
                              </div>
                              <div>
                                <span className="block text-xs font-bold uppercase tracking-wider text-amber-900">
                                  Recess / Lunch Break
                                </span>
                                <span className="block text-[11px] font-mono text-amber-700">
                                  {wingConfig.recess} (30 mins)
                                </span>
                              </div>
                            </div>
                            <span className="rounded-full bg-amber-100 px-3 py-1 font-mono text-[11px] font-bold text-amber-800">
                              Break
                            </span>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </>
  );
}