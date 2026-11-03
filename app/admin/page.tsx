"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  Users,
  WalletCards,
  MoreVertical,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  UserPlus,
  FileText,
  Send,
} from "lucide-react";
import { Heading, Metric, Panel } from "@/components/portal/ui";

export default function Home() {
  const [showRevMenu, setShowRevMenu] = useState(false);
  const [selectedRevYear, setSelectedRevYear] = useState("Monthly overview · 2026");
  const [showAttMenu, setShowAttMenu] = useState(false);
  const [selectedAttPeriod, setSelectedAttPeriod] = useState("Oct 2026 - Present");

  const [activeRevMonth, setActiveRevMonth] = useState<number | null>(2); // March default
  const [activeAttDay, setActiveAttDay] = useState<number | null>(3); // Thu default

  // Scaled coordinates for 1000 x 300 coordinate space
  const revenuePoints = [
    { month: "Jan", x: 60, yFees: 200, yExp: 228, feesVal: "295k", expVal: "210k" },
    { month: "Feb", x: 160, yFees: 190, yExp: 226, feesVal: "310k", expVal: "215k" },
    { month: "Mar", x: 260, yFees: 182, yExp: 222, feesVal: "328k", expVal: "224k" },
    { month: "Apr", x: 360, yFees: 156, yExp: 218, feesVal: "380k", expVal: "230k" },
    { month: "May", x: 460, yFees: 160, yExp: 218, feesVal: "372k", expVal: "232k" },
    { month: "Jun", x: 560, yFees: 145, yExp: 214, feesVal: "410k", expVal: "238k" },
    { month: "Jul", x: 660, yFees: 132, yExp: 210, feesVal: "435k", expVal: "245k" },
    { month: "Aug", x: 760, yFees: 130, yExp: 208, feesVal: "440k", expVal: "248k" },
    { month: "Sep", x: 860, yFees: 115, yExp: 204, feesVal: "475k", expVal: "255k" },
    { month: "Oct", x: 940, yFees: 110, yExp: 200, feesVal: "490k", expVal: "260k" },
  ];

  // Attendance points in 1000 x 300 coordinate space
  const attendanceTrendPoints = [
    { day: "Mon", x: 80, yStaff: 80, yStud: 115, date: "6-Oct-2026 - Mon", sRaw: "89/124", studRaw: "436/567" },
    { day: "Tue", x: 260, yStaff: 105, yStud: 145, date: "7-Oct-2026 - Tue", sRaw: "92/124", studRaw: "490/567" },
    { day: "Wed", x: 440, yStaff: 95, yStud: 130, date: "8-Oct-2026 - Wed", sRaw: "93/124", studRaw: "505/567" },
    { day: "Thu", x: 620, yStaff: 118, yStud: 165, date: "9-Oct-2026 - Thu", sRaw: "94/124", studRaw: "510/567" },
    { day: "Fri", x: 800, yStaff: 72, yStud: 138, date: "10-Oct-2026 - Fri", sRaw: "96/124", studRaw: "512/567" },
    { day: "Sat", x: 920, yStaff: 125, yStud: 178, date: "11-Oct-2026 - Sat", sRaw: "85/124", studRaw: "440/567" },
  ];

  const feeStats = { paid: 68, pending: 22, overdue: 10 };

  const classStrengths = [
    { name: "Class 10", count: 42, max: 45 },
    { name: "Class 9", count: 38, max: 45 },
    { name: "Class 8", count: 44, max: 45 },
    { name: "Class 7", count: 35, max: 40 },
    { name: "Class 6", count: 39, max: 40 },
    { name: "Class 5", count: 40, max: 40 },
    { name: "Class 4", count: 34, max: 40 },
    { name: "Class 3", count: 38, max: 40 },
    { name: "Class 2", count: 36, max: 35 },
    { name: "Class 1", count: 30, max: 35 },
  ];

  const recentTransactions = [
    {
      name: "Ayaan Khan",
      desc: "Monthly tuition · Class 8-A",
      amount: "Rs. 18,500",
      channel: "EasyPaisa",
      verified: true,
    },
    {
      name: "Zainab Fatima",
      desc: "Annual exam fee · Class 10-B",
      amount: "Rs. 24,000",
      channel: "Bank Transfer",
      verified: true,
    },
    {
      name: "Muhammad Umar",
      desc: "Monthly tuition · Class 6-C",
      amount: "Rs. 16,000",
      channel: "Manual Cash",
      verified: false,
    },
    {
      name: "Syed Bilal",
      desc: "Lab & tuition fee · Class 9-A",
      amount: "Rs. 21,500",
      channel: "EasyPaisa",
      verified: true,
    },
    {
      name: "Hania Imran",
      desc: "Registration charges · Class 1",
      amount: "Rs. 12,000",
      channel: "Manual Cash",
      verified: false,
    },
  ];

  return (
    <div className="w-full space-y-6 pb-12">
      {/* Page Heading */}
      <Heading
        eyebrow="Wednesday, 7 October 2026"
        title="Good morning, Ayesha"
        subtitle="Here's what's happening at The Learning Grove today."
        action="Record payment"
      />

      {/* TOP METRIC CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Total Students"
          value="450"
          detail="Across 12 classes"
          icon={Users}
        />
        <Metric
          label="Today's Attendance"
          value="92.4%"
          detail="417 of 450 present"
          icon={CalendarDays}
          tone="bg-violet-50 text-violet-700"
        />
        <Metric
          label="Monthly Collection"
          value="Rs. 420k"
          detail="78% of Rs. 540k target"
          icon={WalletCards}
          tone="bg-amber-50 text-amber-700"
        />
        <Metric
          label="Net Cashflow"
          value="Rs. 152k"
          detail="After operational expenses"
          icon={ArrowUpRight}
          tone="bg-sky-50 text-sky-700"
        />
      </div>

      {/* ROW 1: REVENUE VS EXPENSES (50%) & FEE COLLECTION (50%) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[13fr_7fr]">
        {/* REVENUE VS EXPENSES CHART */}
        <Panel className="relative flex flex-col justify-between">
          <div className="flex items-start justify-between pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Revenue vs expenses
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">{selectedRevYear}</p>
            </div>

            <div className="relative">
              <button
                onClick={() => setShowRevMenu(!showRevMenu)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              {showRevMenu && (
                <div className="absolute right-0 z-30 mt-1 w-52 rounded-xl border border-slate-100 bg-white p-1.5 shadow-xl text-xs">
                  {[
                    "Monthly overview · 2026",
                    "Monthly overview · 2025",
                    "Monthly overview · 2024",
                  ].map((item) => (
                    <button
                      key={item}
                      onClick={() => {
                        setSelectedRevYear(item);
                        setShowRevMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 text-slate-700 font-medium"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* SVG Chart Container */}
          <div className="relative mt-2 w-full pt-2">
            <div className="flex w-full items-stretch">
              {/* Y Axis Labels */}
              <div className="flex flex-col justify-between pr-3 text-[11px] font-medium text-slate-400 select-none pb-7">
                <span>600k</span>
                <span>450k</span>
                <span>300k</span>
                <span>150k</span>
                <span>0k</span>
              </div>

              {/* Chart Plot Area */}
              <div className="relative flex-1">
                <svg
                  viewBox="0 0 1000 300"
                  className="h-56 sm:h-64 w-full overflow-visible"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="feesFillGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0d9488" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#0d9488" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Grid lines */}
                  <line x1="0" y1="40" x2="1000" y2="40" stroke="#f1f5f9" strokeWidth="1.5" />
                  <line x1="0" y1="95" x2="1000" y2="95" stroke="#f1f5f9" strokeWidth="1.5" />
                  <line x1="0" y1="150" x2="1000" y2="150" stroke="#f1f5f9" strokeWidth="1.5" />
                  <line x1="0" y1="205" x2="1000" y2="205" stroke="#f1f5f9" strokeWidth="1.5" />
                  <line x1="0" y1="260" x2="1000" y2="260" stroke="#e2e8f0" strokeWidth="1.5" />

                  {/* Gradient Area under Fees */}
                  <path
                    d="M 60,200 C 120,195 200,186 260,182 C 320,170 340,158 460,160 C 580,155 620,135 760,130 C 830,120 890,112 940,110 L 940,260 L 60,260 Z"
                    fill="url(#feesFillGrad)"
                  />

                  {/* Solid Teal Curve (Fees Collected) */}
                  <path
                    d="M 60,200 C 120,195 200,186 260,182 C 320,170 340,158 460,160 C 580,155 620,135 760,130 C 830,120 890,112 940,110"
                    fill="none"
                    stroke="#0d9488"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />

                  {/* Dashed Amber Curve (Expenses) */}
                  <path
                    d="M 60,228 C 160,226 260,222 360,218 C 460,218 560,214 660,210 C 760,208 860,204 940,200"
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2.5"
                    strokeDasharray="6 6"
                    strokeLinecap="round"
                  />

                  {/* Drop-line for Selected Month */}
                  {activeRevMonth !== null && (
                    <g>
                      <line
                        x1={revenuePoints[activeRevMonth].x}
                        y1="35"
                        x2={revenuePoints[activeRevMonth].x}
                        y2="260"
                        stroke="#94a3b8"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                      />
                      <circle
                        cx={revenuePoints[activeRevMonth].x}
                        cy={revenuePoints[activeRevMonth].yFees}
                        r="5.5"
                        fill="#0d9488"
                        stroke="#ffffff"
                        strokeWidth="2.5"
                      />
                      <circle
                        cx={revenuePoints[activeRevMonth].x}
                        cy={revenuePoints[activeRevMonth].yExp}
                        r="5"
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth="2.5"
                      />
                    </g>
                  )}

                  {/* Interactive Touch/Click Column Targets */}
                  {revenuePoints.map((pt, i) => (
                    <rect
                      key={i}
                      x={pt.x - 45}
                      y="0"
                      width="90"
                      height="280"
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setActiveRevMonth(i)}
                      onClick={() => setActiveRevMonth(i)}
                    />
                  ))}
                </svg>

                {/* Floating Tooltip Card */}
                {activeRevMonth !== null && (
                  <div
                    className="pointer-events-none absolute z-20 -translate-x-1/2 rounded-xl border border-slate-100 bg-white/95 px-3 py-2 shadow-xl backdrop-blur text-xs transition-all"
                    style={{
                      left: `${(activeRevMonth / 9) * 85 + 7}%`,
                      top: "22%",
                    }}
                  >
                    <p className="font-semibold text-slate-800">
                      {revenuePoints[activeRevMonth].month}
                    </p>
                    <p className="mt-0.5 text-teal-700 font-semibold">
                      collected : {revenuePoints[activeRevMonth].feesVal}
                    </p>
                    <p className="text-amber-600 font-semibold">
                      expenses : {revenuePoints[activeRevMonth].expVal}
                    </p>
                  </div>
                )}

                {/* X Axis Months */}
                <div className="mt-2 flex justify-between text-xs text-slate-400">
                  {revenuePoints.map((pt, i) => (
                    <button
                      key={pt.month}
                      type="button"
                      onClick={() => setActiveRevMonth(i)}
                      className={`transition-colors hover:text-slate-800 ${
                        activeRevMonth === i ? "font-bold text-slate-900" : ""
                      }`}
                    >
                      {pt.month}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Chart Legends */}
          <div className="mt-4 flex items-center gap-5 pt-3 border-t border-slate-100 text-xs text-slate-600">
            <span className="flex items-center gap-2 font-medium">
              <span className="h-2.5 w-2.5 rounded-full bg-teal-600" /> Fees collected
            </span>
            <span className="flex items-center gap-2 font-medium">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Expenses
            </span>
          </div>
        </Panel>

        {/* FEE COLLECTION DONUT CIRCLE */}
        <Panel className="flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Fee collection
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">October 2026 status</p>
          </div>

          <div className="my-6 flex flex-col items-center">
            {/* SVG Donut Circle */}
            <div className="relative h-44 w-44">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 42 42">
                {/* Background Ring */}
                <circle
                  cx="21"
                  cy="21"
                  r="15.91549430918954"
                  fill="transparent"
                  stroke="#f1f5f9"
                  strokeWidth="4"
                />
                {/* Paid Segment (68%) */}
                <circle
                  cx="21"
                  cy="21"
                  r="15.91549430918954"
                  fill="transparent"
                  stroke="#0d9488"
                  strokeWidth="4"
                  strokeDasharray={`${feeStats.paid} ${100 - feeStats.paid}`}
                  strokeDashoffset="25"
                  strokeLinecap="round"
                />
                {/* Pending Segment (22%) */}
                <circle
                  cx="21"
                  cy="21"
                  r="15.91549430918954"
                  fill="transparent"
                  stroke="#f59e0b"
                  strokeWidth="4"
                  strokeDasharray={`${feeStats.pending} ${100 - feeStats.pending}`}
                  strokeDashoffset={`${25 - feeStats.paid}`}
                  strokeLinecap="round"
                />
                {/* Overdue Segment (10%) */}
                <circle
                  cx="21"
                  cy="21"
                  r="15.91549430918954"
                  fill="transparent"
                  stroke="#ef4444"
                  strokeWidth="4"
                  strokeDasharray={`${feeStats.overdue} ${100 - feeStats.overdue}`}
                  strokeDashoffset={`${25 - (feeStats.paid + feeStats.pending)}`}
                  strokeLinecap="round"
                />
              </svg>

              {/* Center Donut Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-3xl font-extrabold text-slate-900 leading-none">
                  {feeStats.paid}%
                </span>
                <span className="mt-1 text-xs font-semibold uppercase tracking-wider text-teal-700">
                  Collected
                </span>
              </div>
            </div>

            {/* List Breakdown with Numbers */}
            <div className="mt-6 w-full space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-teal-50/50 px-3 py-2">
                <span className="flex items-center gap-2 font-medium text-teal-900">
                  <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
                  Paid
                </span>
                <span className="font-bold text-teal-800">
                  {feeStats.paid}% (306 students)
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-amber-50/50 px-3 py-2">
                <span className="flex items-center gap-2 font-medium text-amber-900">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  Pending
                </span>
                <span className="font-bold text-amber-800">
                  {feeStats.pending}% (99 students)
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-rose-50/50 px-3 py-2">
                <span className="flex items-center gap-2 font-medium text-rose-900">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Overdue
                </span>
                <span className="font-bold text-rose-800">
                  {feeStats.overdue}% (45 students)
                </span>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* ROW 2: ATTENDANCE TRENDS (50%) & CLASS STRENGTH (50%) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[13fr_7fr]">
        {/* ATTENDANCE TRENDS (Student vs Staff) */}
        <Panel className="relative flex flex-col justify-between">
          <div className="flex items-start justify-between pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Attendance trends
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Student vs staff attendance
              </p>
            </div>

            <div className="relative">
              <button
                onClick={() => setShowAttMenu(!showAttMenu)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              {showAttMenu && (
                <div className="absolute right-0 z-30 mt-1 w-52 rounded-xl border border-slate-100 bg-white p-1.5 shadow-xl text-xs">
                  {["Oct 2026 - Present", "Sep 2026", "Aug 2026"].map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        setSelectedAttPeriod(m);
                        setShowAttMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 text-slate-700 font-medium"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* SVG Attendance Trends */}
          <div className="relative mt-2 w-full pt-2">
            <div className="flex w-full items-stretch">
              {/* Y Axis Labels */}
              <div className="flex flex-col justify-between pr-3 text-[11px] font-medium text-slate-400 select-none pb-7">
                <span>100</span>
                <span>95</span>
                <span>90</span>
                <span>85</span>
                <span>80</span>
              </div>

              {/* Chart Plot Area */}
              <div className="relative flex-1">
                <svg
                  viewBox="0 0 1000 300"
                  className="h-56 sm:h-64 w-full overflow-visible"
                  preserveAspectRatio="none"
                >
                  {/* Grid Lines */}
                  <line x1="0" y1="30" x2="1000" y2="30" stroke="#f1f5f9" strokeWidth="1.5" />
                  <line x1="0" y1="90" x2="1000" y2="90" stroke="#f1f5f9" strokeWidth="1.5" />
                  <line x1="0" y1="150" x2="1000" y2="150" stroke="#f1f5f9" strokeWidth="1.5" />
                  <line x1="0" y1="210" x2="1000" y2="210" stroke="#f1f5f9" strokeWidth="1.5" />
                  <line x1="0" y1="260" x2="1000" y2="260" stroke="#e2e8f0" strokeWidth="1.5" />

                  {/* Purple Staff Curve */}
                  <path
                    d="M 80,80 C 170,105 200,105 260,105 C 340,105 380,95 440,95 C 520,95 560,118 620,118 C 700,118 730,72 800,72 C 860,72 880,125 920,125"
                    fill="none"
                    stroke="#8b5cf6"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />

                  {/* Dark Teal Student Curve */}
                  <path
                    d="M 80,115 C 170,145 200,145 260,145 C 340,145 380,130 440,130 C 520,130 560,165 620,165 C 700,165 730,138 800,138 C 860,138 880,178 920,178"
                    fill="none"
                    stroke="#0f766e"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />

                  {/* Dots on points */}
                  {attendanceTrendPoints.map((pt, idx) => (
                    <g key={idx}>
                      <circle cx={pt.x} cy={pt.yStaff} r="5" fill="#8b5cf6" stroke="#fff" strokeWidth="2" />
                      <circle cx={pt.x} cy={pt.yStud} r="5" fill="#0f766e" stroke="#fff" strokeWidth="2" />
                    </g>
                  ))}

                  {/* Drop-line for Selected Day */}
                  {activeAttDay !== null && (
                    <line
                      x1={attendanceTrendPoints[activeAttDay].x}
                      y1="25"
                      x2={attendanceTrendPoints[activeAttDay].x}
                      y2="260"
                      stroke="#94a3b8"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                  )}

                  {/* Interaction columns */}
                  {attendanceTrendPoints.map((pt, i) => (
                    <rect
                      key={i}
                      x={pt.x - 70}
                      y="0"
                      width="140"
                      height="280"
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setActiveAttDay(i)}
                      onClick={() => setActiveAttDay(i)}
                    />
                  ))}
                </svg>

                {/* Day Tooltip */}
                {activeAttDay !== null && (
                  <div
                    className="pointer-events-none absolute z-20 -translate-x-1/2 rounded-xl border border-slate-100 bg-white/95 px-3 py-2 shadow-xl backdrop-blur text-xs transition-all"
                    style={{
                      left: `${(activeAttDay / 5) * 80 + 10}%`,
                      top: "15%",
                    }}
                  >
                    <p className="font-semibold text-slate-800">
                      {attendanceTrendPoints[activeAttDay].date}
                    </p>
                    <p className="mt-0.5 text-violet-700 font-semibold">
                      Staff : {attendanceTrendPoints[activeAttDay].sRaw}
                    </p>
                    <p className="text-teal-700 font-semibold">
                      Students : {attendanceTrendPoints[activeAttDay].studRaw}
                    </p>
                  </div>
                )}

                {/* X Axis Days */}
                <div className="mt-2 flex justify-between text-xs text-slate-400">
                  {attendanceTrendPoints.map((pt, i) => (
                    <button
                      key={pt.day}
                      type="button"
                      onClick={() => setActiveAttDay(i)}
                      className={`transition-colors hover:text-slate-800 ${
                        activeAttDay === i ? "font-bold text-slate-900" : ""
                      }`}
                    >
                      {pt.day}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-600">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-2 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-violet-600" /> Staff
              </span>
              <span className="flex items-center gap-2 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-teal-700" /> Students
              </span>
            </div>
            <span className="text-slate-400 font-medium">{selectedAttPeriod}</span>
          </div>
        </Panel>

        {/* CLASS STRENGTH */}
        <Panel className="flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Class strength
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Class 10 to Class 1 capacity
              </p>
            </div>
            <span className="text-xs font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full">
              450 Enrolled
            </span>
          </div>

          <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {classStrengths.map((cls) => {
              const percentage = Math.round((cls.count / cls.max) * 100);
              return (
                <div key={cls.name} className="flex items-center gap-3 text-xs">
                  <span className="w-16 font-semibold text-slate-700 shrink-0">
                    {cls.name}
                  </span>
                  <div className="relative flex-1 h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <span className="w-14 text-right text-[11px] font-bold text-slate-600 shrink-0">
                    {cls.count}/{cls.max}
                  </span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      {/* ROW 3: RECENT TRANSACTIONS (50%) & QUICK ACTIONS (50%) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* RECENT TRANSACTIONS */}
        <Panel>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent transactions
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Student fee payments & API reconciliation
              </p>
            </div>
            <button className="text-xs font-semibold text-teal-600 hover:underline">
              View all
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {recentTransactions.map((tx, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between py-3.5 text-sm"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-800">{tx.name}</p>
                  <p className="text-xs text-slate-400">{tx.desc}</p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-bold text-slate-900">{tx.amount}</p>
                    <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                      {tx.channel}
                    </span>
                  </div>

                  {tx.verified ? (
                    <div
                      title="API Verified"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 shrink-0"
                    >
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                  ) : (
                    <div
                      title="Pending Verification"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-600 shrink-0"
                    >
                      <AlertCircle className="h-5 w-5" />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Panel>

        {/* QUICK ACTIONS */}
        <Panel>
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Quick Actions
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">Frequent portal tasks</p>
          </div>

          <div className="mt-4 grid gap-2.5">
            <button className="flex w-full items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3 text-left text-xs font-semibold text-slate-700 shadow-sm hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-900 transition">
              <PlusCircle className="h-4 w-4 text-teal-600 shrink-0" />
              <span>Record New Payment</span>
            </button>
            <button className="flex w-full items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3 text-left text-xs font-semibold text-slate-700 shadow-sm hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-900 transition">
              <UserPlus className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>Add New Student</span>
            </button>
            <button className="flex w-full items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3 text-left text-xs font-semibold text-slate-700 shadow-sm hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-900 transition">
              <CalendarDays className="h-4 w-4 text-amber-600 shrink-0" />
              <span>Mark Today&apos;s Attendance</span>
            </button>
            <button className="flex w-full items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3 text-left text-xs font-semibold text-slate-700 shadow-sm hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-900 transition">
              <FileText className="h-4 w-4 text-sky-600 shrink-0" />
              <span>Generate Fee Challans</span>
            </button>
            <button className="flex w-full items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3 text-left text-xs font-semibold text-slate-700 shadow-sm hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-900 transition">
              <Send className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Send SMS Fee Reminders</span>
            </button>
          </div>
        </Panel>
      </div>
    </div>
  );
}