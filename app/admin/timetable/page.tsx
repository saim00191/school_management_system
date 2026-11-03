"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  CalendarDays,
  Clock,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Printer,
  Users,
  Edit3,
  X,
  Plus,
  Trash2,
  Save,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

export interface Teacher {
  id: string;
  empCode: string;
  name: string;
  primarySubject: string;
  maxWeeklyPeriods: number;
}

export interface PeriodSlot {
  periodNumber: number;
  label: string;
  timeRange: string;
  durationMinutes: number;
}

export interface GradeTierConfig {
  key: "primary" | "middle" | "senior";
  tierName: string;
  gradeRange: string;
  applicableGrades: number[];
  dailyPeriodsCount: number;
  weeklyPeriodsCount: number;
  schoolHours: string;
  recessWindow: string;
  description: string;
  slots: PeriodSlot[];
}
// Supabase raw row types for strict type safety
interface SupabaseTeacherRow {
  id: string;
  emp_code?: string;
  full_name: string;
  specialization?: string;
  weekly_workload?: string | number;
  assigned_department?: string;
}

interface SupabaseTimetableRow {
  id: string;
  class_grade?: number;
  grade?: number;
  section: string;
  day_name: string;
  period_number: number;
  subject: string;
  teacher_id: string;
  teacher_name?: string;
  room: string;
  time_range?: string;
}

interface SupabaseBellScheduleRow {
  tier_key: string;
  tier_name: string;
  school_hours: string;
  recess_window: string;
  description: string;
  daily_periods_count: number;
  weekly_periods_count: number;
  slots: PeriodSlot[];
}

interface SupabaseSettingRow {
  key: string;
  value: string;
}

export interface TimetableEntry {
  id?: string;
  classGrade: number;
  section: string;
  day: string;
  periodNumber: number;
  subject: string;
  teacherId: string;
  teacherName?: string;
  room: string;
  timeRange?: string;
}

const DEFAULT_TIERS: Record<"primary" | "middle" | "senior", GradeTierConfig> = {
  primary: {
    key: "primary",
    tierName: "Primary Wing Schedule",
    gradeRange: "Class 1 – 5",
    applicableGrades: [1, 2, 3, 4, 5],
    dailyPeriodsCount: 5,
    weeklyPeriodsCount: 25,
    schoolHours: "08:00 AM – 12:35 PM",
    recessWindow: "09:50 AM – 10:20 AM",
    description: "Early dismissal routine with 45-minute lesson segments.",
    slots: [
      { periodNumber: 1, label: "Period 1", timeRange: "08:20 AM - 09:05 AM", durationMinutes: 45 },
      { periodNumber: 2, label: "Period 2", timeRange: "09:05 AM - 09:50 AM", durationMinutes: 45 },
      { periodNumber: 3, label: "Period 3", timeRange: "10:20 AM - 11:05 AM", durationMinutes: 45 },
      { periodNumber: 4, label: "Period 4", timeRange: "11:05 AM - 11:50 AM", durationMinutes: 45 },
      { periodNumber: 5, label: "Period 5", timeRange: "11:50 AM - 12:35 PM", durationMinutes: 45 },
    ],
  },
  middle: {
    key: "middle",
    tierName: "Middle Wing Schedule",
    gradeRange: "Class 6 – 8",
    applicableGrades: [6, 7, 8],
    dailyPeriodsCount: 6,
    weeklyPeriodsCount: 30,
    schoolHours: "08:00 AM – 01:20 PM",
    recessWindow: "10:35 AM – 11:05 AM",
    description: "Standard secondary foundation curriculum schedule.",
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
    key: "senior",
    tierName: "Senior Wing Schedule",
    gradeRange: "Class 9 – 10",
    applicableGrades: [9, 10],
    dailyPeriodsCount: 7,
    weeklyPeriodsCount: 35,
    schoolHours: "08:00 AM – 02:00 PM",
    recessWindow: "10:35 AM – 11:05 AM",
    description: "Extended day featuring practical laboratory and board prep sessions.",
    slots: [
      { periodNumber: 1, label: "Period 1", timeRange: "08:20 AM - 09:05 AM", durationMinutes: 45 },
      { periodNumber: 2, label: "Period 2", timeRange: "09:05 AM - 09:50 AM", durationMinutes: 45 },
      { periodNumber: 3, label: "Period 3", timeRange: "09:50 AM - 10:35 AM", durationMinutes: 45 },
      { periodNumber: 4, label: "Period 4", timeRange: "11:05 AM - 11:50 AM", durationMinutes: 45 },
      { periodNumber: 5, label: "Period 5", timeRange: "11:50 AM - 12:35 PM", durationMinutes: 45 },
      { periodNumber: 6, label: "Period 6", timeRange: "12:35 PM - 01:20 PM", durationMinutes: 45 },
      { periodNumber: 7, label: "Period 7", timeRange: "01:20 PM - 02:00 PM", durationMinutes: 40 },
    ],
  },
};

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const CLASS_GRADES = Array.from({ length: 10 }, (_, i) => i + 1);
const SECTIONS = ["A", "B"];

const SUBJECT_LIST = [
  "Mathematics",
  "English Language",
  "General Science",
  "Urdu Literature",
  "Computer Science",
  "Pakistan Studies",
  "Islamiat",
  "Physics",
  "Chemistry",
  "Biology",
  "Physical Education",
  "Fine Arts",
];

export default function AdminTimetableSchedulerPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [tierConfigs, setTierConfigs] = useState(DEFAULT_TIERS);
  const [morningAssembly, setMorningAssembly] = useState("08:00 AM - 08:20 AM");

  const [loading, setLoading] = useState(true);
  const [savingSlot, setSavingSlot] = useState(false);

  // Active Selections
  const [selectedGrade, setSelectedGrade] = useState<number>(1);
  const [selectedSection, setSelectedSection] = useState<string>("A");
  const [selectedDay, setSelectedDay] = useState<string>("Monday");

  // Modals State
  const [editingTierKey, setEditingTierKey] = useState<"primary" | "middle" | "senior" | null>(null);
  const [tempTierConfig, setTempTierConfig] = useState<GradeTierConfig | null>(null);

  const [activeSlot, setActiveSlot] = useState<{
    periodNumber: number;
    timeRange: string;
    subject: string;
    teacherId: string;
    room: string;
  } | null>(null);

  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const currentTierConfig: GradeTierConfig = useMemo(() => {
    if (selectedGrade <= 5) return tierConfigs.primary;
    if (selectedGrade <= 8) return tierConfigs.middle;
    return tierConfigs.senior;
  }, [selectedGrade, tierConfigs]);

  // 1. SUPABASE FETCH
  const loadDatabaseData = useCallback(async () => {
    try {
      setLoading(true);

      const { data: dbTeachers, error: teacherError } = await supabase
        .from("teachers")
        .select("id, emp_code, full_name, specialization, weekly_workload, assigned_department")
        .order("full_name", { ascending: true });

      if (teacherError) throw teacherError;

      if (dbTeachers && dbTeachers.length > 0) {
        setTeachers(
          (dbTeachers as SupabaseTeacherRow[]).map((row) => {
            let maxPeriods = 24;
            if (row.weekly_workload) {
              const matched = String(row.weekly_workload).match(/\d+/);
              if (matched) maxPeriods = parseInt(matched[0], 10);
            }

            return {
              id: row.id,
              empCode: row.emp_code || "",
              name: row.full_name,
              primarySubject: row.specialization || row.assigned_department || "General",
              maxWeeklyPeriods: maxPeriods,
            };
          })
        );
      }

      // Fetch school_timetables including time_range
      const { data: dbEntries, error: ttError } = await supabase
        .from("school_timetables")
        .select("*");

      if (ttError) throw ttError;

      if (dbEntries) {
        setTimetable(
         (dbEntries as SupabaseTimetableRow[]).map((row) => ({
            id: row.id,
         classGrade: Number(row.class_grade ?? row.grade ?? 1),
            section: row.section,
            day: row.day_name,
            periodNumber: row.period_number,
            subject: row.subject,
            teacherId: row.teacher_id,
            teacherName: row.teacher_name,
            room: row.room,
            timeRange: row.time_range || "",
          }))
        );
      }

      const { data: dbSchedules } = await supabase
        .from("institutional_bell_schedules")
        .select("*");

      if (dbSchedules && dbSchedules.length > 0) {
        const loadedConfigs = { ...DEFAULT_TIERS };
    (dbSchedules as SupabaseBellScheduleRow[]).forEach((row) => {
          if (row.tier_key && loadedConfigs[row.tier_key as keyof typeof DEFAULT_TIERS]) {
            const k = row.tier_key as keyof typeof DEFAULT_TIERS;
            loadedConfigs[k] = {
              ...loadedConfigs[k],
              tierName: row.tier_name,
              schoolHours: row.school_hours,
              recessWindow: row.recess_window,
              description: row.description,
              dailyPeriodsCount: row.daily_periods_count,
              weeklyPeriodsCount: row.weekly_periods_count,
              slots: Array.isArray(row.slots) ? row.slots : loadedConfigs[k].slots,
            };
          }
        });
        setTierConfigs(loadedConfigs);
      }

      const { data: settingsData } = await supabase
        .from("institutional_settings")
        .select("value")
        .eq("key", "morning_assembly")
        .maybeSingle();

      if (settingsData?.value) {
        setMorningAssembly(settingsData.value);
      }
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message: `Database Retrieval Error: ${(err as Error).message || "Failed to load database records"}`,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDatabaseData();
  }, [loadDatabaseData]);

  // 2. CONFLICT CHECKING & WORKLOAD
  const getBusyTeachers = (day: string, periodNumber: number, currentGrade: number, currentSection: string) => {
    return timetable
      .filter(
        (entry) =>
          entry.day === day &&
          entry.periodNumber === periodNumber &&
          !(entry.classGrade === currentGrade && entry.section === currentSection)
      )
      .map((entry) => ({
        teacherId: entry.teacherId,
        assignedTo: `Class ${entry.classGrade}-${entry.section}`,
      }));
  };

  const teacherLoadMap = useMemo(() => {
    const map: Record<string, number> = {};
    teachers.forEach((t) => (map[t.id] = 0));
    timetable.forEach((e) => {
      if (e.teacherId && map[e.teacherId] !== undefined) {
        map[e.teacherId] += 1;
      }
    });
    return map;
  }, [timetable, teachers]);

  const availableTeachersForActiveSlot = useMemo(() => {
    if (!activeSlot) return [];
    const busy = getBusyTeachers(selectedDay, activeSlot.periodNumber, selectedGrade, selectedSection);
    const busyIds = new Set(busy.map((b) => b.teacherId));

    return teachers.map((t) => {
      const isBusy = busyIds.has(t.id);
      const conflictAssignment = busy.find((b) => b.teacherId === t.id);
      const currentLoad = teacherLoadMap[t.id] || 0;
      return {
        ...t,
        isBusy,
        conflictAssignment: conflictAssignment?.assignedTo,
        isOverloaded: currentLoad >= t.maxWeeklyPeriods,
        currentLoad,
      };
    });
  }, [activeSlot, selectedDay, selectedGrade, selectedSection, teachers, timetable, teacherLoadMap]);

  // 3. DATABASE UPSERT ACTIONS (EDITABLE TIME_RANGE)
  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSlot) return;

    if (!activeSlot.subject || !activeSlot.teacherId) {
      setNotification({ type: "error", message: "Please select both a Subject and an Instructor." });
      return;
    }

    const busyList = getBusyTeachers(selectedDay, activeSlot.periodNumber, selectedGrade, selectedSection);
    const isConflict = busyList.some((b) => b.teacherId === activeSlot.teacherId);

    if (isConflict) {
      setNotification({
        type: "error",
        message: "Faculty Conflict: This instructor is already allocated to another classroom for this exact period.",
      });
      return;
    }

    const assignedTeacher = teachers.find((t) => t.id === activeSlot.teacherId);
    const roomName = activeSlot.room.trim() || `R-${selectedGrade}0${selectedSection === "A" ? "1" : "2"}`;

    // Guarantee time_range is never null
    const matchedSlotConfig = currentTierConfig.slots.find((s) => s.periodNumber === activeSlot.periodNumber);
    const finalTimeRange = activeSlot.timeRange?.trim() || matchedSlotConfig?.timeRange || "08:20 AM - 09:05 AM";

    try {
      setSavingSlot(true);

      const payload = {
        class_grade: selectedGrade,
        section: selectedSection,
        day_name: selectedDay,
        period_number: activeSlot.periodNumber,
        subject: activeSlot.subject,
        teacher_id: activeSlot.teacherId,
        teacher_name: assignedTeacher?.name || "Teacher",
        room: roomName,
        time_range: finalTimeRange,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("school_timetables")
        .upsert(payload, { onConflict: "class_grade,section,day_name,period_number" })
        .select()
        .single();

      if (error) throw error;

      setTimetable((prev) => {
        const filtered = prev.filter(
          (item) =>
            !(
              item.classGrade === selectedGrade &&
              item.section === selectedSection &&
              item.day === selectedDay &&
              item.periodNumber === activeSlot.periodNumber
            )
        );

        return [
          ...filtered,
          {
            id: data?.id,
            classGrade: selectedGrade,
            section: selectedSection,
            day: selectedDay,
            periodNumber: activeSlot.periodNumber,
            subject: activeSlot.subject,
            teacherId: activeSlot.teacherId,
            teacherName: assignedTeacher?.name,
            room: roomName,
            timeRange: finalTimeRange,
          },
        ];
      });

      setNotification({
        type: "success",
        message: `Period ${activeSlot.periodNumber} (${finalTimeRange}) saved to database for Class ${selectedGrade}-${selectedSection}.`,
      });
      setActiveSlot(null);
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message: `Failed to save slot to database: ${(err as Error).message}`,
      });
    } finally {
      setSavingSlot(false);
      setTimeout(() => setNotification(null), 3500);
    }
  };

  const handleRemoveSlot = async (periodNumber: number) => {
    try {
      const { error } = await supabase
        .from("school_timetables")
        .delete()
        .eq("class_grade", selectedGrade)
        .eq("section", selectedSection)
        .eq("day_name", selectedDay)
        .eq("period_number", periodNumber);

      if (error) throw error;

      setTimetable((prev) =>
        prev.filter(
          (item) =>
            !(
              item.classGrade === selectedGrade &&
              item.section === selectedSection &&
              item.day === selectedDay &&
              item.periodNumber === periodNumber
            )
        )
      );

      setNotification({
        type: "success",
        message: `Period ${periodNumber} vacated and removed from database.`,
      });
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message: `Failed to delete slot: ${(err as Error).message}`,
      });
    } finally {
      setTimeout(() => setNotification(null), 3000);
    }
  };

  // 4. PERSIST BELL SCHEDULE CONFIGURATION IN SUPABASE
  const handleOpenTierEditor = (tierKey: "primary" | "middle" | "senior") => {
    setEditingTierKey(tierKey);
    setTempTierConfig(JSON.parse(JSON.stringify(tierConfigs[tierKey])));
  };

  const handleSaveTierConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTierKey || !tempTierConfig) return;

    try {
      const { error } = await supabase
        .from("institutional_bell_schedules")
        .upsert(
          {
            tier_key: editingTierKey,
            tier_name: tempTierConfig.tierName,
            grade_range: tempTierConfig.gradeRange,
            school_hours: tempTierConfig.schoolHours,
            recess_window: tempTierConfig.recessWindow,
            description: tempTierConfig.description,
            daily_periods_count: tempTierConfig.slots.length,
            weekly_periods_count: tempTierConfig.slots.length * 5,
            slots: tempTierConfig.slots,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "tier_key" }
        );

      if (error) throw error;

      setTierConfigs((prev) => ({
        ...prev,
        [editingTierKey]: tempTierConfig,
      }));

      // Synchronize time_ranges in school_timetables for classes under this wing
      const gradesToUpdate = tempTierConfig.applicableGrades;
      for (const slot of tempTierConfig.slots) {
        await supabase
          .from("school_timetables")
          .update({ time_range: slot.timeRange })
          .in("class_grade", gradesToUpdate)
          .eq("period_number", slot.periodNumber);
      }

      setNotification({
        type: "success",
        message: `${tempTierConfig.tierName} bell schedule & timings synchronized in database.`,
      });
      setEditingTierKey(null);
      setTempTierConfig(null);
      loadDatabaseData();
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message: `Failed to update bell schedule in database: ${(err as Error).message}`,
      });
    } finally {
      setTimeout(() => setNotification(null), 3500);
    }
  };

  const handleSaveMorningAssembly = async (newVal: string) => {
    setMorningAssembly(newVal);
    await supabase
      .from("institutional_settings")
      .upsert({ key: "morning_assembly", value: newVal }, { onConflict: "key" });
  };

  const handleSlotFieldChange = (index: number, field: keyof PeriodSlot, value: string | number) => {
    if (!tempTierConfig) return;
    const updatedSlots = [...tempTierConfig.slots];
    updatedSlots[index] = {
      ...updatedSlots[index],
      [field]: value,
    };
    setTempTierConfig({
      ...tempTierConfig,
      slots: updatedSlots,
      dailyPeriodsCount: updatedSlots.length,
      weeklyPeriodsCount: updatedSlots.length * 5,
    });
  };

  const handleAddPeriodToTier = () => {
    if (!tempTierConfig) return;
    const nextNumber = tempTierConfig.slots.length + 1;
    const newSlot: PeriodSlot = {
      periodNumber: nextNumber,
      label: `Period ${nextNumber}`,
      timeRange: "01:20 PM - 02:00 PM",
      durationMinutes: 40,
    };
    const updated = [...tempTierConfig.slots, newSlot];
    setTempTierConfig({
      ...tempTierConfig,
      slots: updated,
      dailyPeriodsCount: updated.length,
      weeklyPeriodsCount: updated.length * 5,
    });
  };

  const handleRemovePeriodFromTier = (index: number) => {
    if (!tempTierConfig || tempTierConfig.slots.length <= 1) return;
    const updated = tempTierConfig.slots
      .filter((_, i) => i !== index)
      .map((s, idx) => ({
        ...s,
        periodNumber: idx + 1,
        label: s.label.startsWith("Period ") ? `Period ${idx + 1}` : s.label,
      }));
    setTempTierConfig({
      ...tempTierConfig,
      slots: updated,
      dailyPeriodsCount: updated.length,
      weeklyPeriodsCount: updated.length * 5,
    });
  };

  return (
    <>
      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap");

        .timetable-manager,
        .timetable-manager * {
          font-family: "Poppins", sans-serif !important;
        }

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
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="timetable-manager min-h-screen w-full max-w-full overflow-x-hidden bg-[#f8fafc] text-[#0f172a] p-4 sm:p-6 lg:p-8">
        
        {/* Header Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#e2e8f0] pb-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[#0f766e]">
              <CalendarDays size={24} />
              <span className="text-xs font-bold uppercase tracking-wider">
                Academic Administration Portal
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0f172a] mt-1 truncate">
              Master School Timetable & Faculty Scheduler
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live database-synchronized routine scheduler with conflict checks and customizable wing bell timings.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={loadDatabaseData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
              title="Refresh live data from database"
            >
              <RefreshCw size={14} className={loading ? "animate-spin text-[#0f766e]" : "text-slate-500"} />
             Refresh
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f766e] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#115e59]"
            >
              <Printer size={15} />
              Print Timetable
            </button>
          </div>
        </div>

        {/* Global Feedback Banner */}
        {notification && (
          <div
            className={`mt-4 flex items-center justify-between rounded-xl p-3.5 text-xs font-semibold shadow-sm animate-in fade-in ${
              notification.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {notification.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{notification.message}</span>
            </div>
            <button onClick={() => setNotification(null)} className="opacity-70 hover:opacity-100">
              Dismiss
            </button>
          </div>
        )}

        {/* SECTION 1: BELL SCHEDULE WING CARDS */}
        <div className="mt-6 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between border-b border-[#e2e8f0] pb-3 mb-4 gap-2">
            <div className="flex items-center gap-2 text-[#0f766e]">
              <Clock size={20} />
              <h2 className="text-sm font-bold text-[#0f172a]">
                Institutional Bell Schedule & Period Distribution By Wing
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Morning Assembly:</span>
              <input
                type="text"
                value={morningAssembly}
                onChange={(e) => handleSaveMorningAssembly(e.target.value)}
                className="rounded-lg border border-[#e2e8f0] bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800 font-mono outline-none focus:border-[#0f766e] focus:bg-white"
                title="Click to edit Morning Assembly timing"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(["primary", "middle", "senior"] as const).map((tierKey) => {
              const config = tierConfigs[tierKey];
              const isCurrentSelected = currentTierConfig.key === tierKey;

              return (
                <div
                  key={tierKey}
                  className={`relative rounded-2xl border p-4 transition min-w-0 ${
                    isCurrentSelected
                      ? "border-[#0f766e] bg-teal-50/40 shadow-xs"
                      : "border-[#e2e8f0] bg-slate-50/60"
                  }`}
                >
                  <button
                    onClick={() => handleOpenTierEditor(tierKey)}
                    className="absolute top-3.5 right-3.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#0f766e] hover:text-[#0f766e] shadow-2xs transition"
                    title="Edit periods, times, and hours"
                  >
                    <Edit3 size={12} />
                    Edit
                  </button>

                  <div className="flex items-center gap-2 pr-16 flex-wrap">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        tierKey === "primary"
                          ? "bg-teal-100 text-[#0f766e]"
                          : tierKey === "middle"
                          ? "bg-blue-100 text-blue-700"
                          : "bg-purple-100 text-purple-700"
                      }`}
                    >
                      {config.gradeRange}
                    </span>
                    <span className="text-xs font-bold text-slate-700">
                      {config.dailyPeriodsCount} Teaching Periods
                    </span>
                  </div>

                  <h3 className="mt-2 text-sm font-bold text-slate-900 truncate">{config.tierName}</h3>
                  <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">{config.description}</p>

                  <div className="mt-3 space-y-1.5 border-t border-slate-200/60 pt-2 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>School Hours:</span>
                      <b className="font-mono text-slate-800">{config.schoolHours}</b>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Recess Break:</span>
                      <b className="font-mono text-[#0f766e]">{config.recessWindow}</b>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Weekly Load:</span>
                      <b className="text-slate-800">{config.weeklyPeriodsCount} Periods / Week</b>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SECTION 2: CLASS SCHEDULER & WORKLOAD */}
        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          
          {/* LEFT: TIMETABLE ASSIGNMENT BUILDER */}
          <div className="space-y-6 min-w-0 w-full">
            
            <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm space-y-4">
              
              {/* Grade Selector */}
              <div>
                <div className="flex items-center justify-between mb-2 flex-wrap gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Step 1: Select Academic Grade (Class 1 to 10)
                  </span>
                  <span className="text-xs font-semibold text-[#0f766e]">
                    Active: {currentTierConfig.tierName} ({currentTierConfig.dailyPeriodsCount} Daily Periods)
                  </span>
                </div>
                
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 overflow-x-auto pb-1">
                  {CLASS_GRADES.map((grade) => {
                    const isSelected = selectedGrade === grade;
                    return (
                      <button
                        key={grade}
                        onClick={() => setSelectedGrade(grade)}
                        className={`flex flex-col items-center justify-center rounded-xl py-2 px-1 text-xs font-bold transition border min-w-[50px] ${
                          isSelected
                            ? "border-[#0f766e] bg-[#0f766e] text-white shadow-md shadow-teal-900/10"
                            : "border-[#e2e8f0] bg-slate-50 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span className="text-[10px] opacity-75">Class</span>
                        <span className="text-sm">{grade}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section & Day Selectors */}
              <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Step 2: Section
                  </span>
                  <div className="flex gap-2">
                    {SECTIONS.map((sec) => (
                      <button
                        key={sec}
                        onClick={() => setSelectedSection(sec)}
                        className={`flex-1 rounded-xl py-2 text-xs font-bold transition border ${
                          selectedSection === sec
                            ? "border-[#0f766e] bg-teal-50 text-[#0f766e]"
                            : "border-[#e2e8f0] bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        Section {sec}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Step 3: Day of Week
                  </span>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {WEEK_DAYS.map((day) => (
                      <button
                        key={day}
                        onClick={() => setSelectedDay(day)}
                        className={`rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition border ${
                          selectedDay === day
                            ? "border-[#0f766e] bg-teal-50 text-[#0f766e]"
                            : "border-[#e2e8f0] bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Daily Periods Slots Container for Active Class */}
            <div className="rounded-2xl border border-[#e2e8f0] bg-white shadow-sm overflow-hidden min-w-0">
              <div className="flex flex-wrap items-center justify-between bg-slate-50/80 px-6 py-4 border-b border-[#e2e8f0] gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#0f172a]">
                    Class {selectedGrade}-{selectedSection} · {selectedDay} Schedule
                  </h3>
                  <p className="text-xs text-slate-500">
                    Operating Hours: <b className="text-slate-800">{currentTierConfig.schoolHours}</b> (Recess: {currentTierConfig.recessWindow})
                  </p>
                </div>
                <span className="rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-[#0f766e]">
                  {currentTierConfig.dailyPeriodsCount} Teaching Periods Designated
                </span>
              </div>

              {/* Slots List */}
              <div className="p-4 sm:p-6 divide-y divide-slate-100 space-y-3.5">
                {currentTierConfig.slots.map((slot) => {
                  const entry = timetable.find(
                    (e) =>
                      e.classGrade === selectedGrade &&
                      e.section === selectedSection &&
                      e.day === selectedDay &&
                      e.periodNumber === slot.periodNumber
                  );

                  const assignedTeacher = entry
                    ? teachers.find((t) => t.id === entry.teacherId)
                    : null;

                  const effectiveTimeRange = entry?.timeRange || slot.timeRange;

                  return (
                    <div
                      key={slot.periodNumber}
                      className="pt-3.5 first:pt-0 flex flex-col md:flex-row md:items-center justify-between gap-3 min-w-0"
                    >
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-bold text-slate-700 text-sm border border-slate-200">
                          P{slot.periodNumber}
                        </div>
                        <div>
                          <span className="block text-xs font-bold text-slate-900">
                            {slot.label}
                          </span>
                          <span className="block text-[11px] font-mono font-semibold text-[#0f766e] bg-teal-50 px-2 py-0.5 rounded border border-teal-200/60 mt-0.5">
                            {effectiveTimeRange}
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0">
                        {entry ? (
                          <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 flex flex-wrap items-center justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-sm text-slate-900 truncate">
                                  {entry.subject}
                                </span>
                                <span className="rounded bg-teal-100/80 px-2 py-0.5 text-[10px] font-mono font-bold text-[#0f766e]">
                                  {entry.room}
                                </span>
                                <span className="rounded bg-white px-2 py-0.5 text-[10px] font-mono font-semibold text-teal-800 border border-teal-200">
                                  {effectiveTimeRange}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5 truncate">
                                <UserCheck size={13} className="text-[#0f766e] shrink-0" />
                                <span className="truncate">
                                  <b>{entry.teacherName || assignedTeacher?.name}</b> ({assignedTeacher?.primarySubject})
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() =>
                                  setActiveSlot({
                                    periodNumber: slot.periodNumber,
                                    timeRange: effectiveTimeRange,
                                    subject: entry.subject,
                                    teacherId: entry.teacherId,
                                    room: entry.room,
                                  })
                                }
                                className="text-xs font-semibold text-[#0f766e] hover:underline"
                              >
                                Modify
                              </button>
                              <span className="text-slate-300">·</span>
                              <button
                                onClick={() => handleRemoveSlot(slot.periodNumber)}
                                className="text-xs font-semibold text-rose-600 hover:underline"
                              >
                                Vacate
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-3 text-left flex items-center justify-between">
                            <span className="text-xs text-slate-400 italic">
                              Unassigned Period Slot
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              Timing: {slot.timeRange}
                            </span>
                          </div>
                        )}
                      </div>

                      {!entry && (
                        <button
                          onClick={() =>
                            setActiveSlot({
                              periodNumber: slot.periodNumber,
                              timeRange: slot.timeRange,
                              subject: "",
                              teacherId: "",
                              room: `R-${selectedGrade}0${selectedSection === "A" ? "1" : "2"}`,
                            })
                          }
                          className="shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0f766e] transition"
                        >
                          + Assign Faculty
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: LIVE FACULTY LOAD MONITOR */}
          <div className="space-y-6 min-w-0 w-full">
            <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-3 mb-4">
                <div className="flex items-center gap-2 text-[#0f766e]">
                  <Users size={18} />
                  <h3 className="text-sm font-bold text-[#0f172a]">
                    Faculty Capacity Tracker
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400 font-mono">
                  {teachers.length} Active
                </span>
              </div>

              {loading ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <Loader2 size={24} className="animate-spin text-[#0f766e]" />
                  <span className="text-xs">Loading faculty records...</span>
                </div>
              ) : teachers.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No teacher records found in the database.
                </div>
              ) : (
                <div className="space-y-3.5 max-h-[640px] overflow-y-auto pr-1">
                  {teachers.map((teacher) => {
                    const assignedCount = teacherLoadMap[teacher.id] || 0;
                    const ratio = Math.min(100, Math.round((assignedCount / teacher.maxWeeklyPeriods) * 100));
                    const isFull = assignedCount >= teacher.maxWeeklyPeriods;

                    return (
                      <div
                        key={teacher.id}
                        className="rounded-xl border border-[#e2e8f0] bg-slate-50/60 p-3 text-xs min-w-0"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <b className="text-slate-800 text-[13px] truncate">{teacher.name}</b>
                              {teacher.empCode && (
                                <span className="font-mono text-[9px] bg-slate-200/70 text-slate-600 px-1.5 py-0.2 rounded shrink-0">
                                  {teacher.empCode}
                                </span>
                              )}
                            </div>
                            <span className="block text-[11px] text-slate-500 mt-0.5 truncate">
                              {teacher.primarySubject}
                            </span>
                          </div>
                          <span
                            className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              isFull
                                ? "bg-rose-100 text-rose-700"
                                : "bg-teal-50 text-[#0f766e]"
                            }`}
                          >
                            {assignedCount}/{teacher.maxWeeklyPeriods} Per
                          </span>
                        </div>

                        <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              isFull ? "bg-rose-500" : "bg-[#0f766e]"
                            }`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* MODAL 1: EDIT BELL SCHEDULE & PERIODS CONFIGURATION */}
        {editingTierKey && tempTierConfig && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-[#e2e8f0]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Edit {tempTierConfig.tierName} Configuration
                  </h3>
                  <p className="text-xs text-slate-500">
                    Customize class timings, recess breaks, and period durations for {tempTierConfig.gradeRange}.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setEditingTierKey(null);
                    setTempTierConfig(null);
                  }}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveTierConfig} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      School Operating Hours
                    </label>
                    <input
                      type="text"
                      value={tempTierConfig.schoolHours}
                      onChange={(e) =>
                        setTempTierConfig({ ...tempTierConfig, schoolHours: e.target.value })
                      }
                      required
                      placeholder="e.g. 08:00 AM – 01:20 PM"
                      className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-[#0f766e]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Recess Break Timing
                    </label>
                    <input
                      type="text"
                      value={tempTierConfig.recessWindow}
                      onChange={(e) =>
                        setTempTierConfig({ ...tempTierConfig, recessWindow: e.target.value })
                      }
                      required
                      placeholder="e.g. 10:35 AM – 11:05 AM"
                      className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-[#0f766e]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Schedule Description
                    </label>
                    <input
                      type="text"
                      value={tempTierConfig.description}
                      onChange={(e) =>
                        setTempTierConfig({ ...tempTierConfig, description: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-[#0f766e]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-800">
                      Period Slots ({tempTierConfig.slots.length} Daily Periods · {tempTierConfig.weeklyPeriodsCount} Weekly)
                    </span>
                    <button
                      type="button"
                      onClick={handleAddPeriodToTier}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-50 border border-teal-200 px-2.5 py-1 text-xs font-bold text-[#0f766e] hover:bg-teal-100 transition"
                    >
                      <Plus size={13} />
                      Add Period
                    </button>
                  </div>

                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {tempTierConfig.slots.map((slot, index) => (
                      <div
                        key={index}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 text-xs"
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-bold text-slate-700 text-[11px]">
                          P{slot.periodNumber}
                        </span>

                        <input
                          type="text"
                          value={slot.label}
                          onChange={(e) => handleSlotFieldChange(index, "label", e.target.value)}
                          placeholder="Label"
                          className="w-28 rounded-lg border border-[#e2e8f0] px-2 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-[#0f766e]"
                        />

                        <input
                          type="text"
                          value={slot.timeRange}
                          onChange={(e) => handleSlotFieldChange(index, "timeRange", e.target.value)}
                          placeholder="08:20 AM - 09:05 AM"
                          className="flex-1 font-mono rounded-lg border border-[#e2e8f0] px-2 py-1 text-xs text-slate-800 outline-none focus:border-[#0f766e]"
                        />

                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={slot.durationMinutes}
                            onChange={(e) => handleSlotFieldChange(index, "durationMinutes", Number(e.target.value))}
                            className="w-16 rounded-lg border border-[#e2e8f0] px-2 py-1 text-xs text-center font-mono outline-none focus:border-[#0f766e]"
                          />
                          <span className="text-[11px] text-slate-400">m</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemovePeriodFromTier(index)}
                          disabled={tempTierConfig.slots.length <= 1}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                          title="Remove period"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTierKey(null);
                      setTempTierConfig(null);
                    }}
                    className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#115e59] transition"
                  >
                    <Save size={14} />
                    Save Schedule to DB
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 2: CONFLICT-CHECKED PERIOD ALLOCATION (EDIT TIME) */}
        {activeSlot && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-[#e2e8f0]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    Schedule Period {activeSlot.periodNumber}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Class {selectedGrade}-{selectedSection} · {selectedDay}
                  </p>
                </div>
                <button
                  onClick={() => setActiveSlot(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveSlot} className="space-y-4">
                {/* EDITABLE TIME RANGE FIELD */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Period Timing / Time Range 
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={activeSlot.timeRange}
                      onChange={(e) => setActiveSlot({ ...activeSlot, timeRange: e.target.value })}
                      required
                      placeholder="e.g. 08:20 AM - 09:05 AM"
                      className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-mono font-bold text-slate-800 outline-none focus:border-[#0f766e]"
                    />
                    <Clock size={14} className="absolute right-3 top-2.5 text-slate-400" />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    You can change or fine-tune the exact bell timings for this slot.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Subject
                  </label>
                  <select
                    value={activeSlot.subject}
                    onChange={(e) => setActiveSlot({ ...activeSlot, subject: e.target.value })}
                    required
                    className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#0f766e]"
                  >
                    <option value="">-- Choose Subject --</option>
                    {SUBJECT_LIST.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Assign Faculty Member
                    </label>
                    <span className="text-[10px] text-[#0f766e] font-semibold">
                      Auto-Excludes Busy Faculty
                    </span>
                  </div>
                  <select
                    value={activeSlot.teacherId}
                    onChange={(e) => setActiveSlot({ ...activeSlot, teacherId: e.target.value })}
                    required
                    className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#0f766e]"
                  >
                    <option value="">-- Select Available Teacher --</option>
                    {availableTeachersForActiveSlot.map((t) => (
                      <option
                        key={t.id}
                        value={t.id}
                        disabled={t.isBusy}
                        className={t.isBusy ? "text-slate-300 bg-slate-50" : "text-slate-800"}
                      >
                        {t.name} ({t.primarySubject}){" "}
                        {t.isBusy
                          ? `❌ BUSY in ${t.conflictAssignment}`
                          : `[${t.currentLoad}/${t.maxWeeklyPeriods} Periods]`}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Instructors engaged in other class sections during this period slot are locked.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Classroom / Lab Location
                  </label>
                  <input
                    type="text"
                    value={activeSlot.room}
                    onChange={(e) => setActiveSlot({ ...activeSlot, room: e.target.value })}
                    placeholder="e.g. Room 102 or Biology Lab"
                    className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#0f766e]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActiveSlot(null)}
                    className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSlot}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#115e59] transition disabled:opacity-50"
                  >
                    {savingSlot && <Loader2 size={13} className="animate-spin" />}
                    Confirm & Save 
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* SECTION 3: COMPLETE MASTER PRINTABLE TABLE                */}
        {/* ========================================================= */}
        <div id="print-timetable-sheet" className="mt-8 rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-sm min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e2e8f0] pb-4 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Weekly Academic Routine: Class {selectedGrade}-{selectedSection}
              </h2>
              <p className="text-xs text-slate-500">
                The Educators Cambridge Campus · {currentTierConfig.tierName} ({currentTierConfig.schoolHours})
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1 rounded-lg">
                Weekly Capacity: {currentTierConfig.weeklyPeriodsCount} Periods
              </span>
            </div>
          </div>

          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                  <th className="p-3 border-r border-[#e2e8f0] w-24">Day</th>
                  {currentTierConfig.slots.map((ps) => (
                    <th key={ps.periodNumber} className="p-3 border-r border-[#e2e8f0] last:border-0 min-w-[130px]">
                      <div>{ps.label}</div>
                      <div className="text-[10px] font-mono text-slate-400 font-normal">
                        {ps.timeRange}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {WEEK_DAYS.map((day) => (
                  <tr key={day} className="hover:bg-slate-50/50">
                    <td className="p-3 font-bold text-slate-800 border-r border-[#e2e8f0] bg-slate-50/30">
                      {day}
                    </td>
                    {currentTierConfig.slots.map((ps) => {
                      const item = timetable.find(
                        (e) =>
                          e.classGrade === selectedGrade &&
                          e.section === selectedSection &&
                          e.day === day &&
                          e.periodNumber === ps.periodNumber
                      );
                      const teacher = item
                        ? teachers.find((t) => t.id === item.teacherId)
                        : null;

                      return (
                        <td key={ps.periodNumber} className="p-3 border-r border-[#e2e8f0] last:border-0 align-top">
                          {item ? (
                            <div>
                              <b className="text-slate-900 block leading-tight truncate">{item.subject}</b>
                              <span className="text-[11px] text-slate-600 block mt-0.5 truncate">
                                {item.teacherName || teacher?.name}
                              </span>
                              <span className="font-mono text-[10px] text-[#0f766e]">
                                {item.room}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-300 font-mono text-[11px]">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </>
  );
}