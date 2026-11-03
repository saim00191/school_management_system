"use client";

import React, { useState } from "react";
import {
  BookOpen,
  Printer,
  Calendar,
  CheckCircle2,
  XCircle,
  GraduationCap,
  FileBadge,
} from "lucide-react";

// ============================================================================
// INTERFACES
// ============================================================================
interface LoggedInStudent {
  id: string;
  rollNo: string;
  name: string;
  grade: number;
  section: string;
}

interface SubjectMarkDetail {
  subject: string;
  totalMarks: number;
  passingMarks: number;
  obtainedMarks: number;
  isAbsent: boolean;
  isPassed: boolean;
  remarks: string;
}

interface ExamResultOverview {
  examTitle: string;
  academicSession: string;
  subjects: SubjectMarkDetail[];
  totalMaxMarks: number;
  totalObtainedMarks: number;
  percentage: number;
  graceMarks: number;
  finalVerdict: "PASSED" | "FAILED";
}

// ============================================================================
// DUMMY DATA
// ============================================================================
const DUMMY_STUDENT: LoggedInStudent = {
  id: "STU-98234",
  rollNo: "10-A-14",
  name: "Muhammad Ali",
  grade: 10,
  section: "A",
};

const DUMMY_RESULTS: ExamResultOverview[] = [
  {
    examTitle: "Midterm Examination",
    academicSession: "2026-2027",
    totalMaxMarks: 400,
    totalObtainedMarks: 315,
    percentage: 79,
    graceMarks: 0,
    finalVerdict: "PASSED",
    subjects: [
      {
        subject: "Mathematics",
        totalMarks: 100,
        passingMarks: 40,
        obtainedMarks: 85,
        isAbsent: false,
        isPassed: true,
        remarks: "Excellent problem-solving skills.",
      },
      {
        subject: "Physics",
        totalMarks: 100,
        passingMarks: 40,
        obtainedMarks: 72,
        isAbsent: false,
        isPassed: true,
        remarks: "Good conceptual understanding.",
      },
      {
        subject: "Chemistry",
        totalMarks: 100,
        passingMarks: 40,
        obtainedMarks: 68,
        isAbsent: false,
        isPassed: true,
        remarks: "Needs improvement in organic chemistry.",
      },
      {
        subject: "English",
        totalMarks: 100,
        passingMarks: 40,
        obtainedMarks: 90,
        isAbsent: false,
        isPassed: true,
        remarks: "Outstanding essays and grammar.",
      },
    ],
  },
  {
    examTitle: "First Term Evaluation",
    academicSession: "2026-2027",
    totalMaxMarks: 400,
    totalObtainedMarks: 230, // Includes grace
    percentage: 58,
    graceMarks: 5,
    finalVerdict: "FAILED",
    subjects: [
      {
        subject: "Mathematics",
        totalMarks: 100,
        passingMarks: 40,
        obtainedMarks: 35, // 35 + 5 grace = 40 (passed with grace in logic, but let's show raw)
        isAbsent: false,
        isPassed: false,
        remarks: "Struggled with algebra. +5 Grace Marks awarded.",
      },
      {
        subject: "Physics",
        totalMarks: 100,
        passingMarks: 40,
        obtainedMarks: 0,
        isAbsent: true,
        isPassed: false,
        remarks: "Medical leave.",
      },
      {
        subject: "Chemistry",
        totalMarks: 100,
        passingMarks: 40,
        obtainedMarks: 65,
        isAbsent: false,
        isPassed: true,
        remarks: "Satisfactory performance.",
      },
      {
        subject: "English",
        totalMarks: 100,
        passingMarks: 40,
        obtainedMarks: 130, // Typo in marks logic visually? Let's just say 100 max, 70 obtained
        isAbsent: false,
        isPassed: true,
        remarks: "Consistent effort.",
      },
    ],
  },
];

// Correcting the English marks for the Second Dummy Exam just in case
DUMMY_RESULTS[1].subjects[3].obtainedMarks = 70;
DUMMY_RESULTS[1].totalObtainedMarks = 175; // Recalculated for realism: 35+0+65+70 + 5 grace = 175
DUMMY_RESULTS[1].percentage = Math.round((175 / 400) * 100);

// ============================================================================
// MAIN COMPONENT
// ============================================================================
export default function StudentResultsPage() {
  // Using pure dummy data for instant render
  const [student] = useState<LoggedInStudent>(DUMMY_STUDENT);
  const [results] = useState<ExamResultOverview[]>(DUMMY_RESULTS);
  const [selectedExamIndex, setSelectedExamIndex] = useState<number>(0);

  const activeResult = results[selectedExamIndex];

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-8 bg-slate-50 min-h-screen">
      {/* 1. HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center gap-2 text-indigo-700 mb-2">
            <GraduationCap size={24} />
            <span className="text-xs font-bold uppercase tracking-widest">
              Student Academic Portal
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Official Result Cards
          </h1>
          <p className="text-sm text-slate-500 mt-2">
            View your published examination results, grades, and teacher feedback.
          </p>
        </div>

        {student && (
          <div className="flex items-center gap-4 bg-white border border-slate-200 p-4 rounded-2xl shadow-sm">
            <div className="w-14 h-14 rounded-xl bg-indigo-100 text-indigo-800 flex items-center justify-center font-black text-2xl">
              {student.name.charAt(0)}
            </div>
            <div>
              <p className="text-base font-extrabold text-slate-900 leading-none">
                {student.name}
              </p>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md">
                  Roll: {student.rollNo}
                </span>
                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-100">
                  Grade {student.grade}-{student.section}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. NO RESULTS STATE */}
      {results.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-16 flex flex-col items-center text-center shadow-sm">
          <FileBadge className="w-20 h-20 text-slate-300 mb-5" />
          <h3 className="text-2xl font-extrabold text-slate-800">
            No Results Published Yet
          </h3>
          <p className="text-base text-slate-500 max-w-md mt-3">
            Your examination results are currently being processed or have not
            been published by the administration yet.
          </p>
        </div>
      ) : (
        <>
          {/* 3. EXAM SELECTOR TABS */}
          <div className="flex overflow-x-auto gap-3 pb-2 hide-scrollbar">
            {results.map((res, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedExamIndex(idx)}
                className={`flex-shrink-0 px-6 py-3.5 rounded-2xl text-sm font-bold transition-all ${
                  selectedExamIndex === idx
                    ? "bg-indigo-700 text-white shadow-lg shadow-indigo-200 transform scale-[1.02]"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:border-indigo-300"
                }`}
              >
                {res.examTitle}
              </button>
            ))}
          </div>

          {/* 4. ACTIVE RESULT CARD (PRINTABLE AREA) */}
          {activeResult && (
            <div
              id="print-area"
              className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden print:shadow-none print:border-none"
            >
              {/* Report Card Header */}
              <div className="bg-slate-50/50 border-b border-slate-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 print:bg-white print:border-b-2 print:border-indigo-800">
                <div>
                  <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
                    {activeResult.examTitle}
                  </h2>
                  <p className="text-sm font-semibold text-slate-500 mt-1.5 flex items-center gap-2">
                    <Calendar size={16} /> Academic Session:{" "}
                    {activeResult.academicSession}
                  </p>
                </div>

                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-bold rounded-xl shadow-sm transition print:hidden"
                >
                  <Printer size={18} /> Print Report Card
                </button>
              </div>

              {/* KPI Summary Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-slate-200 border-b border-slate-200 print:bg-slate-200 print:border-none">
                <div className="bg-white p-6 text-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Total Marks
                  </span>
                  <p className="text-4xl font-black text-slate-800 mt-2">
                    {activeResult.totalMaxMarks}
                  </p>
                </div>
                <div className="bg-white p-6 text-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Marks Obtained
                  </span>
                  <p className="text-4xl font-black text-indigo-700 mt-2">
                    {activeResult.totalObtainedMarks}
                  </p>
                  {activeResult.graceMarks > 0 && (
                    <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full mt-1 inline-block">
                      Includes +{activeResult.graceMarks} Grace
                    </span>
                  )}
                </div>
                <div className="bg-white p-6 text-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Percentage
                  </span>
                  <p className="text-4xl font-black text-slate-800 mt-2">
                    {activeResult.percentage}%
                  </p>
                </div>
                <div className="bg-white p-6 flex flex-col items-center justify-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                    Final Verdict
                  </span>
                  <span
                    className={`px-5 py-2 rounded-full text-sm font-black tracking-widest uppercase flex items-center gap-2 ${
                      activeResult.finalVerdict === "PASSED"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                        : "bg-rose-100 text-rose-800 border border-rose-300"
                    }`}
                  >
                    {activeResult.finalVerdict === "PASSED" ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <XCircle size={18} />
                    )}
                    {activeResult.finalVerdict}
                  </span>
                </div>
              </div>

              {/* Subject Wise Detailed Table */}
              <div className="p-6 sm:p-8">
                <h4 className="text-base font-extrabold text-slate-800 mb-5 flex items-center gap-2">
                  <BookOpen size={18} className="text-indigo-700" /> Subject-Wise
                  Performance Breakdown
                </h4>

                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 text-xs font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-6 py-4">Subject</th>
                        <th className="px-6 py-4 text-center">Total</th>
                        <th className="px-6 py-4 text-center">Passing</th>
                        <th className="px-6 py-4 text-center">Obtained</th>
                        <th className="px-6 py-4 text-center">Status</th>
                        <th className="px-6 py-4">Teacher's Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeResult.subjects.map((sub, i) => (
                        <tr
                          key={i}
                          className="hover:bg-slate-50/50 transition bg-white"
                        >
                          <td className="px-6 py-4 font-bold text-slate-900">
                            {sub.subject}
                          </td>
                          <td className="px-6 py-4 text-center font-mono font-medium text-slate-500">
                            {sub.totalMarks}
                          </td>
                          <td className="px-6 py-4 text-center font-mono font-medium text-slate-400">
                            {sub.passingMarks}
                          </td>

                          <td className="px-6 py-4 text-center font-mono font-extrabold text-slate-800 text-base">
                            {sub.isAbsent ? (
                              <span className="text-rose-600">ABS</span>
                            ) : (
                              sub.obtainedMarks
                            )}
                          </td>

                          <td className="px-6 py-4 text-center">
                            {sub.isAbsent ? (
                              <span className="px-3 py-1 text-xs font-bold rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                                Absent
                              </span>
                            ) : sub.isPassed ? (
                              <span className="px-3 py-1 text-xs font-bold rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Passed
                              </span>
                            ) : (
                              <span className="px-3 py-1 text-xs font-bold rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                                Failed
                              </span>
                            )}
                          </td>

                          <td className="px-6 py-4 text-slate-600 text-sm font-medium italic">
                            {sub.remarks}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Print Footer Details */}
                <div className="mt-10 pt-6 border-t border-slate-200 flex items-center justify-between text-xs text-slate-400 font-medium">
                  <p>
                    Document Generated Automatically by Learning Grove School System.
                  </p>
                  <p>Date: {new Date().toLocaleDateString("en-GB")}</p>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Print Specific CSS to hide everything else */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @media print {
          body { background-color: white !important; }
          body * { visibility: hidden; }
          #print-area, #print-area * { visibility: visible; }
          #print-area { position: absolute; left: 0; top: 0; width: 100%; border: none; box-shadow: none; }
        }
      `,
        }}
      />
    </div>
  );
}