"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Search,
  RotateCcw,
  CalendarDays,
  FileSpreadsheet,
} from "lucide-react";
import { PageHeader, Card } from "@/components/student-portal/shell";
import { supabase } from "@/lib/supabase";

interface AttendanceRecord {
  id: string;
  attendance_date: string; // YYYY-MM-DD
  day_name?: string;
  status: "Present" | "Late" | "Leave" | "Absent";
  check_in_time: string;
  remarks: string;
}

interface SupabaseAttendanceRow {
        id: string;
        attendance_date: string;
        day_name?: string;
        status?: string;
        check_in_time?: string;
        remarks?: string;
      }

export default function StudentAttendancePage() {
  const [loading, setLoading] = useState(true);
  const [allStudentRecords, setAllStudentRecords] = useState<AttendanceRecord[]>([]);

  // ─────────────────────────────────────────────────────────────
  // 1. CALENDAR VIEW FILTERS
  // ─────────────────────────────────────────────────────────────
  const [calYear, setCalYear] = useState<number>(new Date().getFullYear());
  const [calMonth, setCalMonth] = useState<number>(new Date().getMonth()); // 0-indexed

  // ─────────────────────────────────────────────────────────────
  // 2. DETAILED VIEW FILTERS
  // ─────────────────────────────────────────────────────────────
  const [tableStatusFilter, setTableStatusFilter] = useState<string>("ALL");
  const [tableDatePreset, setTableDatePreset] = useState<string>("THIS_MONTH");
  const [tableStartDate, setTableStartDate] = useState<string>(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-01`
  );
  const [tableEndDate, setTableEndDate] = useState<string>(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()}`
  );
  const [tableSearchQuery, setTableSearchQuery] = useState<string>("");

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const dayHeaders = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Date format helper: YYYY-MM-DD -> DD-MM-YY
  const formatDateToDDMMYY = (dateStr: string) => {
    if (!dateStr) return "—";
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      const year = parts[0].slice(-2); // YY
      const month = parts[1];          // MM
      const day = parts[2];            // DD
      return `${day}-${month}-${year}`;
    }
    return dateStr;
  };

  const getLoggedInRollNo = () => {
    if (typeof window === "undefined") return null;
    const rawStudent = localStorage.getItem("current_student");
    if (!rawStudent) return null;
    try {
      const parsed = JSON.parse(rawStudent);
      return parsed.roll_no || parsed.rollNo || null;
    } catch {
      return null;
    }
  };

  // Fetch Attendance Records from Supabase for logged-in student
  const fetchAttendance = useCallback(async () => {
    try {
      setLoading(true);
      const rollNo = getLoggedInRollNo();

      if (!rollNo || !supabase) {
        setAllStudentRecords([]);
        setLoading(false);
        return;
      }

      // First get student_id by roll_no
      const { data: stdData } = await supabase
        .from("students")
        .select("id")
        .or(`roll_no.eq.${rollNo},id.eq.${rollNo}`)
        .maybeSingle();

      const studentId = stdData?.id || rollNo;

      const { data, error } = await supabase
        .from("student_attendance")
        .select("*")
        .eq("student_id", studentId)
        .order("attendance_date", { ascending: false });

      if (error) throw error;

      if (data) {
        setAllStudentRecords(
          data.map((item: SupabaseAttendanceRow) => {
            let rawStatus = (item.status || "").toLowerCase().trim();
            let normalizedStatus: "Present" | "Late" | "Leave" | "Absent" = "Present";
            if (rawStatus === "present" || rawStatus === "p") normalizedStatus = "Present";
            else if (rawStatus === "late") normalizedStatus = "Late";
            else if (rawStatus === "leave" || rawStatus === "l") normalizedStatus = "Leave";
            else if (rawStatus === "absent" || rawStatus === "a") normalizedStatus = "Absent";

            return {
              id: item.id,
              attendance_date: item.attendance_date,
              day_name: item.day_name,
              status: normalizedStatus,
              check_in_time: item.check_in_time || "—",
              remarks: item.remarks || "Regular",
            };
          })
        );
      }
    } catch (err: unknown) {
      console.error("Error fetching attendance records:", (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  // ─────────────────────────────────────────────────────────────
  // CALENDAR COMPUTATION WITH AUTO-ABSENT FOR UNRECORDED WORKING DAYS
  // ─────────────────────────────────────────────────────────────
  const calendarDays = useMemo(() => {
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const firstDayIndex = new Date(calYear, calMonth, 1).getDay(); // 0 for Sun

    const days = [];
    const todayStr = new Date().toISOString().split("T")[0];

    // Empty offset cells
    for (let i = 0; i < firstDayIndex; i++) {
      days.push({ empty: true, key: `empty-${i}` });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayDate = new Date(calYear, calMonth, d);
      const dayOfWeek = dayDate.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isFutureDate = dateStr > todayStr;

      // Real match from Database
      const record = allStudentRecords.find((r) => r.attendance_date === dateStr);

      let status: "Present" | "Late" | "Leave" | "Absent" | "Weekend" | "Unrecorded" = isWeekend
        ? "Weekend"
        : isFutureDate
        ? "Unrecorded"
        : "Absent"; // Auto-mark absent if past working day has no record

      let time = "—";
      let remarks = isWeekend ? "Weekend / Off" : isFutureDate ? "Upcoming Date" : "Marked Absent (No Record)";

      if (record) {
        status = record.status;
        time = record.check_in_time;
        remarks = record.remarks;
      } else if (isWeekend || isFutureDate) {
        status = isWeekend ? "Weekend" : "Unrecorded";
      }

      days.push({
        empty: false,
        key: `day-${d}`,
        dayNum: d,
        dayName: dayHeaders[dayOfWeek],
        dateStr,
        isWeekend,
        status,
        time,
        remarks,
        hasRecord: Boolean(record),
      });
    }

    return days;
  }, [calYear, calMonth, allStudentRecords]);

  // Calendar Specific Month Statistics (Auto counting unrecorded past weekdays as Absent)
  const calStats = useMemo(() => {
const todayStr = new Date().toISOString().split("T")[0];
    const validDays = calendarDays.filter(
      (d) => !d.empty && !d.isWeekend && d.dateStr && d.dateStr <= todayStr
    );
    const totalWorking = validDays.length;

    let presentCount = 0;
    let lateCount = 0;
    let leaveCount = 0;
    let absentCount = 0;

    validDays.forEach((d) => {
      if (d.status === "Present") presentCount++;
      else if (d.status === "Late") lateCount++;
      else if (d.status === "Leave") leaveCount++;
      else absentCount++; // Unrecorded past weekdays count as Absent
    });

    const attended = presentCount + lateCount;
    const percentage = totalWorking > 0 ? Math.round((attended / totalWorking) * 100) : 0;

    return { totalWorking, presentCount, lateCount, leaveCount, absentCount, percentage };
  }, [calendarDays]);

  // ─────────────────────────────────────────────────────────────
  // DETAILED VIEW COMPUTATION (Merging Database + Auto Absent)
  // ─────────────────────────────────────────────────────────────
  const fullDetailedRecords = useMemo(() => {
    if (allStudentRecords.length === 0) return [];

    // Find min and max date from records to generate complete daily timeline
    const dates = allStudentRecords.map((r) => r.attendance_date).sort();
    const startDateStr = dates[0];
    const todayStr = new Date().toISOString().split("T")[0];
    const endDateStr = todayStr > dates[dates.length - 1] ? todayStr : dates[dates.length - 1];

    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    const timelineMap = new Map<string, AttendanceRecord>();

    allStudentRecords.forEach((r) => {
      timelineMap.set(r.attendance_date, r);
    });

    const completeList: AttendanceRecord[] = [];
    const curr = new Date(end);

    while (curr >= start) {
      const dateStr = curr.toISOString().split("T")[0];
      const dayOfWeek = curr.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

      if (!isWeekend) {
        if (timelineMap.has(dateStr)) {
          completeList.push(timelineMap.get(dateStr)!);
        } else {
          // Auto-generated Absent record for unrecorded past weekday
          completeList.push({
            id: `auto-absent-${dateStr}`,
            attendance_date: dateStr,
            day_name: dayHeaders[dayOfWeek],
            status: "Absent",
            check_in_time: "—",
            remarks: "Marked Absent (System Auto-Log)",
          });
        }
      }
      curr.setDate(curr.getDate() - 1);
    }

    return completeList;
  }, [allStudentRecords]);

  const filteredTableRecords = useMemo(() => {
    return fullDetailedRecords.filter((item) => {
      const itemDate = item.attendance_date;
      if (!itemDate) return false;

      const matchStatus = tableStatusFilter === "ALL" ? true : item.status === tableStatusFilter;

      let matchDate = true;
      const now = new Date();
      const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      
      const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevMonthPrefix = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, "0")}`;

      if (tableDatePreset === "THIS_MONTH") {
        matchDate = itemDate.startsWith(currentMonthPrefix);
      } else if (tableDatePreset === "LAST_MONTH") {
        matchDate = itemDate.startsWith(prevMonthPrefix);
      } else if (tableDatePreset === "CUSTOM") {
        matchDate = itemDate >= tableStartDate && itemDate <= tableEndDate;
      }

      const query = tableSearchQuery.toLowerCase().trim();
      const formattedDateForSearch = formatDateToDDMMYY(itemDate).toLowerCase();
      const matchSearch =
        query === "" ||
        itemDate.toLowerCase().includes(query) ||
        formattedDateForSearch.includes(query) ||
        (item.remarks || "").toLowerCase().includes(query) ||
        (item.day_name || "").toLowerCase().includes(query);

      return matchStatus && matchDate && matchSearch;
    });
  }, [fullDetailedRecords, tableStatusFilter, tableDatePreset, tableStartDate, tableEndDate, tableSearchQuery]);

  const handlePrevCalMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((prev) => prev - 1);
    } else {
      setCalMonth((prev) => prev - 1);
    }
  };

  const handleNextCalMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((prev) => prev + 1);
    } else {
      setCalMonth((prev) => prev + 1);
    }
  };

  const resetTableFilters = () => {
    const now = new Date();
    setTableStatusFilter("ALL");
    setTableDatePreset("THIS_MONTH");
    setTableStartDate(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
    );
    setTableEndDate(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()}`
    );
    setTableSearchQuery("");
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Attendance & Punctuality"
        title="Student Attendance Sheet"
        description="View day-to-day calendar attendance, check-in timings, and filter your historical log records."
      />

      {/* Monthly Metrics Summary Cards (Auto-calculated with Absents) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Working Days
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-slate-800">{calStats.totalWorking}</h3>
            <span className="text-[11px] font-bold text-[#0f766e]">{calStats.percentage}% Attended</span>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
            Present (P)
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-emerald-700">{calStats.presentCount}</h3>
            <CheckCircle2 size={18} className="text-emerald-600" />
          </div>
        </div>

        <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-4 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
            Late Check-In
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-amber-700">{calStats.lateCount}</h3>
            <Clock size={18} className="text-amber-600" />
          </div>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-800">
            Leaves (L)
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-blue-700">{calStats.leaveCount}</h3>
            <AlertTriangle size={18} className="text-blue-600" />
          </div>
        </div>

        <div className="rounded-2xl border border-rose-100 bg-rose-50/50 p-4 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-800">
            Absent (A)
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-rose-700">{calStats.absentCount}</h3>
            <XCircle size={18} className="text-rose-600" />
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* SECTION 1: CALENDAR VIEW                                     */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <Card className="overflow-hidden p-0 border border-slate-200/80 shadow-sm">
        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 bg-white px-5 py-4 gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-teal-50 text-[#0f766e]">
              <CalendarDays size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Monthly Calendar View
              </h3>
              <p className="text-[11px] text-slate-500">
                Unrecorded weekdays are automatically logged as Absent.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={calMonth}
              onChange={(e) => setCalMonth(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-[#0f766e] focus:bg-white cursor-pointer"
            >
              {monthNames.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={calYear}
              onChange={(e) => setCalYear(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-[#0f766e] focus:bg-white font-mono cursor-pointer"
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
              <button
                onClick={handlePrevCalMonth}
                className="flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                onClick={handleNextCalMonth}
                className="flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* Calendar Legend Bar */}
        <div className="flex flex-wrap items-center justify-between bg-slate-50/60 px-5 py-2.5 text-[11px] font-semibold border-b border-slate-100 gap-2">
          <span className="text-slate-500">
            Displaying: <b className="text-slate-800">{monthNames[calMonth]} {calYear}</b>
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="size-2 rounded-full bg-emerald-600" /> P (Present)
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <span className="size-2 rounded-full bg-amber-500" /> Late
            </span>
            <span className="inline-flex items-center gap-1.5 text-blue-700">
              <span className="size-2 rounded-full bg-blue-500" /> L (Leave)
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-700">
              <span className="size-2 rounded-full bg-rose-600" /> A (Absent)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <span className="size-2 rounded-full bg-slate-300" /> Weekend / Off
            </span>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <Loader2 size={32} className="animate-spin text-[#0f766e] mb-2" />
            <p className="text-xs font-medium">Fetching monthly attendance records...</p>
          </div>
        ) : (
          <div className="p-4 sm:p-6">
            <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-bold uppercase tracking-wider text-slate-400">
              {dayHeaders.map((dh) => (
                <div key={dh} className="py-2">
                  {dh}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2 sm:gap-2.5">
              {calendarDays.map((d) => {
                if (d.empty) {
                  return (
                    <div
                      key={d.key}
                      className="min-h-[92px] rounded-2xl bg-slate-50/30 border border-transparent"
                    />
                  );
                }

                const isP = d.status === "Present";
                const isLate = d.status === "Late";
                const isL = d.status === "Leave";
                const isA = d.status === "Absent";
                const isOff = d.status === "Weekend";
                const isUnrecorded = d.status === "Unrecorded";

                return (
                  <div
                    key={d.key}
                    className={`group relative flex min-h-[96px] flex-col justify-between rounded-2xl border p-2 sm:p-2.5 transition-all duration-150 ${
                      isOff || isUnrecorded
                        ? "border-slate-100 bg-slate-50/70 text-slate-400"
                        : isP
                        ? "border-emerald-200 bg-emerald-50/50 hover:border-emerald-400 hover:shadow-xs"
                        : isLate
                        ? "border-amber-200 bg-amber-50/50 hover:border-amber-400 hover:shadow-xs"
                        : isL
                        ? "border-blue-200 bg-blue-50/50 hover:border-blue-400 hover:shadow-xs"
                        : "border-rose-200 bg-rose-50/50 hover:border-rose-400 hover:shadow-xs"
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="block text-sm sm:text-base font-extrabold leading-none text-slate-900">
                          {d.dayNum}
                        </span>
                        <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {d.dayName}
                        </span>
                      </div>

                      {isOff ? (
                        <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[9px] font-black text-slate-500 uppercase">
                          Off
                        </span>
                      ) : isUnrecorded ? (
                        <span className="rounded-md bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[9px] font-semibold text-slate-400">
                          —
                        </span>
                      ) : isP ? (
                        <span className="flex size-5 items-center justify-center rounded-md bg-emerald-600 text-[11px] font-black text-white shadow-xs">
                          P
                        </span>
                      ) : isLate ? (
                        <span className="rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-white shadow-xs uppercase">
                          Late
                        </span>
                      ) : isL ? (
                        <span className="flex size-5 items-center justify-center rounded-md bg-blue-600 text-[11px] font-black text-white shadow-xs">
                          L
                        </span>
                      ) : (
                        <span className="flex size-5 items-center justify-center rounded-md bg-rose-600 text-[11px] font-black text-white shadow-xs">
                          A
                        </span>
                      )}
                    </div>

                    <div className="mt-2 pt-1 border-t border-black/5">
                      <span className="block text-[9px] uppercase font-semibold text-slate-400 leading-tight">
                        Check-in
                      </span>
                      <span
                        className={`block font-mono text-[11px] font-bold leading-tight ${
                          isOff || isUnrecorded
                            ? "text-slate-400"
                            : isP
                            ? "text-emerald-800"
                            : isLate
                            ? "text-amber-800"
                            : isL
                            ? "text-blue-800"
                            : "text-rose-700"
                        }`}
                      >
                        {d.time}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* SECTION 2: DETAILED VIEW (WITH AUTO ABSENTS)                   */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <Card className="overflow-hidden p-0 border border-slate-200/80 shadow-sm">
        <div className="border-b border-slate-100 bg-white px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="grid size-9 place-items-center rounded-xl bg-teal-50 text-[#0f766e]">
                <FileSpreadsheet size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Detailed Attendance History Ledger
                </h3>
                <p className="text-[11px] text-slate-500">
                  Includes recorded logs and system auto-logged absents for unrecorded weekdays.
                </p>
              </div>
            </div>

            <span className="rounded-full bg-teal-50 border border-teal-200/60 px-3 py-1 text-xs font-bold text-[#0f766e]">
              {filteredTableRecords.length} Filtered Entries
            </span>
          </div>

          {/* EXTENDED MULTI-FILTER CONTROLS BAR */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/70 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Filter by Status
              </label>
              <select
                value={tableStatusFilter}
                onChange={(e) => setTableStatusFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 outline-none focus:border-[#0f766e] cursor-pointer"
              >
                <option value="ALL">All Statuses (P, Late, L, A)</option>
                <option value="Present">Present Only (P)</option>
                <option value="Late">Late Check-in Only</option>
                <option value="Leave">Leaves Only (L)</option>
                <option value="Absent">Absents Only (A)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Date Range Preset
              </label>
              <select
                value={tableDatePreset}
                onChange={(e) => setTableDatePreset(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 outline-none focus:border-[#0f766e] cursor-pointer"
              >
                <option value="THIS_MONTH">Current Month</option>
                <option value="LAST_MONTH">Last Month</option>
                <option value="FULL_SESSION">All Database Records</option>
                <option value="CUSTOM">Custom Date Range 📅</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Search Remarks / Date
              </label>
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="e.g. 15-10-26, Late..."
                  value={tableSearchQuery}
                  onChange={(e) => setTableSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-2.5 py-1.5 font-medium text-slate-700 outline-none focus:border-[#0f766e]"
                />
              </div>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={resetTableFilters}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Reset Filters</span>
              </button>
            </div>

            {tableDatePreset === "CUSTOM" && (
              <div className="sm:col-span-2 lg:col-span-4 pt-2 border-t border-slate-200/60 flex flex-wrap items-center gap-3">
                <span className="font-bold text-slate-600 text-[11px]">Select Range:</span>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">From:</span>
                  <input
                    type="date"
                    value={tableStartDate}
                    onChange={(e) => setTableStartDate(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-700 outline-none focus:border-[#0f766e]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">To:</span>
                  <input
                    type="date"
                    value={tableEndDate}
                    onChange={(e) => setTableEndDate(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-700 outline-none focus:border-[#0f766e]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Detailed Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Attendance Date (DD-MM-YY)</th>
                <th className="px-6 py-3.5">Day</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Check-In Time</th>
                <th className="px-6 py-3.5">Official Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <Loader2 size={24} className="animate-spin text-[#0f766e] mx-auto mb-2" />
                    Loading database logs...
                  </td>
                </tr>
              ) : filteredTableRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400 text-xs">
                    No attendance records found matching these specific filters.
                  </td>
                </tr>
              ) : (
                filteredTableRecords.map((d) => {
                  const isP = d.status === "Present";
                  const isLate = d.status === "Late";
                  const isL = d.status === "Leave";
                  const isA = d.status === "Absent";
                  const formattedDate = formatDateToDDMMYY(d.attendance_date);

                  return (
                    <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-3.5 font-bold text-slate-900 font-mono">
                        {formattedDate}
                      </td>
                      <td className="px-6 py-3.5 font-semibold text-slate-600">
                        {d.day_name || "—"}
                      </td>
                      <td className="px-6 py-3.5">
                        {isP && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-bold text-emerald-700">
                            <span className="size-1.5 rounded-full bg-emerald-600" />
                            P (Present)
                          </span>
                        )}
                        {isLate && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-0.5 text-xs font-bold text-amber-700">
                            <Clock size={12} className="text-amber-600" />
                            Late Check-In
                          </span>
                        )}
                        {isL && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-0.5 text-xs font-bold text-blue-700">
                            <AlertTriangle size={12} className="text-blue-600" />
                            L (Approved Leave)
                          </span>
                        )}
                        {isA && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3 py-0.5 text-xs font-bold text-rose-700">
                            <XCircle size={12} className="text-rose-600" />
                            A (Absent)
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-800">
                        {d.check_in_time}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500">
                        {d.remarks}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}