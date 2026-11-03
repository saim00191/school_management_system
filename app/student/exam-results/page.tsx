"use client";

import React, { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import {
  BookOpen,
  Printer,
  Calendar,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  GraduationCap,
  ChevronDown,
  ChevronUp,
  FileBadge,
  Sparkles,
  Award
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
  examType: string;
  announcedDate: string;
  subjects: SubjectMarkDetail[];
  totalMaxMarks: number;
  totalObtainedMarks: number;
  percentage: number;
  gradeLetter: string;
  graceMarks: number;
  finalVerdict: "PASSED" | "FAILED";
}

// Database raw response interfaces for strict type safety
interface SupabaseAssignmentRow {
  exam_title: string;
  grade: number;
  section: string;
  status?: string;
  is_published?: boolean;
  academic_session?: string;
  exam_type?: string;
  subject_name: string;
  total_marks: number;
  passing_marks: number;
  updated_at?: string;
  created_at?: string;
}

interface SubjectJsonData {
  obtained_marks?: number | string;
  is_absent?: boolean | string;
  remarks?: string;
}

interface SupabaseStudentMarkRow {
  exam_title: string;
  student_id: string;
  roll_number?: string;
  marks_data?: Record<string, SubjectJsonData>;
  grace_marks?: number | string;
  updated_at?: string;
}

interface SessionStorageData {
  id?: string;
  student_id?: string;
  roll_no?: string;
  rollNumber?: string;
  full_name?: string;
  name?: string;
  grade?: string | number;
  section?: string;
}

export default function StudentExamsResultsPage() {
  const [student, setStudent] = useState<LoggedInStudent | null>(null);
  const [results, setResults] = useState<ExamResultOverview[]>([]);
  const [expandedIndices, setExpandedIndices] = useState<Record<number, boolean>>({});
  
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // 1. Resolve Student Session
  const resolveStudentSession = useCallback((): LoggedInStudent | null => {
    if (typeof window === "undefined") return null;
    
    const candidateKeys = ["current_student", "student_session", "user", "auth_student"];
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
        id: parsed.id || parsed.student_id || "",
        rollNo: parsed.roll_no || parsed.rollNumber || "N/A",
        name: parsed.full_name || parsed.name || "Student",
        grade: parseInt(String(parsed.grade || "8").replace(/\D/g, ""), 10) || 8,
        section: parsed.section?.toUpperCase() || "A",
      };
    } catch {
      return null;
    }
  }, []);

  const calculateGradeLetter = (pct: number): string => {
    if (pct >= 85) return "A+";
    if (pct >= 75) return "A";
    if (pct >= 65) return "B";
    if (pct >= 50) return "C";
    if (pct >= 40) return "D";
    return "F";
  };

  // 2. Fetch Published Results with Detailed Error Logging
  const fetchPublishedResults = useCallback(async (activeStudent: LoggedInStudent) => {
    setLoading(true);
    setErrorMsg("");

    try {
      // Step A: Fetch Published Assignments
      const { data: publishedAssignments, error: assignErr } = await supabase
        .from("exam_grading_assignments")
        .select("*")
        .eq("grade", activeStudent.grade)
        .eq("section", activeStudent.section);

      if (assignErr) throw assignErr;

    const typedAssignments = (publishedAssignments || []) as SupabaseAssignmentRow[];

      const validPublished = typedAssignments.filter((a) => 
        String(a.status).toLowerCase() === "published" || a.is_published === true
      );

      if (validPublished.length === 0) {
        setResults([]);
        setLoading(false);
        return;
      }

      const publishedExamTitles = Array.from(new Set(validPublished.map((a) => a.exam_title)));

      // Step B: Fetch Student Marks using student_id
      const { data: studentMarksData, error: marksErr } = await supabase
        .from("student_exam_marks")
        .select("*")
        .eq("student_id", activeStudent.id);

      if (marksErr) throw marksErr;

      const compiledResults: ExamResultOverview[] = [];

      publishedExamTitles.forEach((title) => {
        const relatedAssignments = validPublished.filter((a: SupabaseAssignmentRow) => a.exam_title === title);
        
        const markRow = studentMarksData?.find((m: SupabaseStudentMarkRow) => 
          String(m.exam_title).trim().toLowerCase() === String(title).trim().toLowerCase() &&
          (String(m.student_id) === String(activeStudent.id) || String(m.roll_number) === String(activeStudent.rollNo))
        );

        if (!markRow) return;

        const baseAssignment = relatedAssignments[0] || {};
        const sessionName = baseAssignment.academic_session || "2026-2027";
        const examType = baseAssignment.exam_type || "Terminal";
        
        const rawDate = markRow.updated_at || baseAssignment.updated_at || baseAssignment.created_at || new Date().toISOString();
        const announcedDate = new Date(rawDate).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric"
        });

        let totalMax = 0;
        let totalObtained = 0;
        const subjectDetails: SubjectMarkDetail[] = [];
        const rawMarksData = markRow.marks_data || {};

        relatedAssignments.forEach((assignment: SupabaseAssignmentRow) => {
          const subjName = assignment.subject_name;
          const subjData = rawMarksData[subjName] || rawMarksData[subjName.trim()] || {};
          
          const isAbsent = subjData.is_absent === true || subjData.is_absent === "true" || subjData.obtained_marks === "A";
          const obtained = isAbsent ? 0 : Number(subjData.obtained_marks) || 0;
          const isPassed = !isAbsent && obtained >= assignment.passing_marks;

          totalMax += Number(assignment.total_marks) || 100;
          totalObtained += obtained;

          subjectDetails.push({
            subject: subjName,
            totalMarks: Number(assignment.total_marks) || 100,
            passingMarks: Number(assignment.passing_marks) || 40,
            obtainedMarks: obtained,
            isAbsent,
            isPassed,
            remarks: subjData.remarks || "—"
          });
        });

        const grace = Number(markRow.grace_marks) || 0;
        totalObtained += grace;
        
        const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100) : 0;
        const gradeLetter = calculateGradeLetter(percentage);
        const hasFailedSubject = subjectDetails.some(s => !s.isPassed);
        const finalVerdict = (!hasFailedSubject && percentage >= 40) ? "PASSED" : "FAILED";

        if (subjectDetails.length > 0) {
          compiledResults.push({
            examTitle: title,
            academicSession: sessionName,
            examType,
            announcedDate,
            subjects: subjectDetails,
            totalMaxMarks: totalMax,
            totalObtainedMarks: totalObtained,
            percentage,
            gradeLetter,
            graceMarks: grace,
            finalVerdict
          });
        }
      });

      setResults(compiledResults);

      if (compiledResults.length > 0) {
        setExpandedIndices({ 0: true });
      }

    } catch (err: unknown) {
      console.error("❌ Error in fetchPublishedResults:", err);
      setErrorMsg(`Failed to fetch results: ${ (err as Error).message || JSON.stringify(err) }`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = resolveStudentSession();
    if (!active) {
      active = { id: "STU-0c74d434-4023-4b4a-9f4e-ae8f44738c4c", rollNo: "DUMMY-01", name: "Zain", grade: 8, section: "A" };
    }
    
    setStudent(active);
    if (active) fetchPublishedResults(active);
  }, [resolveStudentSession, fetchPublishedResults]);

  const toggleAccordion = (idx: number) => {
    setExpandedIndices(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handlePrintCard = (idx: number) => {
    // Add printable class temporarily or use window.print with targeted CSS
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-10 h-10 text-teal-700 animate-spin" />
        <p className="text-slate-500 font-bold text-xs animate-pulse">Syncing transcripts with database...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="p-6 max-w-lg mx-auto mt-12 bg-rose-50 border border-rose-200 rounded-3xl flex flex-col items-center text-center shadow-xs">
        <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
        <h3 className="text-base font-bold text-rose-900">Database Connection Exception</h3>
        <p className="text-xs text-rose-600 mt-1">{errorMsg}</p>
      </div>
    );
  }

  return (
    <div className="w-full px-4 sm:px-8 lg:px-12 py-6 space-y-6">
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-teal-700 mb-1">
            <GraduationCap size={22} />
            <span className="text-xs font-bold uppercase tracking-wider">Student Academic Record</span>
          </div>
          <h1 className="text-2xl font-black text-slate-950 tracking-tight">Examinations &amp; Gradebook Transcripts</h1>
          <p className="text-xs text-slate-500 mt-0.5">Explore published examination report cards, subject scores, percentages, and performance breakdowns.</p>
        </div>
        
        {student && (
          <div className="flex items-center gap-3 bg-white border border-slate-200/80 p-3 rounded-2xl shadow-2xs shrink-0">
            <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-800 border border-teal-200/80 flex items-center justify-center font-black text-lg">
              {student.name.charAt(0)}
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">{student.name}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">Roll: {student.rollNo}</span>
                <span className="text-[10px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">Grade {student.grade}-{student.section}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* NO RESULTS */}
      {results.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-3xl p-16 flex flex-col items-center text-center shadow-2xs">
          <FileBadge className="w-14 h-14 stroke-[1.2] text-slate-300 mb-3" />
          <h3 className="text-base font-bold text-slate-800">No Published Examination Results Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mt-1">
            Either results have not been marked as 'Published' by the administration yet, or no grades have been entered for your student ID.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 px-1">
            <span>Published Transcripts ({results.length})</span>
            <span className="text-teal-700">Click any row to expand full report card</span>
          </div>

          <div className="space-y-4">
            {results.map((res, idx) => {
              const isExpanded = !!expandedIndices[idx];
              const passedPapersCount = res.subjects.filter(s => s.isPassed).length;
              const totalPapers = res.subjects.length;

              return (
                <div 
                  key={idx} 
                  id={`report-card-container-${idx}`}
                  className={`report-card-wrapper rounded-2xl border transition-all duration-200 bg-white overflow-hidden shadow-2xs ${
                    isExpanded ? "border-teal-400 ring-2 ring-teal-500/10 shadow-md" : "border-slate-200/80 hover:border-slate-300"
                  }`}
                >
                  {/* ACCORDION ROW HEADER */}
                  <div 
                    onClick={() => toggleAccordion(idx)}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:px-6 cursor-pointer gap-4 bg-white select-none no-print"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 transition ${
                        isExpanded ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-700"
                      }`}>
                        {idx + 1}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-extrabold text-slate-900">{res.examTitle}</h3>
                          <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-slate-100 text-slate-600 uppercase">
                            {res.examType}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 font-medium">
                          Session: <span className="text-slate-600 font-semibold">{res.academicSession}</span> • Announced: <span className="text-teal-800 font-semibold">{res.announcedDate}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-6 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                      <div className="text-left sm:text-right">
                        <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Passed Papers</span>
                        <span className="text-xs font-extrabold text-slate-800">{passedPapersCount} / {totalPapers} Subjects</span>
                      </div>

                      <div className="text-left sm:text-right">
                        <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Percentage &amp; Grade</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-teal-900">{res.percentage}%</span>
                          <span className="px-1.5 py-0.2 rounded font-black text-[10px] bg-teal-100 text-teal-900">
                            {res.gradeLetter}
                          </span>
                        </div>
                      </div>

                      <div className="text-left sm:text-right">
                        <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Verdict</span>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          res.finalVerdict === "PASSED" ? "bg-emerald-100 text-emerald-800 border border-emerald-200" : "bg-rose-100 text-rose-800 border border-rose-200"
                        }`}>
                          {res.finalVerdict === "PASSED" ? <CheckCircle2 size={12} /> : <XCircle size={12}/>}
                          {res.finalVerdict}
                        </span>
                      </div>

                      <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-slate-500 shrink-0">
                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </div>
                    </div>
                  </div>

                  {/* EXPANDED DETAILED REPORT CARD (PRINTABLE AREA) */}
                  {isExpanded && (
                    <div className="printable-card border-t border-slate-200 bg-slate-50/50 p-4 sm:p-6 lg:p-8 space-y-6">
                      
                      {/* Print Action Header inside Card */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-200 no-print">
                        <div>
                          <h4 className="font-black text-slate-900 text-base">{res.examTitle} — Official Report Card</h4>
                          <p className="text-xs text-slate-500">Student: {student?.name} (Roll No: {student?.rollNo})</p>
                        </div>
                        <button 
                          onClick={() => {
                            // Automatically expand if not already, then trigger print
                            window.print();
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
                        >
                          <Printer size={14} /> Print This Report Card
                        </button>
                      </div>

                      {/* Subject Breakdown Table */}
                      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
                        <div className="px-5 py-4 bg-slate-100/60 border-b border-slate-200 flex items-center justify-between">
                          <h5 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                            <BookOpen size={14} className="text-teal-700" /> Subject-Wise Score Breakdown
                          </h5>
                          <span className="text-xs text-slate-400 font-semibold">{totalPapers} Evaluated Subjects</span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/80 text-slate-500 uppercase font-bold text-[11px] border-b border-slate-200">
                              <tr>
                                <th className="py-3 px-5">Subject Name</th>
                                <th className="py-3 px-5 text-center">Total Marks</th>
                                <th className="py-3 px-5 text-center">Passing Marks</th>
                                <th className="py-3 px-5 text-center">Obtained Marks</th>
                                <th className="py-3 px-5 text-center">Verdict</th>
                                <th className="py-3 px-5">Teacher Remarks &amp; Feedback</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {res.subjects.map((sub, sIdx) => (
                                <tr key={sIdx} className="hover:bg-slate-50/60 transition">
                                  <td className="py-3.5 px-5 font-bold text-slate-900">{sub.subject}</td>
                                  <td className="py-3.5 px-5 text-center font-mono text-slate-500 font-semibold">{sub.totalMarks}</td>
                                  <td className="py-3.5 px-5 text-center font-mono text-slate-400">{sub.passingMarks}</td>
                                  <td className="py-3.5 px-5 text-center font-mono font-extrabold text-slate-900 text-sm">
                                    {sub.isAbsent ? <span className="text-rose-600 font-bold">ABS</span> : sub.obtainedMarks}
                                  </td>
                                  <td className="py-3.5 px-5 text-center">
                                    {sub.isAbsent ? (
                                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">Absent</span>
                                    ) : sub.isPassed ? (
                                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">Passed</span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">Failed</span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-5 text-slate-600 italic font-medium">
                                    {sub.remarks}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* BOTTOM CALCULATED AGGREGATE SUMMARY BLOCK */}
                      <div className="bg-white rounded-2xl border-2 border-teal-700/30 p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                          <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                            <Award size={18} className="text-teal-700" /> Final Term Aggregate Summary &amp; Calculation
                          </h4>
                          <span className="text-xs font-mono font-semibold text-slate-400">Verified Transcript</span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Max Score</span>
                            <span className="text-xl font-black text-slate-900 mt-1 block">{res.totalMaxMarks} Marks</span>
                          </div>

                          <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-teal-800">Total Obtained Score</span>
                            <span className="text-xl font-black text-teal-950 mt-1 block">
                              {res.totalObtainedMarks} <span className="text-xs font-normal text-slate-600">({res.percentage}%)</span>
                            </span>
                            {res.graceMarks > 0 && <span className="text-[10px] font-bold text-amber-700 mt-0.5 block">Includes +{res.graceMarks} Grace</span>}
                          </div>

                          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Awarded Grade</span>
                            <span className="text-xl font-black text-indigo-700 mt-1 block">{res.gradeLetter} Grade</span>
                          </div>

                          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Overall Status</span>
                            <span className={`text-xl font-black mt-1 block ${res.finalVerdict === "PASSED" ? "text-emerald-700" : "text-rose-700"}`}>
                              {res.finalVerdict}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium pt-2 px-1">
                        <p>Official verified student transcript — Learning Grove System.</p>
                        <p>Student Unique ID: {student?.id}</p>
                      </div>

                    </div>
                  )}

                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Target Print CSS: Only prints the expanded card container */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * { visibility: hidden; }
          .report-card-wrapper, .report-card-wrapper * { visibility: visible; }
          .report-card-wrapper { position: absolute; left: 0; top: 0; width: 100%; border: none !important; box-shadow: none !important; }
          .no-print { display: none !important; }
        }
      `}} />
    </div>
  );
}