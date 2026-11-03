"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  BookOpen,
  Calendar,
  Send,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  FileText,
  User,
} from "lucide-react";
import { Card, PageHeader, Pill } from "@/components/student-portal/shell";
import { supabase } from "@/lib/supabase";

interface AssignedClass {
  class_grade: number;
  section: string;
  subject: string;
}

interface PublishedDiary {
  id: string;
  date: string;
  day: string;
  subject: string;
  title: string;
  description: string;
  grade: string;
  section: string;
  teacher_name: string;
  emp_code?: string;
  created_at: string;
}

export default function TeacherDiaryUploadPage() {
  const [assignedClasses, setAssignedClasses] = useState<AssignedClass[]>([]);
  const [publishedDiaries, setPublishedDiaries] = useState<PublishedDiary[]>([]);
  const [loadingTimetable, setLoadingTimetable] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Form State
  const [selectedClassIndex, setSelectedClassIndex] = useState<number>(0);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [day, setDay] = useState("Tuesday");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // Get logged-in teacher info safely from localStorage
  const getTeacherInfo = () => {
    if (typeof window === "undefined") return null;
    const rawTeacher = localStorage.getItem("current_teacher") || localStorage.getItem("current_user");
    if (!rawTeacher) return null;
    try {
      return JSON.parse(rawTeacher);
    } catch {
      return null;
    }
  };

  const getActiveTeacherName = () => {
    const teacher = getTeacherInfo();
    return teacher?.name || teacher?.teacherName || teacher?.full_name || teacher?.username || "Faculty Member";
  };

  const getActiveEmpCode = () => {
    const teacher = getTeacherInfo();
    return teacher?.emp_code || teacher?.teacher_code || teacher?.code || "TCH-001";
  };

  // Fetch timetables assigned to this teacher using emp_code
  const fetchTeacherTimetable = useCallback(async () => {
    try {
      setLoadingTimetable(true);
      const empCode = getActiveEmpCode();

      const { data, error } = await supabase
        .from("school_timetables")
        .select("class_grade, section, subject")
        .eq("teacher_code", empCode);

      if (error) {
        console.warn("Timetable fetch warning:", error.message);
        setAssignedClasses(getMockAssignedClasses());
      } else if (data && data.length > 0) {
        const uniqueClasses = Array.from(
          new Map(data.map((item) => [`${item.class_grade}-${item.section}-${item.subject}`, item])).values()
        );
        setAssignedClasses(uniqueClasses as AssignedClass[]);
      } else {
        setAssignedClasses(getMockAssignedClasses());
      }
    } catch (err: unknown) {
      console.error("Error fetching timetable:", (err as Error).message);
      setAssignedClasses(getMockAssignedClasses());
    } finally {
      setLoadingTimetable(false);
    }
  }, []);

  // Fetch diaries uploaded by this specific teacher using emp_code
  const fetchPublishedDiaries = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const empCode = getActiveEmpCode();


      const { data, error } = await supabase
        .from("student_diaries")
        .select("*")
        .eq("emp_code", empCode)
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (data) {
        setPublishedDiaries(data);
      }
    } catch (err: unknown) {
      console.error("Error fetching published diaries by emp_code:", (err as Error).message);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const getMockAssignedClasses = (): AssignedClass[] => [
    { class_grade: 10, section: "A", subject: "Mathematics" },
    { class_grade: 10, section: "B", subject: "Mathematics" },
    { class_grade: 9, section: "A", subject: "Additional Mathematics" },
  ];

  useEffect(() => {
    fetchTeacherTimetable();
    fetchPublishedDiaries();
  }, [fetchTeacherTimetable, fetchPublishedDiaries]);

  const handleDateChange = (newDate: string) => {
    setDate(newDate);
    const d = new Date(newDate);
    const options: Intl.DateTimeFormatOptions = { weekday: 'long' };
    setDay(d.toLocaleDateString('en-US', options));
  };

  const handleSubmitDiary = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage("");
    setErrorMessage("");

    if (!title.trim() || !description.trim()) {
      setErrorMessage("Please fill in all required fields (Title & Description).");
      return;
    }

    if (assignedClasses.length === 0) {
      setErrorMessage("No classes assigned to you to send diary.");
      return;
    }

    const currentAssignment = assignedClasses[selectedClassIndex];
    const loggedInTeacherName = getActiveTeacherName();
    const loggedInEmpCode = getActiveEmpCode();

    try {
      setIsSubmitting(true);

      // Inserting diary with emp_code and teacher_name
      const { error } = await supabase.from("student_diaries").insert([
        {
          date: date,
          day: day,
          subject: currentAssignment.subject,
          title: title.trim(),
          description: description.trim(),
          teacher_name: loggedInTeacherName,
          emp_code: loggedInEmpCode,
          grade: `${currentAssignment.class_grade}th`,
          section: currentAssignment.section,
        },
      ]);

      if (error) throw error;

      setSuccessMessage(`Diary successfully published by ${loggedInTeacherName} (${loggedInEmpCode}) for Class ${currentAssignment.class_grade} - Section ${currentAssignment.section} (${currentAssignment.subject})!`);
      setTitle("");
      setDescription("");
      
      // Refresh history table instantly using emp_code
      fetchPublishedDiaries();
    } catch (err: unknown) {
      setErrorMessage("Failed to upload diary: " + (err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn pb-16 w-full px-4 sm:px-6 lg:px-8">
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      <PageHeader
        eyebrow="Teacher Portal"
        title="Upload & Manage Class Diaries"
        description="Broadcast daily homework assignments to your assigned classes and review upload history."
      />

      {successMessage && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800 shadow-sm animate-fadeIn">
          <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800 shadow-sm animate-fadeIn">
          <AlertCircle size={18} className="text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Upload Form Card */}
      <Card className="border border-slate-200/80 p-6 shadow-sm w-full">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-[#0f766e]" />
            <span>New Diary Entry Form</span>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Publishing as: <strong className="text-[#0f766e]">{getActiveTeacherName()} ({getActiveEmpCode()})</strong>
          </span>
        </h3>

        {loadingTimetable ? (
          <div className="flex flex-col items-center justify-center py-10 text-slate-400">
            <div className="size-8 rounded-full border-2 border-[#0f766e] border-t-transparent animate-spin mb-3"></div>
            <p className="text-xs font-medium">Fetching your assigned timetable from school records...</p>
          </div>
        ) : assignedClasses.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-xs text-slate-500">No classes found assigned to your profile in the timetable.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmitDiary} className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Select Assigned Class & Subject *
              </label>
              <select
                value={selectedClassIndex}
                onChange={(e) => setSelectedClassIndex(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0f766e] focus:bg-white focus:ring-1 focus:ring-[#0f766e] transition cursor-pointer"
              >
                {assignedClasses.map((item, idx) => (
                  <option key={idx} value={idx}>
                    Class {item.class_grade} - Section {item.section} ({item.subject})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Diary Date *
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#0f766e] focus:bg-white focus:ring-1 focus:ring-[#0f766e] transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Day of the Week
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-bold text-[#0f766e]">
                  <Sparkles size={15} />
                  <span>{day}</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Topic / Diary Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Exercise 4.2 Quadratic Equations Homework"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#0f766e] focus:bg-white focus:ring-1 focus:ring-[#0f766e] transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Detailed Instructions & Homework Notes *
              </label>
              <textarea
                required
                rows={4}
                placeholder="Write complete assignment details, exercise numbers, or study instructions for students..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm font-medium text-slate-800 outline-none focus:border-[#0f766e] focus:bg-white focus:ring-1 focus:ring-[#0f766e] transition"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f766e] px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-[#115e59] active:scale-95 transition cursor-pointer disabled:opacity-50"
              >
                <Send size={15} />
                <span>{isSubmitting ? "Publishing..." : "Publish Diary to Class"}</span>
              </button>
            </div>
          </form>
        )}
      </Card>

      {/* Published Diaries History Table */}
      <Card className="overflow-hidden border border-slate-200/80 p-0 shadow-sm w-full">
        <div className="border-b border-slate-100 bg-white px-6 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-800">Published Diaries History</h3>
            <p className="mt-0.5 text-xs text-slate-500">List of all class diaries uploaded by you ({getActiveTeacherName()}).</p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-[#0f766e] border border-teal-100">
            {publishedDiaries.length} Total Uploaded
          </span>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-sm text-slate-600 table-fixed">
            <thead className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5 w-32">Date / Day</th>
                <th className="px-6 py-3.5 w-36">Class & Section</th>
                <th className="px-6 py-3.5 w-40">Subject</th>
                <th className="px-6 py-3.5 w-64">Topic / Title</th>
                <th className="px-6 py-3.5">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white text-xs">
              {loadingHistory ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    Loading your published diaries history...
                  </td>
                </tr>
              ) : publishedDiaries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400 italic">
                    You haven't published any class diaries yet.
                  </td>
                </tr>
              ) : (
                publishedDiaries.map((diary) => (
                  <tr key={diary.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap font-medium text-slate-800">
                      <div>{diary.date}</div>
                      <div className="text-[10px] text-teal-700 font-bold">{diary.day}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold text-slate-700">
                        {diary.grade} - {diary.section}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Pill tone="teal">{diary.subject}</Pill>
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-900 truncate" title={diary.title}>
                      {diary.title}
                    </td>
                    <td className="px-6 py-4 text-slate-500 truncate" title={diary.description}>
                      {diary.description}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}