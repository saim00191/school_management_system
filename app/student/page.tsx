"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowUpRight,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  CreditCard,
  Download,
  FileCheck,
  FileText,
  GraduationCap,
  IdCard,
  MessageCircle,
  Printer,
  RotateCw,
  School,
  ShieldCheck,
  TrendingUp,
  UploadCloud,
  UserCheck,
  X,
  Loader2,
} from "lucide-react";
import {
  Card,
  PageHeader,
  Pill,
  Stat,
} from "@/components/student-portal/shell";
import { schedule, notices } from "@/components/student-portal/data";

// Initialize Supabase Client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface DayRecord {
  day: number;
  dateStr: string;
  status: "present" | "late" | "absent" | "leave" | "weekend" | "upcoming";
  displayStatus: string;
}

export default function DashboardPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(true);

  // Default fallback student state
  const [currentStudent, setCurrentStudent] = useState({
    id: "STD-1791801208655",
    name: "Saim Raza",
    classSection: "Class 4 - Section A",
    rollNo: "G-2001",
    academicYear: "2026 - 2027",
    dob: "12 Apr 2016",
    bloodGroup: "B+",
    emergencyPhone: "03390129111",
    guardianName: "Amjad Akhter",
    schoolName: "The Educators Campus 1",
    campusCity: "Karachi Campus",
    qrToken: "STD-1791801208655",
    avatar:
      "https://ulgspxkcxrgsvwaelfae.supabase.co/storage/v1/object/public/fee-receipts/avatars/STD-9051-1791801206301.jpg",
    teacher: {
      name: "Ms. Ayesha Khan",
      subject: "Class In-Charge",
    },
  });

  const [monthlyDays, setMonthlyDays] = useState<DayRecord[]>([]);
  const [attendanceStats, setAttendanceStats] = useState({
    present: 0,
    absent: 0,
    leave: 0,
    weekend: 0,
    upcoming: 0,
    totalWorkingDaysPassed: 0,
    percentage: 0,
  });

  // 1. Helper to retrieve roll_no from LocalStorage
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

  const handlePrint = () => {
    window.print();
  };

  // 2. Fetch Student and Compute Attendance
  useEffect(() => {
    async function initDashboardData() {
      try {
        setLoading(true);

        const targetRollNo = getLoggedInRollNo() || "G-2001";

        // A. Fetch Student Info
        const { data: dbStudent, error: studentErr } = await supabase
          .from("students")
          .select("*")
          .or(`roll_no.eq.${targetRollNo},id.eq.${targetRollNo}`)
          .maybeSingle();

        let activeStudentId = currentStudent.id;

        if (dbStudent && !studentErr) {
          activeStudentId = dbStudent.id;
          setCurrentStudent((prev) => ({
            ...prev,
            id: dbStudent.id,
            name: dbStudent.name || dbStudent.full_name || prev.name,
            rollNo: dbStudent.roll_no || prev.rollNo,
            classSection: dbStudent.grade
              ? `${dbStudent.grade} - ${dbStudent.section || "A"}`
              : prev.classSection,
            academicYear: dbStudent.academic_year || dbStudent.session || prev.academicYear,
            dob: dbStudent.dob || prev.dob,
            bloodGroup: dbStudent.blood_group || prev.bloodGroup,
            guardianName: dbStudent.father_name || prev.guardianName,
            emergencyPhone: dbStudent.emergency_contact || dbStudent.primary_mobile || prev.emergencyPhone,
            avatar: dbStudent.avatar || prev.avatar,
            qrToken: dbStudent.qr_token || dbStudent.id || prev.qrToken,
          }));
        }

        // B. Calculate Active Month Days
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth(); // 0-indexed
        const todayDate = now.getDate();
        const totalDaysInMonth = new Date(year, month + 1, 0).getDate();

        // Month start & end (e.g. 2026-10-01 to 2026-10-31)
        const pad = (n: number) => String(n).padStart(2, "0");
        const startDateStr = `${year}-${pad(month + 1)}-01`;
        const endDateStr = `${year}-${pad(month + 1)}-${pad(totalDaysInMonth)}`;

        // C. Fetch Attendance from Supabase
        const { data: attendanceLogs } = await supabase
          .from("student_attendance")
          .select("attendance_date, status")
          .eq("student_id", activeStudentId)
          .gte("attendance_date", startDateStr)
          .lte("attendance_date", endDateStr);

        // Map date -> normalized status
        const logsMap = new Map<string, string>();
        if (attendanceLogs) {
          attendanceLogs.forEach((row) => {
            if (row.attendance_date && row.status) {
              logsMap.set(row.attendance_date, row.status.toLowerCase().trim());
            }
          });
        }

        // D. Build day-by-day calendar data
        const calendar: DayRecord[] = [];
        let pCount = 0;
        let aCount = 0;
        let lCount = 0;
        let wCount = 0;
        let uCount = 0;

        for (let d = 1; d <= totalDaysInMonth; d++) {
          const dateObj = new Date(year, month, d);
          const dayOfWeek = dateObj.getDay(); // 0 = Sunday, 6 = Saturday
          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
          const formattedDateStr = `${year}-${pad(month + 1)}-${pad(d)}`;

          let status: DayRecord["status"] = "absent";
          let displayStatus = "Absent";

          if (isWeekend) {
            status = "weekend";
            displayStatus = "Weekend / Holiday";
            wCount++;
          } else if (d > todayDate) {
            // Future days
            status = "upcoming";
            displayStatus = "Upcoming (TBA)";
            uCount++;
          } else {
            // Past or today: check Supabase record
            const recorded = logsMap.get(formattedDateStr);
            if (recorded === "present" || recorded === "p") {
              status = "present";
              displayStatus = "Present";
              pCount++;
            } else if (recorded === "late") {
              status = "late";
              displayStatus = "Late";
              pCount++; // Counted as present
            } else if (recorded === "leave") {
              status = "leave";
              displayStatus = "On Leave";
              lCount++;
            } else {
              // Missed past day -> absent
              status = "absent";
              displayStatus = "Absent";
              aCount++;
            }
          }

          calendar.push({
            day: d,
            dateStr: formattedDateStr,
            status,
            displayStatus,
          });
        }

        const totalWorkingDaysPassed = pCount + aCount + lCount;
        const percentage =
          totalWorkingDaysPassed > 0
            ? Math.round((pCount / totalWorkingDaysPassed) * 100)
            : 100;

        setMonthlyDays(calendar);
        setAttendanceStats({
          present: pCount,
          absent: aCount,
          leave: lCount,
          weekend: wCount,
          upcoming: uCount,
          totalWorkingDaysPassed,
          percentage,
        });
      } catch (err) {
        console.error("Dashboard init error:", err);
      } finally {
        setLoading(false);
      }
    }

    initDashboardData();
  }, []);

  const currentMonthName = new Date().toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  const homeworkAssignments = [
    {
      id: 1,
      subject: "Mathematics",
      title: "Chapter 4: Linear Equations (Ex 4.2 Q1-Q5)",
      dueDate: "Tomorrow, 08:00 AM",
      status: "Pending",
      action: "Upload Solution",
    },
    {
      id: 2,
      subject: "General Science",
      title: "Draw and label Plant Cell diagram worksheet",
      dueDate: "Oct 15, 2026",
      status: "Pending",
      action: "Download Sheet",
    },
    {
      id: 3,
      subject: "English Language",
      title: "Essay: My Favorite Personality (250 words)",
      dueDate: "Oct 12, 2026",
      status: "Submitted",
      action: "View Remarks",
    },
  ];

  return (
    <>
{/* Print-Only CSS */}
      <style jsx global>{`
        @media print {
          @page {
            margin: 0; /* Default browser margins khatam karne ke liye */
          }
          body * {
            visibility: hidden !important;
          }
          #printable-card-area,
          #printable-card-area * {
            visibility: visible !important;
          }
          
          /* Card Area ko full screen kar ke flexbox se center karna */
          #printable-card-area {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important; /* Vertically center */
            transform: none !important;
            margin: 0 !important;
            padding: 20px !important;
            box-sizing: border-box !important;
          }

          /* Inner wrapper ko restrict karna */
          #printable-card-area > div {
            width: 100% !important;
            max-width: 400px !important;
            margin: 0 auto !important;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* 1. Header with Generate ID Card Button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          eyebrow="Student Portal Dashboard"
          title={`Good Morning, ${currentStudent.name.split(" ")[0]}`}
          description="Here is your live academic attendance overview and routine."
        />
        <button
          onClick={() => {
            setIsFlipped(false);
            setIsModalOpen(true);
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0f766e] to-[#115e59] px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:from-[#115e59] hover:to-[#042f2e] active:scale-[0.98]"
        >
          <IdCard size={18} />
          Generate ID Card
        </button>
      </div>

      {/* Profile Overview Card */}
      <Card className="mb-6 mt-4 overflow-hidden border-0 bg-gradient-to-r from-[#0f766e] to-[#115e59] text-white shadow-lg">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl ring-2 ring-white/40 shadow-md bg-teal-900">
              <img
                src={currentStudent.avatar}
                alt={currentStudent.name}
                className="h-full w-full object-cover"
                loading="eager"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold">{currentStudent.name}</h2>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold backdrop-blur-sm">
                  {currentStudent.classSection}
                </span>
              </div>
              <p className="mt-1 text-sm text-teal-100">
                Roll No / GR: <b>{currentStudent.rollNo}</b> · Academic Year:{" "}
                <b>{currentStudent.academicYear}</b>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-black/15 p-3.5 backdrop-blur-sm md:justify-end md:gap-4">
            <div className="text-left md:text-right">
              <span className="block text-xs uppercase tracking-wider text-teal-200">
                Class Teacher
              </span>
              <p className="text-sm font-semibold">{currentStudent.teacher.name}</p>
            </div>
            <Link
              href="/dashboard/messages"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#0f766e] shadow-sm transition hover:bg-teal-50"
            >
              <MessageCircle size={14} />
              Message
            </Link>
          </div>
        </div>
      </Card>

      {/* 2. Top KPI Summary Cards (Live Attendance Percentage) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Attendance"
          value={loading ? "..." : `${attendanceStats.percentage}%`}
          detail={
            loading
              ? "Fetching attendance..."
              : `${attendanceStats.present}/${attendanceStats.totalWorkingDaysPassed} Working Days`
          }
          icon={ClipboardCheck}
          tone="teal"
        />
        <Stat
          label="Fee Status"
          value="PKR 8,500"
          detail="Due: 15 Oct · Monthly Challan"
          icon={CreditCard}
          tone="rose"
        />
        <Stat
          label="Pending Tasks"
          value="3 Tasks"
          detail="2 Due Today & Tomorrow"
          icon={FileText}
          tone="amber"
        />
        <Stat
          label="Overall Grade"
          value="A (84%)"
          detail="↑ 2.4% from Mid-term exams"
          icon={Award}
          tone="emerald"
        />
      </div>

      {/* 3. FULL WIDTH Monthly Attendance Visual Heatmap Card (LIVE SUPABASE) */}
      <Card className="mt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              Monthly Attendance Record ({currentMonthName})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Live automated attendance synchronized with school kiosk system
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-emerald-500" /> Present (
              {attendanceStats.present})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-rose-500" /> Absent (
              {attendanceStats.absent})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-amber-500" /> Leave (
              {attendanceStats.leave})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-slate-300" /> Weekend / Off (
              {attendanceStats.weekend})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full border border-dashed border-slate-400 bg-slate-50" /> Upcoming (
              {attendanceStats.upcoming})
            </span>
          </div>
        </div>

        {/* Day-by-day Grid Strip */}
        {loading ? (
          <div className="my-10 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="animate-spin text-[#0f766e]" size={18} />
            Loading attendance records from database...
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-7 gap-2 sm:grid-cols-11 md:grid-cols-16 lg:grid-cols-31">
            {monthlyDays.map((item) => (
              <div
                key={item.day}
                title={`Day ${item.day}: ${item.displayStatus}`}
                className={`flex flex-col items-center justify-center rounded-lg p-2 text-center transition cursor-default ${
                  item.status === "present"
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-800 font-medium"
                    : item.status === "late"
                    ? "border border-teal-200 bg-teal-50 text-teal-800 font-medium"
                    : item.status === "absent"
                    ? "border border-rose-200 bg-rose-50 text-rose-800 font-medium"
                    : item.status === "leave"
                    ? "border border-amber-200 bg-amber-50 text-amber-800 font-medium"
                    : item.status === "weekend"
                    ? "border border-slate-200 bg-slate-100 text-slate-400"
                    : "border border-dashed border-slate-200 bg-slate-50/50 text-slate-400"
                }`}
              >
                <span className="text-[10px] font-semibold">{item.day}</span>
                <span
                  className={`mt-1 size-1.5 rounded-full ${
                    item.status === "present"
                      ? "bg-emerald-600"
                      : item.status === "late"
                      ? "bg-teal-600"
                      : item.status === "absent"
                      ? "bg-rose-600"
                      : item.status === "leave"
                      ? "bg-amber-600"
                      : item.status === "weekend"
                      ? "bg-slate-300"
                      : "bg-slate-200"
                  }`}
                />
              </div>
            ))}
          </div>
        )}

        {/* Summary Footer */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-5">
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-emerald-500" />
              <span className="text-xs text-slate-600">Present</span>
            </div>
            <b className="text-sm text-emerald-700">{attendanceStats.present}</b>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-rose-500" />
              <span className="text-xs text-slate-600">Absent</span>
            </div>
            <b className="text-sm text-rose-700">{attendanceStats.absent}</b>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-amber-500" />
              <span className="text-xs text-slate-600">Leaves</span>
            </div>
            <b className="text-sm text-amber-700">{attendanceStats.leave}</b>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-slate-300" />
              <span className="text-xs text-slate-600">Weekends</span>
            </div>
            <b className="text-sm text-slate-600">{attendanceStats.weekend}</b>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full border border-dashed border-slate-400 bg-slate-200" />
              <span className="text-xs text-slate-600">Upcoming (TBA)</span>
            </div>
            <b className="text-sm text-slate-500">{attendanceStats.upcoming}</b>
          </div>
        </div>
      </Card>

      {/* 4. Today's Classes & Notices */}
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.45fr_1fr]">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Today&apos;s Class Routine</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Periods for Class {currentStudent.classSection}
              </p>
            </div>
            <Link
              href="/dashboard/timetable"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f766e] hover:underline"
            >
              Full Timetable <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {schedule.map((s, idx) => (
              <div
                key={s.code || idx}
                className="flex items-center gap-3.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition hover:bg-slate-50"
              >
                <div className="w-20 shrink-0 text-xs font-medium text-slate-500">
                  {s.time}
                </div>
                <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-[#0f766e] shadow-sm">
                  <Clock3 size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <b className="truncate text-sm text-slate-800">{s.subject}</b>
                    <span className="hidden text-xs text-slate-400 sm:inline">
                      ({s.code})
                    </span>
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {s.teacher} · Room {s.room}
                  </p>
                </div>
                <Pill
                  tone={
                    s.status === "Completed"
                      ? "slate"
                      : s.status === "In Progress"
                      ? "teal"
                      : "amber"
                  }
                >
                  {s.status}
                </Pill>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">School Notices & Alerts</h2>
              <p className="mt-0.5 text-xs text-slate-500">Recent circulars</p>
            </div>
            <Link
              href="/dashboard/notices"
              className="text-xs font-semibold text-[#0f766e] hover:underline"
            >
              View All
            </Link>
          </div>

          <div className="mt-4 space-y-3.5">
            {notices.map((n) => (
              <div
                className="rounded-xl border border-slate-100 p-3 transition hover:border-slate-200"
                key={n.title}
              >
                <div className="flex items-center justify-between gap-2">
                  <Pill tone={n.priority === "Urgent" ? "rose" : "amber"}>
                    {n.priority}
                  </Pill>
                  <span className="text-[11px] text-slate-400">{n.date}</span>
                </div>
                <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-800">
                  {n.title}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 5. Recent Homework & Assignments */}
      <Card className="mt-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Recent Homework & Submissions</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Assigned work for Nursery - 10 curriculum
            </p>
          </div>
          <Link
            href="/dashboard/homework"
            className="text-xs font-semibold text-[#0f766e] hover:underline"
          >
            View All Tasks
          </Link>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {homeworkAssignments.map((hw) => (
            <div
              key={hw.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0f766e]">
                    {hw.subject}
                  </span>
                  <Pill tone={hw.status === "Submitted" ? "teal" : "amber"}>
                    {hw.status}
                  </Pill>
                </div>
                <h4 className="mt-2 text-sm font-semibold leading-snug text-slate-800">
                  {hw.title}
                </h4>
                <p className="mt-1 text-xs text-slate-500">Due: {hw.dueDate}</p>
              </div>

              <button className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                {hw.status === "Submitted" ? (
                  <CheckCircle2 size={13} className="text-teal-600" />
                ) : (
                  <UploadCloud size={13} className="text-[#0f766e]" />
                )}
                {hw.action}
              </button>
            </div>
          ))}
        </div>
      </Card>

      {/* 6. Quick Action Links */}
      <div className="mt-6">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
          Quick Action Shortcuts
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Link
            href="/dashboard/fees"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-teal-500 hover:text-[#0f766e]"
          >
            <Download size={16} className="text-[#0f766e]" />
            Fee Challan PDF
          </Link>
          <Link
            href="/dashboard/leave"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-teal-500 hover:text-[#0f766e]"
          >
            <UserCheck size={16} className="text-[#0f766e]" />
            Apply For Leave
          </Link>
          <Link
            href="/dashboard/exams"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-teal-500 hover:text-[#0f766e]"
          >
            <CalendarDays size={16} className="text-[#0f766e]" />
            Exam Datesheet
          </Link>
          <Link
            href="/dashboard/report-card"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-teal-500 hover:text-[#0f766e]"
          >
            <GraduationCap size={16} className="text-[#0f766e]" />
            Term Report Card
          </Link>
          <Link
            href="/dashboard/notices"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-teal-500 hover:text-[#0f766e]"
          >
            <Bell size={16} className="text-[#0f766e]" />
            School Notices
          </Link>
        </div>
      </div>

      {/* ===================== POPUP MODAL (SMART ID CARD) ===================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            {/* Modal Top Bar */}
            <div className="no-print mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-[#0f766e]" />
                <h3 className="text-sm font-bold text-slate-800">
                  Student Smart Identity Card
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            {/* Printable ID Card Container */}
          <div id="printable-card-area" className="relative mx-auto w-full [perspective:1000px]">
              <div
                className={`relative w-full transition-transform duration-700 [transform-style:preserve-3d] print:transform-none print:flex print:flex-col print:gap-8 ${
                  isFlipped ? "[transform:rotateY(180deg)]" : ""
                }`}
              >
                {/* ---------- FRONT SIDE ---------- */}
             <div className="w-full rounded-2xl border border-teal-800/20 bg-gradient-to-br from-[#0f766e] via-[#115e59] to-[#042f2e] p-6 text-white shadow-xl [backface-visibility:hidden] print:shadow-none print:break-inside-avoid">
                  {/* Card Header */}
                  <div className="flex items-center justify-between border-b border-teal-500/30 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-lg bg-white/10 text-white shadow-inner">
                        <School size={20} />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold tracking-tight text-white">
                          {currentStudent.schoolName}
                        </h4>
                        <p className="text-[10px] uppercase tracking-wider text-teal-200">
                          {currentStudent.campusCity} · Student Identity Card
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-teal-100">
                      {currentStudent.academicYear}
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
                    <div className="flex flex-col items-center sm:items-start">
                      <div className="relative size-24 shrink-0 overflow-hidden rounded-xl border-2 border-white/60 shadow-md bg-teal-900">
                        <img
                          src={currentStudent.avatar}
                          alt={currentStudent.name}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <span className="mt-2 rounded bg-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                        STATUS: ACTIVE
                      </span>
                    </div>

                    {/* Details Grid */}
                    <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                      <div>
                        <span className="text-[10px] uppercase text-teal-300">Student Name</span>
                        <p className="text-sm font-bold text-white">{currentStudent.name}</p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-teal-300">Roll No / GR</span>
                        <p className="text-sm font-bold text-white">{currentStudent.rollNo}</p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-teal-300">Class & Section</span>
                        <p className="font-semibold text-teal-100">{currentStudent.classSection}</p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-teal-300">Blood Group</span>
                        <p className="font-semibold text-teal-100">{currentStudent.bloodGroup}</p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-teal-300">Guardian Name</span>
                        <p className="font-semibold text-teal-100">{currentStudent.guardianName}</p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-teal-300">Emergency Contact</span>
                        <p className="font-semibold text-teal-100">{currentStudent.emergencyPhone}</p>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="mt-4 flex items-center justify-between border-t border-teal-500/30 pt-3 text-[10px] text-teal-200">
                    <span>Class Teacher: <b>{currentStudent.teacher.name}</b></span>
                    <span className="font-serif italic text-white/80">Authorized Signatory</span>
                  </div>
                </div>

                {/* ---------- BACK SIDE ---------- */}
              <div className="absolute inset-0 w-full rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-xl [backface-visibility:hidden] [transform:rotateY(180deg)] print:relative print:transform-none print:shadow-none print:break-inside-avoid">
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-700">
                        SCAN FOR AUTOMATED ATTENDANCE
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        ID: {currentStudent.rollNo}
                      </span>
                    </div>

                    <div className="my-auto flex flex-col items-center justify-center gap-4 sm:flex-row sm:items-center">
                      <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 shadow-inner">
                        <QRCodeSVG
                          value={currentStudent.qrToken}
                          size={110}
                          level="H"
                          includeMargin={false}
                        />
                        <span className="mt-1.5 font-mono text-[9px] text-slate-500">
                          TOKEN: {currentStudent.qrToken}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-left text-xs text-slate-600 sm:max-w-xs">
                        <p className="font-bold text-slate-800">Card Instructions:</p>
                        <ul className="list-inside list-disc space-y-1 text-[11px] text-slate-500">
                          <li>Hold this QR facing the kiosk camera at the gate.</li>
                          <li>Card must be worn in the school premises at all times.</li>
                          <li>If found, please return to school office.</li>
                        </ul>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                      <span>Helpline: {currentStudent.emergencyPhone}</span>
                      <span>Property of {currentStudent.schoolName}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="no-print mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <button
                onClick={() => setIsFlipped(!isFlipped)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <RotateCw size={14} className="text-[#0f766e]" />
                {isFlipped ? "Flip To Front" : "Flip To Back (QR Code)"}
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#115e59]"
                >
                  <Printer size={14} />
                  Print ID Card
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}