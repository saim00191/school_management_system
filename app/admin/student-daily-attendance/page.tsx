"use client";

import { useState, useEffect, useCallback } from "react";
import { Badge, Heading } from "@/components/portal/ui";
import { supabase } from "@/lib/supabase";
import { Users } from "lucide-react";

interface Student {
  id: string;
  full_name?: string;
  name?: string;
  roll_no?: string;
  grade?: string;
  section?: string;
}

interface AttendanceRecord {
  id?: string;
  student_id: string;
  student_name: string;
  attendance_date: string;
  day_name: string;
  status: string;
  remarks?: string;
}

export default function AttendancePage() {
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  
  const [students, setStudents] = useState<Student[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, { status: string; remarks: string }>>({});
  const [globalAuditNote, setGlobalAuditNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const classList = [
    "Nursery",
    "KG",
    ...Array.from({ length: 10 }, (_, i) => `Class ${i + 1}`),
  ];

  // Fetch all students and attendance for the selected date
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

      // 1. Fetch Students from database
      const { data: studentsData, error: studentsError } = await supabase
        .from("students")
        .select("*");

      if (studentsError) throw studentsError;

      // 2. Fetch Attendance for selected date
      const { data: attData, error: attError } = await supabase
        .from("student_attendance")
        .select("*")
        .eq("attendance_date", selectedDate);

      if (attError) throw attError;

      setStudents(studentsData || []);

      // Map attendance details by student.id
      const map: Record<string, { status: string; remarks: string }> = {};
      attData?.forEach((record: AttendanceRecord) => {
        map[record.student_id] = {
          status: record.status || "Present",
          remarks: record.remarks || "",
        };
      });
      setAttendanceMap(map);
    } catch (err: unknown) {
      const errObj = err as Error;
      console.error("Error fetching data:", errObj.message);
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle individual student status change inside modal
  const handleStatusChange = (studentId: string, status: string) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        status,
        remarks: prev[studentId]?.remarks || "",
      },
    }));
  };

  // Handle individual student remarks/audit note change inside modal
  const handleRemarksChange = (studentId: string, remarks: string) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        status: prev[studentId]?.status || "Present",
        remarks,
      },
    }));
  };

  // Helper to get day name from date string
  const getDayName = (dateStr: string) => {
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const d = new Date(dateStr);
    return days[d.getDay()] || "Monday";
  };

  // Save attendance, day_name & remarks to database
  const handleSaveAttendance = async () => {
    if (!selectedClass) return;
    try {
      setSaving(true);
      
      // Flexible filter for matching class (e.g. "Class 8" matches "Class 8" or "Grade 8")
      const classNum = selectedClass.replace(/\D/g, "");
      const classStudents = students.filter((s) => {
        const sGrade = (s.grade || "").toLowerCase();
        return sGrade.includes(selectedClass.toLowerCase()) || (classNum && sGrade.includes(classNum));
      });

      const dayName = getDayName(selectedDate);

      const upsertPayload = classStudents.map((student) => {
        const entry = attendanceMap[student.id];
        const studentFullName = student.full_name || student.name || "Unknown Student";
        return {
          student_id: student.id,
          student_name: studentFullName,
          attendance_date: selectedDate,
          day_name: dayName,
          status: entry?.status || "Present",
          remarks: entry?.remarks || globalAuditNote.trim() || "Regular daily update",
        };
      });

      const { error } = await supabase
        .from("student_attendance")
        .upsert(upsertPayload, { onConflict: "student_id,attendance_date" });

      if (error) throw error;

      alert("Attendance records updated successfully!");
      setSelectedClass(null);
      setGlobalAuditNote("");
      fetchData();
    } catch (err: unknown) {
      const errObj = err as Error;
      alert("Error saving attendance: " + errObj.message);
    } finally {
      setSaving(false);
    }
  };

  // School-wide stats calculation
  const totalStudentsCount = students.length;
  const markedPresentCount = Object.values(attendanceMap).filter((s) => s?.status?.toLowerCase().includes("present")).length;
  const markedAbsentCount = Object.values(attendanceMap).filter((s) => s?.status?.toLowerCase().includes("absent")).length;
  const schoolPercentage =
    totalStudentsCount > 0 ? Math.round((markedPresentCount / totalStudentsCount) * 100) : 92;

  // Helper to get stats for a specific class card using flexible matching
  const getClassStudents = (className: string) => {
    const classNum = className.replace(/\D/g, "");
    return students.filter((s) => {
      const sGrade = (s.grade || "").toLowerCase();
      return sGrade.includes(className.toLowerCase()) || (classNum && sGrade.includes(classNum));
    });
  };

  const getClassStats = (className: string) => {
    const classStudents = getClassStudents(className);
    const total = classStudents.length;
    if (total === 0) return { total: 0, present: 0, absent: 0, percentage: 100 };

    let present = 0;
    let absent = 0;
    classStudents.forEach((s) => {
      const entry = attendanceMap[s.id];
      if (entry?.status?.toLowerCase().includes("absent")) absent++;
      else present++;
    });

    const percentage = Math.round((present / total) * 100);
    return { total, present, absent, percentage };
  };

  const activeClassStudents = selectedClass ? getClassStudents(selectedClass) : [];

  return (
    <div className="space-y-6">
      <Heading
        eyebrow="Daily operations"
        title="Attendance sheet"
        subtitle="Monitor school-wide attendance, total student strength, and override records with audit notes."
      />

      {/* Top filter bar */}
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 outline-none focus:border-teal-600"
        />
        <Badge text={`${schoolPercentage}% Present`} />
        <Badge text={`${totalStudentsCount} Total Students`} />
        <Badge text={`${markedAbsentCount} Absent Today`} />
      </div>

      {/* Class Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {classList.map((name) => {
          const stats = getClassStats(name);
          return (
            <button
              onClick={() => setSelectedClass(name)}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-teal-300 cursor-pointer group"
              key={name}
            >
              <div className="flex justify-between items-center">
                <h2 className="font-semibold text-slate-800 group-hover:text-teal-700 transition">{name}</h2>
                <span className="font-bold text-teal-700">{stats.percentage}%</span>
              </div>
              
              <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Users size={13} className="text-slate-400" />
                <span>{stats.total} Students Enrolled</span>
              </div>

              <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-2 rounded-full bg-teal-600 transition-all duration-300"
                  style={{ width: `${stats.percentage}%` }}
                />
              </div>
              <div className="mt-3 flex justify-between text-xs text-slate-500 font-medium">
                <span>{stats.present} present</span>
                <span>{stats.absent} absent</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Responsive Class Students & Attendance Edit Modal */}
      {selectedClass && (
        <div
          role="dialog"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 sm:p-6 backdrop-blur-xs overflow-y-auto"
          onClick={() => setSelectedClass(null)}
        >
          <div
            className="w-full max-w-3xl rounded-3xl bg-white p-5 sm:p-7 shadow-2xl max-h-[90vh] flex flex-col my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">{selectedClass} Attendance Details</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Date: {selectedDate} ({getDayName(selectedDate)}) · Total Enrolled: {activeClassStudents.length} Students
                </p>
              </div>
              <button
                onClick={() => setSelectedClass(null)}
                className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="my-4 flex-1 overflow-y-auto space-y-3 pr-1">
              {loading ? (
                <div className="py-12 text-center text-xs text-slate-400">Loading class students...</div>
              ) : activeClassStudents.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No students registered in {selectedClass} database yet.
                </div>
              ) : (
                activeClassStudents.map((student) => {
                  const currentEntry = attendanceMap[student.id] || { status: "Present", remarks: "" };
                  const displayName = student.full_name || student.name || "Unknown Student";
                  return (
                    <div
                      className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3.5 shadow-2xs"
                      key={student.id}
                    >
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-semibold text-slate-800 block truncate">
                          {displayName}
                        </span>
                        <span className="block text-[11px] font-mono text-slate-400">
                          Roll No: {student.roll_no || "N/A"} {student.section ? `· Sec: ${student.section}` : ""}
                        </span>
                      </div>

                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <input
                          type="text"
                          placeholder="Audit note / remarks..."
                          value={currentEntry.remarks}
                          onChange={(e) => handleRemarksChange(student.id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 outline-none focus:border-teal-600 flex-1 sm:w-44"
                        />
                        <select
                          value={currentEntry.status}
                          onChange={(e) => handleStatusChange(student.id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600"
                        >
                          <option value="Present">Present</option>
                          <option value="Absent">Absent</option>
                          <option value="Late">Late</option>
                          <option value="Leave">Leave</option>
                        </select>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Global Audit Note Input */}
            <div className="mt-2 pt-3 border-t border-slate-100">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Batch Remarks / General Audit Note (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Verified with class register"
                value={globalAuditNote}
                onChange={(e) => setGlobalAuditNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-teal-600"
              />
            </div>

            <button
              onClick={handleSaveAttendance}
              disabled={saving || activeClassStudents.length === 0}
              className="mt-5 w-full rounded-xl bg-teal-700 py-3 text-xs font-bold text-white shadow-md hover:bg-teal-800 transition cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saving Changes..." : "Save All Student Changes"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}