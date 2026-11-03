/**
 * -----------------------------------------------------------------------------
 * IMPORTS & SINGLETON SUPABASE CLIENT START
 * -----------------------------------------------------------------------------
 */
"use client";

import { useState, useMemo, useEffect, useCallback, use } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  GraduationCap,
  Users,
  Calendar,
  BookOpen,
  Receipt,
  Edit3,
  Settings,
  Plus,
  ArrowLeft,
  X,
  Lock,
  Unlock,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Sliders,
  DollarSign,
  ChevronDown,
  Trash2,
  Loader2,
} from "lucide-react";
import { Badge, Panel } from "@/components/portal/ui";
import {supabase} from "@/lib/supabase";
/**
 * -----------------------------------------------------------------------------
 * IMPORTS & SINGLETON SUPABASE CLIENT END
 * -----------------------------------------------------------------------------
 */

/**
 * -----------------------------------------------------------------------------
 * INTERFACES & DEFAULT DATA START
 * -----------------------------------------------------------------------------
 */
interface StudentRosterItem {
  id: string;
  rollNo: string;
  name: string;
  fatherName: string;
  phone: string;
  dob: string;
  section: string;
  status: "Active" | "Suspended" | "Withdrawn" | "Medical Leave";
  attendanceToday: "Present" | "Absent" | "Late" | "Half-day" | "Excused Leave";
  subjectMarks: Record<string, string | number>; // 🟢 Ab string ("A") aur number dono allow hain
  graceMarks: number;
  feeDue: number;
  concessionType: string;
}

interface IncidentLog {
  id: string;
  studentName: string;
  rollNo: string;
  date: string;
  severity: "Low" | "Medium" | "Critical";
  description: string;
  penalty: string;
  status: "Open" | "Resolved";
}

interface SubjectMapping {
  id: string;
  class_id?: string;
  name: string;
  code: string;
  type: "Compulsory" | "Elective";
  teacher: string;
  coTeacher: string;
  weeklyQuota: number;
}

interface TimetableSlot {
  id: string;
  day: string;
  period: number;
  time: string;
  subject: string;
  teacher: string;
  room: string;
  isProxy?: boolean;
}

interface TeacherItem {
  id: string;
  emp_code: string;
  full_name: string;
  specialization?: string | null;
  assigned_department?: string | null;
}

type TabKey = "roster" | "attendance" | "academics" | "exams" | "fees" | "master-edit";

const DEFAULT_CLASS_SUBJECTS: Record<number, Omit<SubjectMapping, "id">[]> = {
  1: [
    { name: "English", code: "ENG-1", type: "Compulsory", teacher: "Ayesha Khan", coTeacher: "None", weeklyQuota: 6 },
    { name: "Urdu", code: "URD-1", type: "Compulsory", teacher: "Fatima Noor", coTeacher: "None", weeklyQuota: 6 },
    { name: "Mathematics", code: "MTH-1", type: "Compulsory", teacher: "Sadia Ali", coTeacher: "None", weeklyQuota: 6 },
    { name: "General Knowledge", code: "GK-1", type: "Compulsory", teacher: "Sana Ahmed", coTeacher: "None", weeklyQuota: 4 },
    { name: "Islamiyat / Nazra", code: "ISL-1", type: "Compulsory", teacher: "Hafiz Bilal", coTeacher: "None", weeklyQuota: 4 },
  ],
  2: [
    { name: "English", code: "ENG-2", type: "Compulsory", teacher: "Ayesha Khan", coTeacher: "None", weeklyQuota: 6 },
    { name: "Urdu", code: "URD-2", type: "Compulsory", teacher: "Fatima Noor", coTeacher: "None", weeklyQuota: 6 },
    { name: "Mathematics", code: "MTH-2", type: "Compulsory", teacher: "Sadia Ali", coTeacher: "None", weeklyQuota: 6 },
    { name: "General Knowledge", code: "GK-2", type: "Compulsory", teacher: "Sana Ahmed", coTeacher: "None", weeklyQuota: 4 },
    { name: "Islamiyat / Nazra", code: "ISL-2", type: "Compulsory", teacher: "Hafiz Bilal", coTeacher: "None", weeklyQuota: 4 },
  ],
  3: [
    { name: "English", code: "ENG-3", type: "Compulsory", teacher: "Hina Tariq", coTeacher: "None", weeklyQuota: 6 },
    { name: "Urdu", code: "URD-3", type: "Compulsory", teacher: "Noreen Shah", coTeacher: "None", weeklyQuota: 6 },
    { name: "Mathematics", code: "MTH-3", type: "Compulsory", teacher: "Tariq Mehmood", coTeacher: "None", weeklyQuota: 6 },
    { name: "General Science", code: "SCI-3", type: "Compulsory", teacher: "Zubair Hashmi", coTeacher: "None", weeklyQuota: 5 },
    { name: "Social Studies", code: "SST-3", type: "Compulsory", teacher: "Amna Rehman", coTeacher: "None", weeklyQuota: 4 },
    { name: "Islamiyat", code: "ISL-3", type: "Compulsory", teacher: "Qari Usman", coTeacher: "None", weeklyQuota: 4 },
  ],
  4: [
    { name: "English", code: "ENG-4", type: "Compulsory", teacher: "Hina Tariq", coTeacher: "None", weeklyQuota: 6 },
    { name: "Urdu", code: "URD-4", type: "Compulsory", teacher: "Noreen Shah", coTeacher: "None", weeklyQuota: 6 },
    { name: "Mathematics", code: "MTH-4", type: "Compulsory", teacher: "Tariq Mehmood", coTeacher: "None", weeklyQuota: 6 },
    { name: "General Science", code: "SCI-4", type: "Compulsory", teacher: "Zubair Hashmi", coTeacher: "None", weeklyQuota: 5 },
    { name: "Social Studies", code: "SST-4", type: "Compulsory", teacher: "Amna Rehman", coTeacher: "None", weeklyQuota: 4 },
    { name: "Islamiyat", code: "ISL-4", type: "Compulsory", teacher: "Qari Usman", coTeacher: "None", weeklyQuota: 4 },
  ],
  5: [
    { name: "English", code: "ENG-5", type: "Compulsory", teacher: "Sana Ahmed", coTeacher: "None", weeklyQuota: 6 },
    { name: "Urdu", code: "URD-5", type: "Compulsory", teacher: "Noreen Shah", coTeacher: "None", weeklyQuota: 6 },
    { name: "Mathematics", code: "MTH-5", type: "Compulsory", teacher: "Muhammad Rizwan", coTeacher: "None", weeklyQuota: 6 },
    { name: "General Science", code: "SCI-5", type: "Compulsory", teacher: "Usman Raza", coTeacher: "None", weeklyQuota: 5 },
    { name: "Social Studies", code: "SST-5", type: "Compulsory", teacher: "Kashif Latif", coTeacher: "None", weeklyQuota: 4 },
    { name: "Islamiyat", code: "ISL-5", type: "Compulsory", teacher: "Qari Usman", coTeacher: "None", weeklyQuota: 4 },
    { name: "Computer Studies", code: "CMP-5", type: "Elective", teacher: "Farhan Ali", coTeacher: "None", weeklyQuota: 3 },
  ],
  6: [
    { name: "English", code: "ENG-6", type: "Compulsory", teacher: "Sana Ahmed", coTeacher: "None", weeklyQuota: 6 },
    { name: "Urdu", code: "URD-6", type: "Compulsory", teacher: "Rehana Kausar", coTeacher: "None", weeklyQuota: 6 },
    { name: "Mathematics", code: "MTH-6", type: "Compulsory", teacher: "Muhammad Rizwan", coTeacher: "None", weeklyQuota: 6 },
    { name: "General Science", code: "SCI-6", type: "Compulsory", teacher: "Usman Raza", coTeacher: "None", weeklyQuota: 5 },
    { name: "History & Geography", code: "HG-6", type: "Compulsory", teacher: "Kashif Latif", coTeacher: "None", weeklyQuota: 4 },
    { name: "Islamiyat", code: "ISL-6", type: "Compulsory", teacher: "Hafiz Zubair", coTeacher: "None", weeklyQuota: 4 },
    { name: "Computer Studies", code: "CMP-6", type: "Elective", teacher: "Farhan Ali", coTeacher: "Asif Khan", weeklyQuota: 3 },
  ],
  7: [
    { name: "English", code: "ENG-7", type: "Compulsory", teacher: "Sana Ahmed", coTeacher: "None", weeklyQuota: 6 },
    { name: "Urdu", code: "URD-7", type: "Compulsory", teacher: "Rehana Kausar", coTeacher: "None", weeklyQuota: 6 },
    { name: "Mathematics", code: "MTH-7", type: "Compulsory", teacher: "Muhammad Rizwan", coTeacher: "Mariam Iqbal", weeklyQuota: 6 },
    { name: "General Science", code: "SCI-7", type: "Compulsory", teacher: "Usman Raza", coTeacher: "None", weeklyQuota: 5 },
    { name: "History & Geography", code: "HG-7", type: "Compulsory", teacher: "Kashif Latif", coTeacher: "None", weeklyQuota: 4 },
    { name: "Islamiyat", code: "ISL-7", type: "Compulsory", teacher: "Hafiz Zubair", coTeacher: "None", weeklyQuota: 4 },
    { name: "Computer Studies", code: "CMP-7", type: "Elective", teacher: "Farhan Ali", coTeacher: "Asif Khan", weeklyQuota: 3 },
  ],
  8: [
    { name: "Mathematics", code: "MTH-8", type: "Compulsory", teacher: "Muhammad Rizwan", coTeacher: "Mariam Iqbal", weeklyQuota: 6 },
    { name: "General Science", code: "SCI-8", type: "Compulsory", teacher: "Usman Raza", coTeacher: "None", weeklyQuota: 5 },
    { name: "English Grammar & Lit", code: "ENG-8", type: "Compulsory", teacher: "Sana Ahmed", coTeacher: "None", weeklyQuota: 6 },
    { name: "Urdu", code: "URD-8", type: "Compulsory", teacher: "Rehana Kausar", coTeacher: "None", weeklyQuota: 5 },
    { name: "Islamiyat", code: "ISL-8", type: "Compulsory", teacher: "Hafiz Zubair", coTeacher: "None", weeklyQuota: 4 },
    { name: "Computer Studies", code: "CMP-8", type: "Elective", teacher: "Farhan Ali", coTeacher: "Asif Khan", weeklyQuota: 3 },
  ],
  9: [
    { name: "English Compulsory", code: "ENG-9", type: "Compulsory", teacher: "Zahid Qureshi", coTeacher: "None", weeklyQuota: 6 },
    { name: "Urdu Compulsory", code: "URD-9", type: "Compulsory", teacher: "Rehana Kausar", coTeacher: "None", weeklyQuota: 6 },
    { name: "Islamiyat Compulsory", code: "ISL-9", type: "Compulsory", teacher: "Hafiz Zubair", coTeacher: "None", weeklyQuota: 4 },
    { name: "Mathematics", code: "MTH-9", type: "Compulsory", teacher: "Muhammad Rizwan", coTeacher: "Mariam Iqbal", weeklyQuota: 6 },
    { name: "Physics", code: "PHY-9", type: "Compulsory", teacher: "Dr. Kamran Malik", coTeacher: "None", weeklyQuota: 5 },
    { name: "Chemistry", code: "CHM-9", type: "Compulsory", teacher: "Dr. Naila Anum", coTeacher: "None", weeklyQuota: 5 },
    { name: "Biology / Computer Science", code: "BIO-9", type: "Elective", teacher: "Farhan Ali", coTeacher: "Zubair Hashmi", weeklyQuota: 5 },
  ],
  10: [
    { name: "English Compulsory", code: "ENG-10", type: "Compulsory", teacher: "Zahid Qureshi", coTeacher: "None", weeklyQuota: 6 },
    { name: "Urdu Compulsory", code: "URD-10", type: "Compulsory", teacher: "Rehana Kausar", coTeacher: "None", weeklyQuota: 6 },
    { name: "Pakistan Studies", code: "PST-10", type: "Compulsory", teacher: "Kashif Latif", coTeacher: "None", weeklyQuota: 4 },
    { name: "Mathematics", code: "MTH-10", type: "Compulsory", teacher: "Muhammad Rizwan", coTeacher: "Mariam Iqbal", weeklyQuota: 6 },
    { name: "Physics", code: "PHY-10", type: "Compulsory", teacher: "Dr. Kamran Malik", coTeacher: "None", weeklyQuota: 5 },
    { name: "Chemistry", code: "CHM-10", type: "Compulsory", teacher: "Dr. Naila Anum", coTeacher: "None", weeklyQuota: 5 },
    { name: "Biology / Computer Science", code: "BIO-10", type: "Elective", teacher: "Farhan Ali", coTeacher: "Zubair Hashmi", weeklyQuota: 5 },
  ],
};

function getTodayFormattedDate() {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date());
}
/**
 * -----------------------------------------------------------------------------
 * INTERFACES & DEFAULT DATA END
 * -----------------------------------------------------------------------------
 */

export default function ClassDetailsPage({
  params,
}: {
  params: Promise<{ id: string }> | { id: string };
}) {
  const resolvedParams = params instanceof Promise || ("then" in params) ? use(params as Promise<{ id: string }>) : params;
  const rawId = resolvedParams?.id || "8";

  const searchParams = useSearchParams();
  const querySection = searchParams?.get("section");

  const [activeTab, setActiveTab] = useState<
    "roster" | "attendance" | "academics" | "exams" | "fees" | "master-edit"
  >("roster");

  const parsedClassNum = parseInt(rawId.replace(/[^0-9]/g, ""), 10) || 8;
  const initialClassNum = parsedClassNum >= 1 && parsedClassNum <= 10 ? parsedClassNum : 8;
  const classKey = String(initialClassNum);

  const formattedTitle = rawId
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const [classSettings, setClassSettings] = useState({
    id: rawId || `CLS-${initialClassNum}`,
    name: formattedTitle,
    wing: initialClassNum <= 5 ? "Primary" : initialClassNum <= 8 ? "Middle" : "Secondary",
    campus: "Main Campus",
    session: "2026–2027",
    capacity: 80,
    room: "Room 204 (Wing B)",
    leadIncharge: "Muhammad Rizwan",
    sections: [
      { id: "SEC-A", label: "A", capacity: 40, incharge: "Mariam Iqbal", active: true },
      { id: "SEC-B", label: "B", capacity: 40, incharge: "Usman Raza", active: true },
    ],
  });

  const [selectedSectionFilter, setSelectedSectionFilter] = useState<string>("All");

const [examSettings, setExamSettings] = useState({
    title: "Midterm Examinations 2026",
    weightage: "30% Monthly Tests + 70% Terminal Exam",
    passingPercentage: 40,
    isPublished: false,
  });
  useEffect(() => {
    if (querySection) {
      const cleanSec = querySection.replace(/Section\s*/i, "").trim();
      setSelectedSectionFilter(cleanSec);
    }
  }, [querySection]);

  const [showClassSettingsModal, setShowClassSettingsModal] = useState<boolean>(false);
  const [showAddSectionModal, setShowAddSectionModal] = useState<boolean>(false);
  const [newSectionLabel, setNewSectionLabel] = useState("");
  const [newSectionIncharge, setNewSectionIncharge] = useState("");

  const [teachersList, setTeachersList] = useState<TeacherItem[]>([]);
  const [isTeachersLoading, setIsTeachersLoading] = useState<boolean>(true);

  const fetchTeachersFromDB = useCallback(async () => {
    setIsTeachersLoading(true);
    try {
      
      const { data, error } = await supabase
        .from("teachers")
        .select("id, emp_code, full_name, specialization, assigned_department")
        .order("full_name", { ascending: true });

      if (error) throw error;

      if (data && data.length > 0) {
        setTeachersList(data);
      } else {
        setTeachersList([
          { id: "1", emp_code: "EMP-101", full_name: "Muhammad Rizwan", specialization: "Mathematics", assigned_department: "Science" },
          { id: "2", emp_code: "EMP-102", full_name: "Usman Raza", specialization: "Physics", assigned_department: "Science" },
          { id: "3", emp_code: "EMP-103", full_name: "Sana Ahmed", specialization: "English Linguistics", assigned_department: "Languages" },
          { id: "4", emp_code: "EMP-104", full_name: "Mariam Iqbal", specialization: "Mathematics", assigned_department: "Academics" },
          { id: "5", emp_code: "EMP-105", full_name: "Farhan Ali", specialization: "Computer Science", assigned_department: "IT" },
        ]);
      }
    } catch (err) {
      setTeachersList([
        { id: "1", emp_code: "EMP-101", full_name: "Muhammad Rizwan", specialization: "Mathematics", assigned_department: "Science" },
        { id: "2", emp_code: "EMP-102", full_name: "Usman Raza", specialization: "Physics", assigned_department: "Science" },
        { id: "3", emp_code: "EMP-103", full_name: "Sana Ahmed", specialization: "English Linguistics", assigned_department: "Languages" },
        { id: "4", emp_code: "EMP-104", full_name: "Mariam Iqbal", specialization: "Mathematics", assigned_department: "Academics" },
        { id: "5", emp_code: "EMP-105", full_name: "Farhan Ali", specialization: "Computer Science", assigned_department: "IT" },
      ]);
    } finally {
      setIsTeachersLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTeachersFromDB();
  }, [fetchTeachersFromDB]);

  const [subjects, setSubjects] = useState<SubjectMapping[]>([]);
  const [isSubjectsLoading, setIsSubjectsLoading] = useState<boolean>(true);
  const [isSavingSubject, setIsSavingSubject] = useState<boolean>(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectMapping | null>(null);

  const fetchSubjectsFromDB = useCallback(async () => {
    setIsSubjectsLoading(true);
    try {
      const { data, error } = await supabase
        .from("subjects")
        .select("*")
        .eq("class_id", classKey)
        .order("created_at", { ascending: true });

      if (error) throw error;

    if (data && data.length > 0) {
  setSubjects(
    data.map((d: {
      id: string;
      class_id?: string;
      name: string;
      code: string;
      type: "Compulsory" | "Elective";
      teacher?: string | null;
      co_teacher?: string | null;
      weekly_quota?: number | null;
    }) => ({
      id: d.id,
      class_id: d.class_id,
      name: d.name,
      code: d.code,
      type: d.type,
      teacher: d.teacher || "",
      coTeacher: d.co_teacher || "None",
      weeklyQuota: d.weekly_quota || 5,
    }))
  );
} else {
        const defaults = DEFAULT_CLASS_SUBJECTS[initialClassNum] || DEFAULT_CLASS_SUBJECTS[8];
        const rowsToInsert = defaults.map((d) => ({
          class_id: classKey,
          name: d.name,
          code: d.code,
          type: d.type,
          teacher: d.teacher,
          co_teacher: d.coTeacher,
          weekly_quota: d.weeklyQuota,
        }));

        const { data: inserted, error: insertErr } = await supabase
          .from("subjects")
          .insert(rowsToInsert)
          .select();

        if (inserted && !insertErr) {
          setSubjects(
            inserted.map((d: {
              id: string;
              class_id?: string;
              name: string;
              code: string;
              type: "Compulsory" | "Elective";
              teacher?: string | null;
              co_teacher?: string | null;
              weekly_quota?: number | null;
            }) => ({
              id: d.id,
              class_id: d.class_id,
              name: d.name,
              code: d.code,
              type: d.type,
              teacher: d.teacher || "",
              coTeacher: d.co_teacher || "None",
              weeklyQuota: d.weekly_quota || 5,
            }))
          );
        } else {
          setSubjects(
            defaults.map((item, idx) => ({
              ...item,
              id: `SUB-${idx + 1}`,
              class_id: classKey,
            }))
          );
        }
      }
    } catch (err) {
      const defaults = DEFAULT_CLASS_SUBJECTS[initialClassNum] || DEFAULT_CLASS_SUBJECTS[8];
      setSubjects(
        defaults.map((item, idx) => ({
          ...item,
          id: `SUB-${idx + 1}`,
          class_id: classKey,
        }))
      );
    } finally {
      setIsSubjectsLoading(false);
    }
  }, [classKey, initialClassNum]);

  useEffect(() => {
    fetchSubjectsFromDB();
  }, [fetchSubjectsFromDB]);

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject) return;

    setIsSavingSubject(true);
    const isExisting = subjects.some((s) => s.id === editingSubject.id);

    try {
      if (isExisting) {
        const { error } = await supabase
          .from("subjects")
          .update({
            name: editingSubject.name,
            code: editingSubject.code,
            type: editingSubject.type,
            teacher: editingSubject.teacher,
            co_teacher: editingSubject.coTeacher,
            weekly_quota: editingSubject.weeklyQuota,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingSubject.id);

        if (error) throw error;

        setSubjects((prev) =>
          prev.map((s) => (s.id === editingSubject.id ? editingSubject : s))
        );
      } else {
        const newPayload = {
          class_id: classKey,
          name: editingSubject.name,
          code: editingSubject.code || `${editingSubject.name.substring(0, 3).toUpperCase()}-${classKey}`,
          type: editingSubject.type,
          teacher: editingSubject.teacher || "",
          co_teacher: editingSubject.coTeacher || "None",
          weekly_quota: editingSubject.weeklyQuota || 5,
        };

        const { data, error } = await supabase
          .from("subjects")
          .insert([newPayload])
          .select()
          .single();

        if (error) throw error;

        const createdItem: SubjectMapping = {
          id: data.id,
          class_id: data.class_id,
          name: data.name,
          code: data.code,
          type: data.type,
          teacher: data.teacher,
          coTeacher: data.co_teacher,
          weeklyQuota: data.weekly_quota,
        };

        setSubjects((prev) => [...prev, createdItem]);
      }

      setEditingSubject(null);
      setShowSubjectModal(false);
    } catch (err: unknown) {
      const errorObj = err as Error;
      alert(`Error saving subject to Supabase: ${errorObj.message || errorObj}`);
    } finally {
      setIsSavingSubject(false);
    }
  };

  const handleDeleteSubject = async (id: string) => {
    if (!confirm("Are you sure you want to remove this assigned subject from Supabase?")) return;

    try {
      const { error } = await supabase.from("subjects").delete().eq("id", id);
      if (error) throw error;

      setSubjects((prev) => prev.filter((s) => s.id !== id));
    } catch (err: unknown) {
      const errorObj = err as Error;
      alert(`Error deleting subject: ${errorObj.message || errorObj}`);
    }
  };

  const handleLoadClassCurriculum = async (targetClassNum: number) => {
    if (
      !confirm(
        `Overwrite current subjects with Class ${targetClassNum} curriculum template in database?`
      )
    )
      return;

    setIsSubjectsLoading(true);
    try {
      await supabase.from("subjects").delete().eq("class_id", classKey);

      const template = DEFAULT_CLASS_SUBJECTS[targetClassNum];
      if (template) {
        const rows = template.map((d) => ({
          class_id: classKey,
          name: d.name,
          code: d.code,
          type: d.type,
          teacher: d.teacher,
          co_teacher: d.coTeacher,
          weekly_quota: d.weeklyQuota,
        }));

        const { data, error } = await supabase.from("subjects").insert(rows).select();
        if (error) throw error;

        if (data) {
          setSubjects(
          data.map((d: { id: string; class_id: string; name: string; code: string; type: "Compulsory" | "Elective"; teacher: string; co_teacher: string; weekly_quota: number }) => ({
  id: d.id,
  class_id: d.class_id,
  name: d.name,
  code: d.code,
  type: d.type,
  teacher: d.teacher || "",
  coTeacher: d.co_teacher || "None",
  weeklyQuota: d.weekly_quota || 5,
}))
          );
        }
      }
    } catch (err: unknown) {
  const errorObj = err as Error;
  alert(`Error saving subject to Supabase: ${errorObj.message || errorObj}`);
    } finally {
      setIsSubjectsLoading(false);
    }
  };

  const [students, setStudents] = useState<StudentRosterItem[]>([]);
  const [isStudentsLoading, setIsStudentsLoading] = useState(true);
  const [editingStudent, setEditingStudent] = useState<StudentRosterItem | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [attendanceDate, setAttendanceDate] = useState<string>(getTodayFormattedDate());
  const [isAttendanceLocked, setIsAttendanceLocked] = useState<boolean>(true);


  const [incidents, setIncidents] = useState<IncidentLog[]>([
    {
      id: "INC-901",
      studentName: "Hamza Farooq",
      rollNo: "8-B-01",
      date: "2026-10-06",
      severity: "Critical",
      description: "Damage to Science Lab apparatus during practical.",
      penalty: "1-Week Suspension & Fine Rs. 2,000",
      status: "Open",
    },
    {
      id: "INC-889",
      studentName: "Ahmed Bilal",
      rollNo: "8-A-01",
      date: "2026-09-28",
      severity: "Low",
      description: "Incomplete uniform & late assembly arrival.",
      penalty: "Verbal Warning Issued",
      status: "Resolved",
    },
  ]);
  const [editingIncident, setEditingIncident] = useState<IncidentLog | null>(null);

const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [isSavingMarks, setIsSavingMarks] = useState(false);
  const [isUpdatingStudent, setIsUpdatingStudent] = useState(false);

  const [isPublishing, setIsPublishing] = useState(false);

  const handleTogglePublishStatus = async () => {
    setIsPublishing(true);
    const newPublishState = !examSettings.isPublished;
    const newDbStatus = newPublishState ? "Published" : "Draft";
    const activeSection = selectedSectionFilter !== "All" ? selectedSectionFilter : "A";

    try {
      // Update all assignments for this class, section, and exam term
      const { error } = await supabase
        .from("exam_grading_assignments")
        .update({ status: newDbStatus })
        .eq("grade", initialClassNum)
        .eq("section", activeSection)
        .eq("exam_title", examSettings.title);

      if (error) throw error;

      setExamSettings({ ...examSettings, isPublished: newPublishState });
      alert(`Exam results are now ${newPublishState ? "Published to Parents" : "Hidden (Draft Mode)"}.`);
    } catch (error: unknown) {
      const errorObj = error as Error;
      console.error("Failed to update publish status:", errorObj.message);
      alert("Status update failed. Pehle marks save karein taake assignment create ho sake.");
    } finally {
      setIsPublishing(false);
    }
  };


const fetchStudentsFromDB = useCallback(async () => {
    setIsStudentsLoading(true);
    try {
   

      // 1. Fetch students
      const { data: studentsData, error: studentsErr } = await supabase
        .from("students")
        .select("*")
        .or(`grade.ilike.%${initialClassNum}%,grade.ilike.%${classSettings.name}%`)
        .order("roll_no", { ascending: true });

      if (studentsErr) throw studentsErr;

      // 2. Fetch attendance
      const { data: attendanceData } = await supabase
        .from("student_attendance")
        .select("student_id, status")
        .eq("attendance_date", attendanceDate);

      // 3. Fetch marks EXACTLY matching the trimmed title
      const { data: marksData, error: marksErr } = await supabase
        .from("student_exam_marks")
        .select("student_id, roll_number, marks_data, grace_marks, exam_title")
        .eq("exam_title", examSettings.title.trim());
        
      if (marksErr) {
        console.error("❌ [3] Error fetching marks from Supabase:", marksErr);
      } else {
        if (marksData?.length === 0) {
           console.warn("⚠️ ALARM: 0 marks found! Teacher ne shayad kisi aur Exam Title se save kiye hain.");
        }
      }

      
     if (studentsData) {
  const mappedStudents: StudentRosterItem[] = studentsData.map((d: {
    id: string;
    roll_no?: string;
    name?: string;
    full_name?: string;
    father_name?: string;
    primary_mobile?: string;
    dob?: string;
    section?: string;
    status?: "Active" | "Suspended" | "Withdrawn" | "Medical Leave";
    monthly_fee?: number;
  }) => {
    const att = attendanceData?.find((a: { student_id: string; status: string }) => String(a.student_id) === String(d.id));
          // 🔥 BULLETPROOF MATCHING: Match by ID OR Roll Number
         const studentResult = marksData?.find((m: { student_id: string; roll_number: string; marks_data: Record<string, { obtained_marks?: number; is_absent?: boolean }> }) => 
      String(m.student_id) === String(d.id) || 
      String(m.student_id) === String(d.roll_no) ||
      String(m.roll_number) === String(d.roll_no)
    );
          
          

          const extractedMarks: Record<string, string | number> = {};
          // Purana wala Object.entries wala block replace karein is se:

if (studentResult?.marks_data) {
  Object.entries(studentResult.marks_data).forEach(([subjName, subjData]) => {
    const cleanSubjName = subjName.trim();
    
    // 🔥 Yahan subjData ko type cast kar dein taake TypeScript error khatam ho jaye
    const dataObj = subjData as { obtained_marks?: number | string; is_absent?: boolean };

    if (dataObj?.is_absent === true) {
        extractedMarks[cleanSubjName] = "A";
    } else if (dataObj?.obtained_marks !== null && dataObj?.obtained_marks !== undefined && dataObj?.obtained_marks !== "") {
        extractedMarks[cleanSubjName] = Number(dataObj.obtained_marks);
    } else {
        extractedMarks[cleanSubjName] = 0; 
    }
  });
}

          return {
            id: d.id,
            rollNo: d.roll_no || "N/A",
            name: d.name || d.full_name || "Unknown",
            fatherName: d.father_name || "Unknown",
            phone: d.primary_mobile || "N/A",
            dob: d.dob || "N/A",
            section: d.section || "A",
            status: d.status || "Active",
            attendanceToday: att?.status || "Absent",
            subjectMarks: extractedMarks, 
            graceMarks: studentResult?.grace_marks || 0,
            feeDue: d.monthly_fee || 0,
            concessionType: "None",
          };
        });
        
        setStudents(mappedStudents);
      }
    } catch (error: unknown) {
      const errorObj = error as Error;
      console.error("❌ CRITICAL ERROR in fetchStudentsFromDB:", errorObj);
      alert(`Error loading data: ${errorObj.message}`);
    } finally {
      setIsStudentsLoading(false);
    }
  }, [classSettings.name, initialClassNum, attendanceDate, examSettings.title]);

  useEffect(() => {
    fetchStudentsFromDB();
  }, [fetchStudentsFromDB]);

// 2. Fetch Timetable AND Derive Subjects Automatically
const fetchTimetableFromDB = useCallback(async () => {
    setIsSubjectsLoading(true); // Subjects ka loader on karein
    try {
      // Agar "All" selected hai, to by default "A" section ka timetable layein warna selected ka
      const activeSection = selectedSectionFilter !== "All" ? selectedSectionFilter : "A";
      
      const { data, error } = await supabase
        .from("school_timetables")
        .select("*")
        .eq("class_grade", initialClassNum)
        .eq("section", activeSection)
        .order("day_name", { ascending: true })
        .order("period_number", { ascending: true });

      if (error) throw error;

      if (data) {
        // 1. Timetable State Update
        const formattedTimetable = data.map((d) => ({
          id: d.id,
          day: d.day_name,
          period: d.period_number,
          time: d.time_range || "N/A",
          subject: d.subject,
          teacher: d.teacher_name,
          room: d.room || "N/A",
          isProxy: false
        }));
        setTimetable(formattedTimetable);

        // 2. Extract Unique Subjects & Teachers from Timetable Data
        const uniqueSubjectsMap = new Map();
        data.forEach(item => {
          if (item.subject) {
            if (!uniqueSubjectsMap.has(item.subject)) {
              uniqueSubjectsMap.set(item.subject, {
                id: item.subject, // Using subject name as ID for Marks saving
                class_id: classKey,
                name: item.subject,
                code: item.subject.substring(0, 3).toUpperCase(),
                type: "Compulsory", // Defaulting to Compulsory
                teacher: item.teacher_name || "Not Assigned",
                coTeacher: "None",
                weeklyQuota: 1 // Start with 1 period
              });
            } else {
               // Increase weekly quota count for every period found
               const existing = uniqueSubjectsMap.get(item.subject);
               existing.weeklyQuota += 1;
            }
          }
        });
        
        setSubjects(Array.from(uniqueSubjectsMap.values()));
      } else {
        setTimetable([]);
        setSubjects([]);
      }

      // 3. Fetch Exam Publish Status from Database (NEW)
      const { data: assignData, error: assignError } = await supabase
        .from("exam_grading_assignments")
        .select("status")
        .eq("grade", initialClassNum)
        .eq("section", activeSection)
        .eq("exam_title", examSettings.title)
        .limit(1)
        .maybeSingle(); // maybeSingle use kiya taake record na hone par error throw na ho

      if (assignData) {
        setExamSettings(prev => ({ 
          ...prev, 
          isPublished: assignData.status === "Published" 
        }));
      }

    } catch (error: unknown) {
      const errorObj = error as Error;
      console.error("Timetable & Subjects fetch error:", errorObj.message);
    } finally {
      setIsSubjectsLoading(false);
    }
  }, [initialClassNum, selectedSectionFilter, classKey, examSettings.title]); // Added examSettings.title dependency
  useEffect(() => {
    fetchTimetableFromDB();
  }, [fetchTimetableFromDB]);


  const [editingTimetableSlot, setEditingTimetableSlot] = useState<TimetableSlot | null>(null);
 const [timetableConflictData, setTimetableConflictData] = useState<{
  conflictingRecord: {
    class_grade: number | string;
    section: string;
    day_name: string;
    period_number: number;
    teacher_name?: string;
    room?: string;
  };
  pendingUpdate: TimetableSlot;
  conflictType: "Teacher" | "Room";
} | null>(null);

 

  const [feeStructure, setFeeStructure] = useState({
    tuitionFee: 8500,
    labCharges: 1200,
    computerFee: 800,
    dueDayOfMonth: 10,
    perDayLateFine: 50,
  });

  const displayedStudents = useMemo(() => {
    if (selectedSectionFilter === "All") return students;
    return students.filter((s) => s.section.toUpperCase() === selectedSectionFilter.toUpperCase());
  }, [students, selectedSectionFilter]);

const handleBulkStatusChange = async (newStatus: "Active" | "Suspended" | "Withdrawn" | "Medical Leave") => {
    if (selectedStudentIds.length === 0) return;
    try {
      const { error } = await supabase.from("students").update({ status: newStatus }).in("id", selectedStudentIds);
      if (error) throw error;
      setStudents((prev) => prev.map((s) => (selectedStudentIds.includes(s.id) ? { ...s, status: newStatus } : s)));
      setSelectedStudentIds([]);
    } catch (error: unknown) {
      const errorObj = error as Error;
      console.error("Failed bulk status update:", errorObj.message);
    }
  };

  const handleBulkSectionTransfer = async (targetSection: string) => {
    if (selectedStudentIds.length === 0) return;
    try {
      const { error } = await supabase.from("students").update({ section: targetSection }).in("id", selectedStudentIds);
      if (error) throw error;
      setStudents((prev) => prev.map((s) => (selectedStudentIds.includes(s.id) ? { ...s, section: targetSection } : s)));
      setSelectedStudentIds([]);
    } catch (error: unknown) {
      const errorObj = error as Error;
      console.error("Failed bulk section transfer:", errorObj.message);
    }
  };

  const handleAttendanceChange = async (studentId: string, newStatus: string, studentName: string) => {
    // 1. Optimistic UI Update (Screen par foran status change ho jayega)
    setStudents((prev) =>
    prev.map((item) =>
      item.id === studentId ? { ...item, attendanceToday: newStatus as StudentRosterItem["attendanceToday"] } : item
    )
  );

    // 2. Database Update
    try {
      // Aaj ka din aur time nikalna
      const dateObj = new Date(attendanceDate);
      const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
      const checkInTime = new Date().toLocaleTimeString('en-US', { hour12: false }); 

      const { error } = await supabase
        .from("student_attendance")
        .upsert(
          {
            student_id: studentId,
            student_name: studentName,
            attendance_date: attendanceDate, // Jo date upar select hui hai
            day_name: dayName,
            status: newStatus,
            check_in_time: checkInTime,
          },
          { onConflict: "student_id, attendance_date" } 
          // Note: Supabase me 'student_id' aur 'attendance_date' ki ek Composite Unique key lazmi banayen taake ye overwrite kar sake
        );

      if (error) throw error;
    } catch (err: unknown) {
      const errorObj = err as Error;
      console.error("Attendance Update Error:", errorObj.message);
      alert("Database error: Attendance save nahi hui.");
    }
  };


const handleBulkSaveMarks = async () => {
    setIsSavingMarks(true);
    try {
     const marksPayload: Array<{
  exam_title: string;
  student_id: string;
  roll_number: string;
  student_name: string;
  marks_data: Record<string, { obtained_marks: number; is_absent: boolean }>;
  grace_marks: number;
  total_obtained: number;
  percentage: number;
  is_passed: boolean;
}> = [];

      const maxMarksPerSubject = 100;
      const totalMaxMarks = subjects.length * maxMarksPerSubject;

      displayedStudents.forEach((st) => {
        // Calculate Totals safely (agar "A" ho to 0 count ho)
        const obtainedSum = subjects.reduce((acc, sub) => {
          const val = st.subjectMarks?.[sub.name];
          const numericVal = typeof val === "number" ? val : 0;
          return acc + numericVal;
        }, 0);

        const totalScore = obtainedSum + (st.graceMarks || 0);
        const percentage = totalMaxMarks > 0 ? Math.round((totalScore / totalMaxMarks) * 100) : 0;
        const isPassed = percentage >= examSettings.passingPercentage;

        // Clean marks data for Database (handling Absent "A" vs Numbers properly)
      const cleanMarksData: Record<string, { obtained_marks: number; is_absent: boolean }> = {};
        subjects.forEach(sub => {
           const val = st.subjectMarks?.[sub.name];
           if (val === "A") {
             cleanMarksData[sub.name] = { obtained_marks: 0, is_absent: true };
           } else {
             cleanMarksData[sub.name] = { obtained_marks: typeof val === "number" ? val : 0, is_absent: false };
           }
        });

        marksPayload.push({
          exam_title: examSettings.title,
          student_id: st.id,
          roll_number: st.rollNo,
          student_name: st.name,
          marks_data: cleanMarksData, 
          grace_marks: st.graceMarks || 0,
          total_obtained: totalScore,
          percentage: percentage,
          is_passed: isPassed,
        });
      });

      if (marksPayload.length === 0) {
        alert("No marks to save.");
        setIsSavingMarks(false);
        return;
      }


      const { error: marksError } = await supabase
        .from("student_exam_marks")
        .upsert(marksPayload, { onConflict: "student_id, exam_title" });

      if (marksError) {
        console.error("Supabase Save Error:", marksError);
        throw marksError;
      }
      
      alert(`Marks for ${examSettings.title} successfully saved!`);
    } catch (error: unknown) {
      const errorObj = error as Error;
      console.error("Marks save error:", errorObj.message);
      alert(`Failed to save marks: ${errorObj.message}`);
    } finally {
      setIsSavingMarks(false);
    }
  };


  const handleUpdateStudent = async () => {
    if (!editingStudent) return;
    setIsUpdatingStudent(true);
    try {
      const { error } = await supabase
        .from("students")
        .update({ roll_no: editingStudent.rollNo, name: editingStudent.name, father_name: editingStudent.fatherName, section: editingStudent.section, status: editingStudent.status })
        .eq("id", editingStudent.id);
      if (error) throw error;
      setStudents((prev) => prev.map((s) => (s.id === editingStudent.id ? editingStudent : s)));
      setEditingStudent(null);
    } catch (error: unknown) {
      const errorObj = error as Error;
      console.error("Failed to update student:", errorObj.message);
    } finally {
      setIsUpdatingStudent(false);
    }
  };

const forceUpdateTimetableSlot = async (slotToUpdate: TimetableSlot) => {

    
    try {
      const { data, error } = await supabase
        .from("school_timetables")
        .update({
          subject: slotToUpdate.subject,
          teacher_name: slotToUpdate.teacher,
          room: slotToUpdate.room,
          updated_at: new Date().toISOString()
        })
        .eq("id", slotToUpdate.id)
        .select(); // .select() ensures we get the updated row back to confirm

      if (error) {
        console.error("❌ Supabase Update Error:", error);
        throw error;
      }


      setTimetable((prev) => prev.map((t) => (t.id === slotToUpdate.id ? slotToUpdate : t)));
      setEditingTimetableSlot(null);
      setTimetableConflictData(null);
      alert("Timetable slot updated successfully in DB!");
    } catch (error: unknown) {
      const errorObj = error as Error;
      console.error("❌ Timetable update CRITICAL ERROR:", errorObj.message, errorObj);
      alert(`Database Update Failed: ${errorObj.message}`);
    }
  };

  const handleUpdateTimetableSlot = async () => {
    if (!editingTimetableSlot) {
      console.error("❌ No slot selected for update.");
      return;
    }
    
    try {
      // 1. Fetch other classes running at the exact same day and period
      const { data: periodData, error: checkError } = await supabase
        .from("school_timetables")
        .select("*")
        .eq("day_name", editingTimetableSlot.day)
        .eq("period_number", editingTimetableSlot.period)
        .neq("id", editingTimetableSlot.id); // Khud ko ignore karna hai

      if (checkError) {
        console.error("❌ Supabase Conflict Check Query Error:", checkError);
        throw checkError;
      }


      if (periodData && periodData.length > 0) {
        // 2. Check if the Teacher or Room matches any of the other classes
        const conflict = periodData.find((d) => {
          const sameTeacher = d.teacher_name && d.teacher_name === editingTimetableSlot.teacher;
          const sameRoom = d.room && d.room === editingTimetableSlot.room;
          
          if (sameTeacher) console.log(`⚠️ Match found! Teacher ${d.teacher_name} is already teaching elsewhere.`);
          if (sameRoom) console.log(`⚠️ Match found! Room ${d.room} is already booked.`);
          
          return sameTeacher || sameRoom;
        });

        if (conflict) {
          const conflictType = conflict.teacher_name === editingTimetableSlot.teacher ? "Teacher" : "Room";
          console.warn(`🛑 CONFLICT DETECTED: ${conflictType}`, conflict);
          
          // Trigger the Conflict Modal
          setTimetableConflictData({
            conflictingRecord: conflict,
            pendingUpdate: editingTimetableSlot,
            conflictType
          });
          return; // Stop here, wait for user to click "Overwrite"
        }
      }

      await forceUpdateTimetableSlot(editingTimetableSlot);
    } catch (error: unknown) {
      const errorObj = error as Error;
      console.error("❌ Timetable conflict check CRITICAL ERROR:", errorObj.message, errorObj);
      alert(`Conflict check failed: ${errorObj.message}`);
    }
  };

  const handleAddNewSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionLabel.trim()) return;
    const cleanLabel = newSectionLabel.trim().toUpperCase().replace("SECTION", "").trim();

    const newSec = {
      id: `SEC-${cleanLabel}`,
      label: cleanLabel,
      capacity: 40,
      incharge: newSectionIncharge.trim() || "Staff Appointed",
      active: true,
    };

    setClassSettings({
      ...classSettings,
      sections: [...classSettings.sections, newSec],
    });

    setNewSectionLabel("");
    setNewSectionIncharge("");
    setShowAddSectionModal(false);
  };

  return (
    <div className="space-y-6">
      {/**
       * Header Section Start
       */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin/classes" className="text-xs font-semibold text-teal-700 hover:underline">
            ← Back to all classes
          </Link>
          <div className="flex items-center gap-3 mt-2">
            <div className="h-14 w-14 rounded-2xl bg-teal-800 text-white font-extrabold text-xl flex items-center justify-center shadow-md">
              {classSettings.name.replace(/[^0-9]/g, "") || "8"}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black text-slate-900">{classSettings.name}</h1>
                <Badge text={`${classSettings.wing} Wing`} />
                <Badge text={classSettings.session} />
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Campus: <span className="font-semibold text-slate-700">{classSettings.campus}</span> • Room:{" "}
                <span className="font-semibold text-slate-700">{classSettings.room}</span> • Lead Incharge:{" "}
                <span className="font-semibold text-teal-800">{classSettings.leadIncharge}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowClassSettingsModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition shadow-sm cursor-pointer"
          >
            <Settings size={14} />
            <span>Class Settings</span>
          </button>
          <button
            onClick={() => setShowAddSectionModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-teal-700 text-white hover:bg-teal-800 transition shadow-sm cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Section</span>
          </button>
        </div>
      </div>
      {/**
       * Header Section End
       */}

      {/**
       * Section Filter Section Start
       */}
      <div className="flex flex-wrap items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-600 uppercase tracking-wider text-[11px] mr-1">
            Section Filter:
          </span>
          <button
            onClick={() => setSelectedSectionFilter("All")}
            className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
              selectedSectionFilter === "All"
                ? "bg-teal-700 text-white shadow-sm"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            All Sections ({students.length})
          </button>
          {classSettings.sections.map((sec) => {
            const count = students.filter((s) => s.section.toUpperCase() === sec.label.toUpperCase()).length;
            const isSelected = selectedSectionFilter.toUpperCase() === sec.label.toUpperCase();
            return (
              <button
                key={sec.id}
                onClick={() => setSelectedSectionFilter(sec.label)}
                className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? "bg-teal-700 text-white shadow-sm"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                <span>Section {sec.label}</span>
                <span
                  className={`text-[10px] rounded-full px-1.5 py-0.2 ${
                    isSelected ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <span className="text-slate-500 font-medium">
          Showing: <b className="text-teal-900">{displayedStudents.length}</b> Students
        </span>
      </div>
      {/**
       * Section Filter Section End
       */}

      {/**
       * Navigation Tabs Section Start
       */}
      <div className="flex border-b border-slate-200 gap-6 text-sm font-medium overflow-x-auto">
        {[
          { key: "roster", label: "👨‍🎓 Students Roster" },
          { key: "attendance", label: "📋 Attendance & Discipline" },
          { key: "academics", label: "📚 Academics & Subjects" },
          { key: "exams", label: "📊 Exams & Gradebook" },
          { key: "fees", label: "💳 Fee Ledger & Accounts" },
          { key: "master-edit", label: "✏️ Master Class Editor" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as TabKey)}
            className={`pb-3 border-b-2 whitespace-nowrap transition-all duration-200 cursor-pointer ${
              activeTab === tab.key
                ? "border-teal-700 text-teal-700 font-bold"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {/**
       * Navigation Tabs Section End
       */}

      {/**
       * Students Roster Section Start
       */}
      {activeTab === "roster" && (
        <div className="space-y-4">
          {selectedStudentIds.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-bold text-teal-950">
                Selected: <b>{selectedStudentIds.length} Students</b>
              </span>
              <div className="flex items-center gap-2">
                <span className="text-slate-600 font-medium">Bulk Action:</span>
                {classSettings.sections.map((sec) => (
                  <button
                    key={sec.id}
                    onClick={() => handleBulkSectionTransfer(sec.label)}
                    className="px-2.5 py-1 bg-white border border-teal-300 rounded-lg text-teal-800 font-bold hover:bg-teal-100 cursor-pointer"
                  >
                    Move to Sec {sec.label}
                  </button>
                ))}
                <button
                  onClick={() => handleBulkStatusChange("Active")}
                  className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 cursor-pointer"
                >
                  Set Active
                </button>
                <button
                  onClick={() => setSelectedStudentIds([])}
                  className="text-slate-500 underline ml-2 cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>
            </div>
          )}

          <Panel>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-base">Class Student Directory</h3>
                <p className="text-xs text-slate-500">Edit enrollment, contact numbers, and section placement</p>
              </div>
              <Badge text={`${displayedStudents.length} Students`} />
            </div>

            {isStudentsLoading ? (
               <div className="flex items-center justify-center py-12 text-teal-800 gap-2">
                 <Loader2 className="animate-spin" size={18} />
                 <span className="text-xs font-bold">Loading students from database...</span>
               </div>
            ) :<div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase">
                  <tr>
                    <th className="px-3 py-3 w-10">
                      <input
                        type="checkbox"
                        checked={
                          selectedStudentIds.length === displayedStudents.length &&
                          displayedStudents.length > 0
                        }
                        onChange={(e) =>
                          setSelectedStudentIds(
                            e.target.checked ? displayedStudents.map((s) => s.id) : []
                          )
                        }
                        className="rounded accent-teal-700"
                      />
                    </th>
                    <th className="px-4 py-3">Roll No</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Father Name</th>
                    <th className="px-4 py-3">Section</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {displayedStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={selectedStudentIds.includes(st.id)}
                          onChange={(e) =>
                            setSelectedStudentIds((prev) =>
                              e.target.checked ? [...prev, st.id] : prev.filter((id) => id !== st.id)
                            )
                          }
                          className="rounded accent-teal-700"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-700">{st.rollNo}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{st.name}</td>
                      <td className="px-4 py-3 text-slate-600">{st.fatherName}</td>
                      <td className="px-4 py-3">
                        <span className="font-bold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-100">
                          Sec {st.section}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">{st.phone}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            st.status === "Active"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {st.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setEditingStudent({ ...st })}
                          className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-teal-700 hover:bg-teal-50 cursor-pointer"
                        >
                          ✏️ Edit Record
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>}
          </Panel>
        </div>
      )}
      {/**
       * Students Roster Section End
       */}

      {/**
       * Attendance Section Start
       */}
      {activeTab === "attendance" && (
        <div className="space-y-6">
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-base">Attendance Audit &amp; Manual Override</h3>
                <p className="text-xs text-slate-500">
                  Select date and unlock register to correct attendance entries
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsAttendanceLocked(!isAttendanceLocked)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    isAttendanceLocked
                      ? "bg-amber-100 text-amber-800 border border-amber-300"
                      : "bg-emerald-600 text-white"
                  }`}
                >
                  {isAttendanceLocked ? "🔒 Locked (Click to Unlock)" : "🔓 Unlocked (Edits Allowed)"}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase">
                  <tr>
                    <th className="px-4 py-3">Roll No</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Section</th>
                    <th className="px-4 py-3">Current Status</th>
                    <th className="px-4 py-3 text-right">Manual Override</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {displayedStudents.map((st) => (
                    <tr key={st.id}>
                      <td className="px-4 py-3 font-mono font-bold text-slate-700">{st.rollNo}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{st.name}</td>
                      <td className="px-4 py-3 text-slate-600">Sec {st.section}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                            st.attendanceToday === "Present"
                              ? "bg-emerald-100 text-emerald-800"
                              : st.attendanceToday === "Absent"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {st.attendanceToday}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                     <select
                          disabled={isAttendanceLocked}
                          value={st.attendanceToday}
                          onChange={(e) => handleAttendanceChange(st.id, e.target.value, st.name)}
                          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 focus:border-teal-700 disabled:bg-slate-100 disabled:text-slate-400"
                        >
                          <option value="Present">Present</option>
                          <option value="Absent">Absent</option>
                          <option value="Late">Late</option>
                          <option value="Half-day">Half-day</option>
                          <option value="Excused Leave">Excused Leave</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-base">Class Discipline &amp; Incident Log</h3>
                <p className="text-xs text-slate-500">Record infractions, penalties, and administrative actions</p>
              </div>
              <button
                onClick={() =>
                  setEditingIncident({
                    id: `INC-${Math.floor(100 + Math.random() * 900)}`,
                    studentName: "",
                    rollNo: "",
                    date: getTodayFormattedDate(),
                    severity: "Low",
                    description: "",
                    penalty: "",
                    status: "Open",
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 cursor-pointer"
              >
                + Log New Incident
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase">
                  <tr>
                    <th className="px-4 py-3">Incident #</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Severity</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Penalty / Action</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {incidents.map((inc) => (
                    <tr key={inc.id}>
                      <td className="px-4 py-3 font-mono font-bold text-slate-700">{inc.id}</td>
                      <td className="px-4 py-3 text-slate-600">{inc.date}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {inc.studentName} ({inc.rollNo})
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            inc.severity === "Critical"
                              ? "bg-rose-100 text-rose-800"
                              : inc.severity === "Medium"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-800"
                          }`}
                        >
                          {inc.severity}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700 max-w-xs">{inc.description}</td>
                      <td className="px-4 py-3 font-medium text-rose-700">{inc.penalty}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                            inc.status === "Open" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {inc.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
      {/**
       * Attendance Section End
       */}

      {/**
       * Academics Section Start
       */}
      {activeTab === "academics" && (
        <div className="space-y-6">
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-base">Course &amp; Faculty Allocation</h3>
                <p className="text-xs text-slate-500">
                  Manage database-synced subjects, assign faculty, weekly quota, and class mappings
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1">
                  <span className="text-[11px] font-semibold text-slate-600">Sync Template:</span>
                  <select
                    defaultValue={initialClassNum}
                    onChange={(e) => handleLoadClassCurriculum(Number(e.target.value))}
                    className="bg-white border border-slate-200 rounded-lg text-xs font-bold text-teal-800 px-2 py-0.5 focus:outline-none cursor-pointer"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((cls) => (
                      <option key={cls} value={cls}>
                        Class {cls} Template
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={() => {
                    setEditingSubject({
                      id: `SUB-${Date.now()}`,
                      class_id: classKey,
                      name: "",
                      code: "",
                      type: "Compulsory",
                      teacher: teachersList[0]?.full_name || "",
                      coTeacher: "None",
                      weeklyQuota: 5,
                    });
                    setShowSubjectModal(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 cursor-pointer flex items-center gap-1"
                >
                  <Plus size={14} /> Add New Subject
                </button>
              </div>
            </div>

            {isSubjectsLoading ? (
              <div className="flex items-center justify-center py-12 text-teal-800 gap-2">
                <Loader2 className="animate-spin" size={18} />
                <span className="text-xs font-bold">Loading subjects from database...</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase">
                    <tr>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Assigned Faculty</th>
                      <th className="px-4 py-3">Co-Teacher</th>
                      <th className="px-4 py-3">Quota / Wk</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {subjects.map((sub) => (
                      <tr key={sub.id}>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {sub.name} <span className="text-[10px] text-slate-400 font-mono">({sub.code})</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px]">
                            {sub.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-teal-900">{sub.teacher || "Not Assigned"}</td>
                        <td className="px-4 py-3 text-slate-500">{sub.coTeacher || "None"}</td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-700">{sub.weeklyQuota} Periods</td>
                        <td className="px-4 py-3 text-right space-x-1.5">
                          <button
                            onClick={() => {
                              setEditingSubject({ ...sub });
                              setShowSubjectModal(true);
                            }}
                            className="px-2 py-1 text-xs font-semibold rounded-lg border border-slate-200 text-teal-700 hover:bg-teal-50"
                          >
                            ✏️ Edit
                          </button>
                          <button
                            onClick={() => handleDeleteSubject(sub.id)}
                            className="px-2 py-1 text-xs font-semibold rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 size={12} className="inline mr-0.5" /> Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                    {subjects.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center py-6 text-slate-400">
                          No subjects assigned in Supabase. Click "+ Add New Subject" or select a template above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

       <Panel>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-base">Weekly Class Timetable</h3>
                <p className="text-xs text-slate-500">Click any period slot to edit or assign temporary proxy teacher</p>
              </div>
            </div>

            {/* Loop through Days */}
            {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map(day => {
              const daySlots = timetable.filter(t => t.day === day);
              if (daySlots.length === 0) return null; // Agar us din ki class nahi hai to hide karo

              return (
                <div key={day} className="mb-8">
                  <h4 className="font-extrabold text-teal-800 mb-3 border-b border-teal-100 pb-1">{day}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    {daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        onClick={() => setEditingTimetableSlot(slot)}
                        className={`p-3.5 rounded-2xl border cursor-pointer transition hover:shadow-md ${
                          slot.isProxy
                            ? "bg-amber-50/70 border-amber-300"
                            : "bg-white border-teal-200 hover:border-teal-400"
                        }`}
                      >
                        <div className="flex justify-between items-start text-[10px] font-bold">
                          <span className="uppercase text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-100">
                            Period #{slot.period}
                          </span>
                          {slot.isProxy && (
                            <span className="text-amber-800 bg-amber-200/60 px-1.5 py-0.5 rounded">
                              Proxy
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm mt-2">{slot.subject}</h4>
                        <p className="text-xs text-teal-800 font-medium">{slot.teacher}</p>
                        <div className="mt-2 text-[10px] text-slate-500 font-mono flex justify-between">
                          <span>{slot.time}</span>
                          <span>📍 {slot.room}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
            
            {timetable.length === 0 && (
               <div className="text-center py-6 text-slate-400">
                 No timetable found for this section in the database.
               </div>
            )}
          </Panel>
        </div>
      )}
      {/**
       * Academics Section End
       */}

      {/**
       * Exams Section Start
       */}
      {activeTab === "exams" && (
        <div className="space-y-6">
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-base">{examSettings.title}</h3>
                <p className="text-xs text-slate-500">
                  Weightage: {examSettings.weightage} • Pass Mark: {examSettings.passingPercentage}% • Assigned Subjects: {subjects.length}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleBulkSaveMarks}
                  disabled={isSavingMarks}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingMarks ? <Loader2 size={14} className="animate-spin" /> : <BookOpen size={14} />}
                  Save All Marks to DB
                </button>
               <button
                  type="button"
                  disabled={isPublishing}
                  onClick={handleTogglePublishStatus}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                    examSettings.isPublished
                      ? "bg-emerald-600 text-white"
                      : "bg-amber-100 text-amber-800 border border-amber-300"
                  }`}
                >
                  {isPublishing && <Loader2 size={12} className="animate-spin" />}
                  {examSettings.isPublished ? "✓ Published to Parents" : "Draft (Hidden from Parents)"}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase">
                  <tr>
                    <th className="px-4 py-3">Roll No</th>
                    <th className="px-4 py-3">Student Name</th>
                    {subjects.map((sub) => (
                      <th key={sub.id} className="px-3 py-3 text-center">
                        {sub.name} <span className="text-[10px] text-slate-400 font-mono">(/100)</span>
                      </th>
                    ))}
                    <th className="px-4 py-3 text-center">Grace</th>
                    <th className="px-4 py-3 text-center">Total Score</th>
                    <th className="px-4 py-3 text-center">Percentage</th>
                    <th className="px-4 py-3 text-right">Result Verdict</th>
                  </tr>
                </thead>
               <tbody className="divide-y divide-slate-100 text-xs">
                  {displayedStudents.map((st) => {
                    const maxMarks = subjects.length > 0 ? subjects.length * 100 : 100;
                    
                    // Total nikalte waqt, check if value is "A" (Absent), then skip it or treat as 0
                    const obtainedSum = subjects.reduce((acc, sub) => {
                      const val = st.subjectMarks?.[sub.name];
                      return acc + (typeof val === 'number' ? val : 0);
                    }, 0);
                    
                    const totalScore = obtainedSum + (st.graceMarks || 0);
                    const percentage = Math.round((totalScore / maxMarks) * 100);
                    const passed = percentage >= examSettings.passingPercentage;

                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70 transition">
                        <td className="px-4 py-3 font-mono font-bold text-slate-700">{st.rollNo}</td>
                        <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">{st.name}</td>
                        
                        {subjects.map((sub) => {
                          const val = st.subjectMarks?.[sub.name] ?? 0;
                          const isAbsent = val === "A";

                          return (
                            <td key={sub.id} className="px-3 py-3 text-center">
                              <input
                                type={isAbsent ? "text" : "number"}
                                min={isAbsent ? undefined : "0"}
                                max={isAbsent ? undefined : "100"}
                                value={val}
                                onChange={(e) => {
                                  let updatedVal: string | number = e.target.value.toUpperCase();
                                  
                                  // Agar input number hai toh usey number form me save karo, warna agar 'A' hai toh text
                                  if (updatedVal !== "A") {
                                      updatedVal = e.target.value === "" ? 0 : Number(e.target.value);
                                  }

                                  setStudents((prev) =>
                                    prev.map((item) =>
                                      item.id === st.id
                                        ? {
                                            ...item,
                                            subjectMarks: {
                                              ...item.subjectMarks,
                                              [sub.name]: updatedVal, 
                                            },
                                          }
                                        : item
                                    )
                                  );
                                }}
                               className={`h-8 w-14 text-center rounded-lg border outline-none focus:border-teal-500 font-bold ${
    isAbsent
      ? "bg-rose-50 text-rose-700 border-rose-300"
      : typeof val === "number" && val > 0 
        ? "bg-teal-50 text-teal-900 border-teal-300" 
        : "bg-white text-slate-800 border-slate-200"
}`}
                              />
                            </td>
                          );
                        })}
                        <td className="px-4 py-3 text-center">
                          <input
                            type="number"
                            value={st.graceMarks}
                            onChange={(e) =>
                              setStudents((prev) =>
                                prev.map((item) =>
                                  item.id === st.id
                                    ? { ...item, graceMarks: Number(e.target.value) }
                                    : item
                                )
                              )
                            }
                            className="h-8 w-14 text-center rounded-lg border border-slate-200 font-bold text-amber-700 outline-none focus:border-amber-500"
                          />
                        </td>
                        <td className="px-4 py-3 font-extrabold font-mono text-xs text-teal-900 text-center">
                          {totalScore} / {maxMarks}
                        </td>
                        <td className="px-4 py-3 font-bold font-mono text-center text-slate-800">
                          {percentage}%
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                              passed ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {passed ? "PASSED" : "FAILED"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {displayedStudents.length === 0 && (
                    <tr>
                      <td colSpan={subjects.length + 6} className="text-center py-6 text-slate-400">
                        No students found for this section.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
      {/**
       * Exams Section End
       */}

      {/**
       * Fees Section Start
       */}
      {activeTab === "fees" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Panel>
              <h3 className="font-bold text-slate-800 text-sm mb-3">Class Fee Template</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-500">Monthly Tuition:</span>
                  <span className="font-bold text-slate-800">Rs. {feeStructure.tuitionFee.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-500">Lab / Computer Charges:</span>
                  <span className="font-semibold text-slate-800">
                    Rs. {(feeStructure.labCharges + feeStructure.computerFee).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Due Date Rule:</span>
                  <span className="font-bold text-teal-800">Every month {feeStructure.dueDayOfMonth}th</span>
                </div>
              </div>
            </Panel>

            <div className="md:col-span-2">
              <Panel>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-slate-800 text-base">Individual Concessions &amp; Fine Waivers</h3>
                    <p className="text-xs text-slate-500">Apply sibling discounts or waive late fees</p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase">
                      <tr>
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Assigned Concession</th>
                        <th className="px-4 py-3">Current Dues</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {displayedStudents.map((st) => (
                        <tr key={st.id}>
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {st.name} ({st.rollNo})
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={st.concessionType}
                              onChange={(e) =>
                                setStudents((prev) =>
                                  prev.map((item) =>
                                    item.id === st.id ? { ...item, concessionType: e.target.value } : item
                                  )
                                )
                              }
                              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700"
                            >
                              <option value="None">None (Full Fee)</option>
                              <option value="Sibling Discount 25%">Sibling Discount 25%</option>
                              <option value="Need-based 50%">Need-based 50%</option>
                              <option value="Full Scholarship">Full Scholarship 100%</option>
                            </select>
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-800">
                            Rs. {st.feeDue.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {st.feeDue > 0 && (
                              <button
                                onClick={() => {
                                  setStudents((prev) =>
                                    prev.map((item) => (item.id === st.id ? { ...item, feeDue: 0 } : item))
                                  );
                                  alert(`Fee cleared/waived for ${st.name}`);
                                }}
                                className="px-2.5 py-1 text-xs font-bold rounded-lg border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 cursor-pointer"
                              >
                                Waive Dues
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
          </div>
        </div>
      )}
      {/**
       * Fees Section End
       */}

      {/**
       * Master Edit Section Start
       */}
      {activeTab === "master-edit" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            alert("Master Class Configuration Saved Successfully!");
          }}
          className="space-y-6"
        >
          <Panel>
            <div className="border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-slate-800 text-base">Comprehensive Master Class Editor</h3>
              <p className="text-xs text-slate-500">
                Centralized panel to modify class structure, examination weightages, fees, and capacity
              </p>
            </div>

            <div className="space-y-6 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="font-bold text-teal-900 text-xs uppercase tracking-wide">
                  1. General Class Identification
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label className="font-semibold text-slate-700">
                    Class Title / Name
                    <input
                      type="text"
                      value={classSettings.name}
                      onChange={(e) => setClassSettings({ ...classSettings, name: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 bg-white"
                      required
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Academic Wing
                    <select
                      value={classSettings.wing}
                      onChange={(e) => setClassSettings({ ...classSettings, wing: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 bg-white"
                    >
                      <option value="Primary">Primary</option>
                      <option value="Middle">Middle</option>
                      <option value="Secondary">Secondary</option>
                      <option value="Higher Secondary">Higher Secondary</option>
                    </select>
                  </label>
                  <label className="font-semibold text-slate-700">
                    Campus / Branch
                    <select
                      value={classSettings.campus}
                      onChange={(e) => setClassSettings({ ...classSettings, campus: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 bg-white"
                    >
                      <option value="Main Campus">Main Campus</option>
                      <option value="City Campus">City Campus</option>
                    </select>
                  </label>
                  <label className="font-semibold text-slate-700">
                    Academic Session
                    <select
                      value={classSettings.session}
                      onChange={(e) => setClassSettings({ ...classSettings, session: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 bg-white"
                    >
                      <option value="2025–2026">2025–2026</option>
                      <option value="2026–2027">2026–2027</option>
                    </select>
                  </label>
                  <label className="font-semibold text-slate-700">
                    Max Intake / Total Capacity
                    <input
                      type="number"
                      value={classSettings.capacity}
                      onChange={(e) =>
                        setClassSettings({ ...classSettings, capacity: Number(e.target.value) })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 bg-white"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Lead Faculty Incharge
                    <select
                      value={classSettings.leadIncharge}
                      onChange={(e) =>
                        setClassSettings({ ...classSettings, leadIncharge: e.target.value })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 bg-white text-slate-800"
                    >
                      <option value="">-- Select Teacher from DB --</option>
                      {teachersList.map((t) => (
                        <option key={t.id} value={t.full_name}>
                          {t.full_name} ({t.emp_code}) {t.specialization ? `• ${t.specialization}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="font-bold text-teal-900 text-xs uppercase tracking-wide">
                  2. Fee Structure &amp; Fine Rules
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label className="font-semibold text-slate-700">
                    Standard Monthly Tuition (Rs.)
                    <input
                      type="number"
                      value={feeStructure.tuitionFee}
                      onChange={(e) =>
                        setFeeStructure({ ...feeStructure, tuitionFee: Number(e.target.value) })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 bg-white"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Monthly Due Day (e.g. 10th)
                    <input
                      type="number"
                      value={feeStructure.dueDayOfMonth}
                      onChange={(e) =>
                        setFeeStructure({ ...feeStructure, dueDayOfMonth: Number(e.target.value) })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 bg-white"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Late Penalty Per Day (Rs.)
                    <input
                      type="number"
                      value={feeStructure.perDayLateFine}
                      onChange={(e) =>
                        setFeeStructure({ ...feeStructure, perDayLateFine: Number(e.target.value) })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 bg-white"
                    />
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="font-bold text-teal-900 text-xs uppercase tracking-wide">
                  3. Examination Policy &amp; Weightage
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="font-semibold text-slate-700">
                    Active Term Title
                    <input
                      type="text"
                      value={examSettings.title}
                      onChange={(e) => setExamSettings({ ...examSettings, title: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 bg-white"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Minimum Passing Percentage (%)
                    <input
                      type="number"
                      value={examSettings.passingPercentage}
                      onChange={(e) =>
                        setExamSettings({
                          ...examSettings,
                          passingPercentage: Number(e.target.value),
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 bg-white"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-teal-700 text-xs font-bold text-white hover:bg-teal-800 transition shadow-sm active:scale-95 cursor-pointer"
              >
                Save Master Configurations
              </button>
            </div>
          </Panel>
        </form>
      )}
      {/**
       * Master Edit Section End
       */}

      {/**
       * Modals Section Start
       */}
      {showSubjectModal && editingSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => !isSavingSubject && setShowSubjectModal(false)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 z-10 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">
                {subjects.some((s) => s.id === editingSubject.id) ? "Edit Assigned Subject" : "Assign New Subject"}
              </h3>
              <button
                onClick={() => !isSavingSubject && setShowSubjectModal(false)}
                className="text-slate-400 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveSubject} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="font-semibold text-slate-700">
                  Subject Name *
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mathematics"
                    value={editingSubject.name}
                    onChange={(e) => setEditingSubject({ ...editingSubject, name: e.target.value })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                  />
                </label>
                <label className="font-semibold text-slate-700">
                  Subject Code
                  <input
                    type="text"
                    placeholder="e.g. MTH-8"
                    value={editingSubject.code}
                    onChange={(e) => setEditingSubject({ ...editingSubject, code: e.target.value })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="font-semibold text-slate-700">
                  Subject Type
                  <select
                    value={editingSubject.type}
                    onChange={(e) =>
                      setEditingSubject({ ...editingSubject, type: e.target.value as "Compulsory" | "Elective" })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="Compulsory">Compulsory</option>
                    <option value="Elective">Elective</option>
                  </select>
                </label>
                <label className="font-semibold text-slate-700">
                  Weekly Quota (Periods)
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={editingSubject.weeklyQuota}
                    onChange={(e) => setEditingSubject({ ...editingSubject, weeklyQuota: Number(e.target.value) })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                  />
                </label>
              </div>

              <label className="block font-semibold text-slate-700">
                Assigned Faculty Teacher *
                {isTeachersLoading ? (
                  <div className="mt-1 flex items-center gap-1.5 text-slate-400">
                    <Loader2 size={12} className="animate-spin" />
                    <span>Loading faculty members...</span>
                  </div>
                ) : (
                  <select
                    required
                    value={editingSubject.teacher}
                    onChange={(e) => setEditingSubject({ ...editingSubject, teacher: e.target.value })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 bg-white text-slate-800"
                  >
                    <option value="">-- Select Teacher from Database --</option>
                    {teachersList.map((t) => (
                      <option key={t.id} value={t.full_name}>
                        {t.full_name} ({t.emp_code}) {t.specialization ? `• ${t.specialization}` : ""}
                      </option>
                    ))}
                  </select>
                )}
              </label>

              <label className="block font-semibold text-slate-700">
                Co-Teacher / Assistant Faculty
                <select
                  value={editingSubject.coTeacher}
                  onChange={(e) => setEditingSubject({ ...editingSubject, coTeacher: e.target.value })}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 bg-white text-slate-800"
                >
                  <option value="None">None</option>
                  {teachersList
                    .filter((t) => t.full_name !== editingSubject.teacher)
                    .map((t) => (
                      <option key={t.id} value={t.full_name}>
                        {t.full_name} ({t.emp_code}) {t.specialization ? `• ${t.specialization}` : ""}
                      </option>
                    ))}
                </select>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  disabled={isSavingSubject}
                  onClick={() => setShowSubjectModal(false)}
                  className="px-4 py-2 border rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingSubject}
                  className="px-4 py-2 bg-teal-700 text-white font-bold rounded-xl cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingSubject && <Loader2 size={13} className="animate-spin" />}
                  <span>Save Subject</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showClassSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowClassSettingsModal(false)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 z-10 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">Edit Class Settings</h3>
              <button onClick={() => setShowClassSettingsModal(false)} className="text-slate-400 text-lg cursor-pointer">
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="font-semibold text-slate-700">
                Class Name
                <input
                  type="text"
                  value={classSettings.name}
                  onChange={(e) => setClassSettings({ ...classSettings, name: e.target.value })}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </label>
              <label className="font-semibold text-slate-700">
                Wing / Level
                <select
                  value={classSettings.wing}
                  onChange={(e) => setClassSettings({ ...classSettings, wing: e.target.value })}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5"
                >
                  <option value="Primary">Primary</option>
                  <option value="Middle">Middle</option>
                  <option value="Secondary">Secondary</option>
                  <option value="Higher Secondary">Higher Secondary</option>
                </select>
              </label>
              <label className="font-semibold text-slate-700">
                Campus / Branch
                <select
                  value={classSettings.campus}
                  onChange={(e) => setClassSettings({ ...classSettings, campus: e.target.value })}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5"
                >
                  <option value="Main Campus">Main Campus</option>
                  <option value="City Campus">City Campus</option>
                </select>
              </label>
              <label className="font-semibold text-slate-700">
                Academic Session
                <select
                  value={classSettings.session}
                  onChange={(e) => setClassSettings({ ...classSettings, session: e.target.value })}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5"
                >
                  <option value="2025–2026">2025–2026</option>
                  <option value="2026–2027">2026–2027</option>
                </select>
              </label>
              <label className="font-semibold text-slate-700">
                Max Intake / Capacity
                <input
                  type="number"
                  value={classSettings.capacity}
                  onChange={(e) =>
                    setClassSettings({ ...classSettings, capacity: Number(e.target.value) })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </label>
              <label className="font-semibold text-slate-700">
                Room Allocation
                <input
                  type="text"
                  value={classSettings.room}
                  onChange={(e) => setClassSettings({ ...classSettings, room: e.target.value })}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </label>
              <label className="font-semibold text-slate-700 col-span-2">
                Lead Incharge Teacher
                <select
                  value={classSettings.leadIncharge}
                  onChange={(e) =>
                    setClassSettings({ ...classSettings, leadIncharge: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 bg-white text-slate-800"
                >
                  {teachersList.map((t) => (
                    <option key={t.id} value={t.full_name}>
                      {t.full_name} ({t.emp_code}) {t.specialization ? `• ${t.specialization}` : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t">
              <button
                onClick={() => setShowClassSettingsModal(false)}
                className="px-4 py-2 border rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => setShowClassSettingsModal(false)}
                className="px-4 py-2 bg-teal-700 text-white font-bold rounded-xl cursor-pointer"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddSectionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowAddSectionModal(false)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 z-10 space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-base">Add New Section</h3>
            <form onSubmit={handleAddNewSection} className="space-y-3">
              <label className="block font-semibold">
                Section Label *
                <input
                  type="text"
                  required
                  placeholder="e.g. C or Section C"
                  value={newSectionLabel}
                  onChange={(e) => setNewSectionLabel(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </label>
              <label className="block font-semibold">
                Dedicated Section Incharge
                <select
                  value={newSectionIncharge}
                  onChange={(e) => setNewSectionIncharge(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 bg-white text-slate-800"
                >
                  <option value="">-- Select Teacher --</option>
                  {teachersList.map((t) => (
                    <option key={t.id} value={t.full_name}>
                      {t.full_name} ({t.emp_code})
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddSectionModal(false)}
                  className="px-4 py-2 border rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-700 text-white font-bold rounded-xl cursor-pointer"
                >
                  Create Section
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setEditingStudent(null)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 z-10 space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-base">Edit Student Record</h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="font-semibold">
                Roll Number
                <input
                  type="text"
                  value={editingStudent.rollNo}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, rollNo: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </label>
              <label className="font-semibold">
                Student Name
                <input
                  type="text"
                  value={editingStudent.name}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, name: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </label>
              <label className="font-semibold">
                Father Name
                <input
                  type="text"
                  value={editingStudent.fatherName}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, fatherName: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </label>
              <label className="font-semibold">
                Section Transfer
                <select
                  value={editingStudent.section}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, section: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5"
                >
                  {classSettings.sections.map((sec) => (
                    <option key={sec.id} value={sec.label}>
                      Section {sec.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-semibold col-span-2">
                Enrollment Status
                <select
                  value={editingStudent.status}
                onChange={(e) =>
    setEditingStudent({ 
      ...editingStudent, 
      status: e.target.value as StudentRosterItem["status"] 
    })
  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5"
                >
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Withdrawn">Withdrawn</option>
                  <option value="Medical Leave">Medical Leave</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t">
              <button onClick={() => setEditingStudent(null)} className="px-4 py-2 border rounded-xl cursor-pointer">
                Cancel
              </button>
              <button
                disabled={isUpdatingStudent}
                onClick={handleUpdateStudent}
                className="px-4 py-2 bg-teal-700 text-white font-bold rounded-xl cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                {isUpdatingStudent && <Loader2 size={14} className="animate-spin" />} Update Student
              </button>
            </div>
          </div>
        </div>
      )}

      {editingTimetableSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setEditingTimetableSlot(null)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 z-10 space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-base">
              Edit Period #{editingTimetableSlot.period} Slot
            </h3>
            <div className="space-y-3">
              <label className="block font-semibold">
                Subject
                <input
                  type="text"
                  value={editingTimetableSlot.subject}
                  onChange={(e) =>
                    setEditingTimetableSlot({ ...editingTimetableSlot, subject: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </label>
              <label className="block font-semibold">
                Assigned Faculty
                <select
                  value={editingTimetableSlot.teacher}
                  onChange={(e) =>
                    setEditingTimetableSlot({ ...editingTimetableSlot, teacher: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 bg-white text-slate-800"
                >
                  <option value="">-- Select Teacher --</option>
                  {teachersList.map((t) => (
                    <option key={t.id} value={t.full_name}>
                      {t.full_name} ({t.emp_code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block font-semibold">
                Classroom / Venue
                <input
                  type="text"
                  value={editingTimetableSlot.room}
                  onChange={(e) =>
                    setEditingTimetableSlot({ ...editingTimetableSlot, room: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3"
                />
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-semibold pt-1">
                <input
                  type="checkbox"
                  checked={editingTimetableSlot.isProxy || false}
                  onChange={(e) =>
                    setEditingTimetableSlot({ ...editingTimetableSlot, isProxy: e.target.checked })
                  }
                  className="rounded accent-teal-700"
                />
                Mark as Temporary Proxy / Substitute Faculty
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t">
              <button
                onClick={() => setEditingTimetableSlot(null)}
                className="px-4 py-2 border rounded-xl cursor-pointer"
              >
                Cancel
              </button>
           <button
                onClick={handleUpdateTimetableSlot}
                className="px-4 py-2 bg-teal-700 text-white font-bold rounded-xl cursor-pointer hover:bg-teal-800 transition"
              >
                Save to Database
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TIMETABLE CONFLICT CONFIRMATION MODAL */}
      {timetableConflictData && (
        <div
          role="dialog"
          className="fixed inset-0 z-[60] grid place-items-center bg-slate-900/60 p-4 backdrop-blur-sm animate-in fade-in"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-500">
              <AlertTriangle size={28} />
            </div>
            <h3 className="mb-2 text-lg font-bold text-slate-900">Schedule Conflict Detected</h3>
            <p className="text-sm text-slate-600 mb-4">
              The {timetableConflictData.conflictType.toLowerCase()} <b className="text-slate-800">
                {timetableConflictData.conflictType === "Teacher" 
                  ? timetableConflictData.pendingUpdate.teacher 
                  : timetableConflictData.pendingUpdate.room}
              </b> is already assigned to:
            </p>
            
            <div className="bg-rose-50 border border-rose-100 rounded-xl p-3 mb-6 inline-block text-left mx-auto">
              <p className="text-xs text-rose-800 font-bold">Class {timetableConflictData.conflictingRecord.class_grade} - Section {timetableConflictData.conflictingRecord.section}</p>
              <p className="text-[11px] text-rose-600 mt-1">
                Day: {timetableConflictData.conflictingRecord.day_name} | Period: {timetableConflictData.conflictingRecord.period_number}
              </p>
            </div>

            <p className="text-xs text-slate-500 mb-6 px-4">
              Are you sure you want to forcibly assign them here? (You may need to manually resolve the conflict in the other class later).
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setTimetableConflictData(null)}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => forceUpdateTimetableSlot(timetableConflictData.pendingUpdate)}
                className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-amber-600 transition active:scale-95 cursor-pointer"
              >
                Yes, Overwrite
              </button>
            </div>
          </div>
        </div>
      )}
      {/**
       * Modals Section End
       */}
    </div>
  );
}