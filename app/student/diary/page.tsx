"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  BookOpen,
  Calendar,
  User,
  Clock,
  Sparkles,
  FileText,
  Search,
  Filter,
  AlertTriangle,
} from "lucide-react";
import { Card, PageHeader, Pill } from "@/components/student-portal/shell";
import { supabase } from "@/lib/supabase";

interface DiaryItem {
  id: string;
  date: string;
  day: string;
  subject: string;
  title: string;
  description: string;
  teacher_name: string;
  grade: string;
  section: string;
  created_at: string;
}

export default function StudentDiaryPage() {
  const [diaries, setDiaries] = useState<DiaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [debugInfo, setDebugInfo] = useState<{ rawGrade: string; rawSection: string; cleanedGrade: string; cleanedSection: string } | null>(null);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("All");

  // Get logged-in student info from localStorage
  const getStudentInfo = () => {
    if (typeof window === "undefined") return null;
    const rawStudent = localStorage.getItem("current_student");
    if (!rawStudent) {
      console.warn("[StudentDiaryPage] 'current_student' not found in localStorage!");
      return null;
    }
    try {
      return JSON.parse(rawStudent);
    } catch (err) {
      console.error("[StudentDiaryPage] Failed to parse student JSON:", err);
      return null;
    }
  };

  const fetchStudentDiary = useCallback(async () => {
    try {
      setLoading(true);
      setFetchError(null);

      const student = getStudentInfo();

      // Raw values from localStorage
      const rawGrade = student?.grade || student?.class || student?.class_grade || "10th";
      const rawSection = student?.section || "A";

      // --- NORMALIZE & CLEAN GRADE & SECTION ---
      // e.g., "Class 8" -> extracts digits "8", becomes "8th" (or keeps raw if preferred)
      // e.g., "Section A" -> extracts "A"
      const gradeDigits = rawGrade.replace(/\D/g, ""); // extracts numbers only, e.g., "8"
      const cleanedGrade = gradeDigits ? `${gradeDigits}th` : rawGrade.trim();
      const cleanedSection = rawSection.replace(/section\s*/i, "").trim();

      setDebugInfo({
        rawGrade,
        rawSection,
        cleanedGrade,
        cleanedSection,
      });


      // Supabase Query with cleaned values
      const { data, error } = await supabase
        .from("student_diaries")
        .select("*")
        .ilike("grade", cleanedGrade)
        .ilike("section", cleanedSection)
        .order("date", { ascending: false });

      if (error) {
        console.error("[StudentDiaryPage] Supabase Error:", error.message);
        setFetchError(error.message);
        setDiaries(getMockDiaries());
      } else if (data && data.length > 0) {
        setDiaries(data);
      } else {
        console.warn("[StudentDiaryPage] No diaries found in database for this grade/section. Showing mock data.");
        setDiaries(getMockDiaries());
      }
    } catch (err: unknown) {
      const errorObj = err as Error;
      console.error("[StudentDiaryPage] Unexpected error:", errorObj.message);
      setFetchError(errorObj.message);
      setDiaries(getMockDiaries());
    } finally {
      setLoading(false);
    }
  }, []);

  const getMockDiaries = (): DiaryItem[] => [
    {
      id: "mock-1",
      date: "2026-10-20",
      day: "Tuesday",
      subject: "Mathematics",
      title: "Algebraic Expressions & Quadratic Equations (Demo)",
      description: "Complete Exercise 4.2 questions 1 to 8 in your homework notebooks. (Note: Displaying demo data because no DB records matched your class/section).",
      teacher_name: "Sir Ahmed Khan",
      grade: "8th",
      section: "A",
      created_at: "2026-10-20T08:30:00Z",
    },
  ];

  useEffect(() => {
    fetchStudentDiary();
  }, [fetchStudentDiary]);

  // Filter diaries based on search & subject filter
  const filteredDiaries = diaries.filter((item) => {
    const matchesSearch =
      item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.teacher_name?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject = selectedSubject === "All" || item.subject === selectedSubject;
    return matchesSearch && matchesSubject;
  });

  const subjectsList = ["All", ...Array.from(new Set(diaries.map((d) => d.subject).filter(Boolean)))];

  return (
    <div className="space-y-6 animate-fadeIn pb-16 w-full px-4 sm:px-6 lg:px-8">
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .diary-card-hover {
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .diary-card-hover:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 30px -10px rgba(15, 118, 110, 0.12);
        }
      `}</style>

      {/* Page Header */}
      <PageHeader
        eyebrow="Daily Academic Tracker"
        title="Student Class Diary"
        description="Check daily homework assignments, class notes, and instructions uploaded by your subject teachers."
      />

   

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs w-full">
        <div className="relative w-full sm:w-80">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search diary by title, topic, or teacher..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#0f766e] focus:bg-white focus:ring-1 focus:ring-[#0f766e] transition"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <Filter size={14} className="text-slate-400 shrink-0 ml-1" />
          <span className="text-xs font-semibold text-slate-500 shrink-0">Subject:</span>
          {subjectsList.map((subj) => (
            <button
              key={subj}
              onClick={() => setSelectedSubject(subj)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer shrink-0 ${
                selectedSubject === subj
                  ? "bg-[#0f766e] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {subj}
            </button>
          ))}
        </div>
      </div>

      {/* Diary Feed Container */}
      <div className="space-y-6 w-full">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-400">
            <div className="size-8 rounded-full border-2 border-[#0f766e] border-t-transparent animate-spin mb-3"></div>
            <p className="text-xs font-medium">Loading student diary records...</p>
          </div>
        ) : filteredDiaries.length === 0 ? (
          <Card className="flex flex-col items-center justify-center py-16 text-center border border-dashed border-slate-200 w-full">
            <div className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-[#0f766e] mb-3">
              <BookOpen size={26} />
            </div>
            <h3 className="font-bold text-slate-800 text-base">No Diary Entries Found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              There are no homework or lecture notes available for your class and section in the database.
            </p>
          </Card>
        ) : (
          filteredDiaries.map((item, index) => (
            <div
              key={item.id || index}
              className="diary-card-hover group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs w-full"
            >
              {/* Top Accent Indicator */}
              <div className="absolute left-0 top-0 h-full w-1.5 bg-[#0f766e] transition-all group-hover:w-2"></div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                {/* Date & Day Structured Lines */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5 rounded-xl bg-slate-100/80 px-3 py-1.5 text-xs font-bold text-slate-700">
                    <Calendar size={14} className="text-[#0f766e]" />
                    <span>{item.date}</span>
                  </div>

                  <div className="hidden sm:block h-4 w-px bg-slate-300"></div>

                  <div className="flex items-center gap-1 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-bold text-[#0f766e] border border-teal-100">
                    <Sparkles size={13} />
                    <span>{item.day}</span>
                  </div>
                </div>

                {/* Subject Pill */}
                <Pill tone="teal">{item.subject}</Pill>
              </div>

              {/* Diary Body Content */}
              <div className="mt-4 space-y-2.5">
                <h3 className="text-base font-bold text-slate-900 group-hover:text-[#0f766e] transition">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-600 bg-slate-50/60 p-4 rounded-xl border border-slate-100">
                  {item.description}
                </p>
              </div>

              {/* Footer: Uploaded By Teacher & Timestamp */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <div className="grid size-7 place-items-center rounded-full bg-teal-100 text-[#0f766e] font-bold text-[11px]">
                    {item.teacher_name?.charAt(0) || "T"}
                  </div>
                  <span>
                    Teacher: <strong className="text-slate-800">{item.teacher_name}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                  <Clock size={13} />
                  <span>Class: {item.grade} - Section {item.section}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}