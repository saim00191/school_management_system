"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Badge, Panel } from "@/components/portal/ui";
import { IoCheckmarkSharp } from "react-icons/io5";
import { RxCross2 } from "react-icons/rx";
import { supabase } from "@/lib/supabase";

interface AttendanceLogItem {
  date: string;
  day: string;
  status: "Present" | "Leave" | "Absent";
  time: string;
  remarks: string;
}

interface FeeInvoiceItem {
  id: string;
  month: string;
  coveredMonths?: string;
  dueDate: string;
  amount: number;
  paidDate: string;
  paidBy?: string;
  receivedBy?: string;
  method?: string;
  referenceNo?: string;
  status: "Paid" | "Unpaid";
}

interface DatabaseStudentRow {
  id: string;
  name?: string;
  full_name?: string;
  avatar?: string;
  roll_no?: string;
  grade?: string;
  section?: string;
  session?: string;
  academic_year?: string;
  status?: string;
  admission_date?: string;
  admission_fee?: number | string;
  monthly_fee?: number | string;
  dob?: string;
  gender?: string;
  religion?: string;
  blood_group?: string;
  b_form?: string | string[];
  father_name?: string;
  father_occupation?: string;
  father_cnic?: string | string[];
  mother_name?: string;
  mother_occupation?: string;
  mother_cnic?: string;
  primary_mobile?: string;
  father_contact?: string;
  emergency_contact?: string;
  email?: string;
  guardian_email?: string;
  present_address?: string;
  permanent_address?: string;
  same_address?: boolean;
  previous_school?: string;
  last_class_passed?: string;
  docs?: {
    bFormCopy: boolean;
    fatherCnicCopy: boolean;
    motherCnicCopy: boolean;
    slcOriginal: boolean;
    resultCard: boolean;
  };
}

interface FeeInvoice {
  id: string;
  month: string;
  coveredMonths?: string;
  dueDate: string;
  amount: number;
  paidDate?: string;
  paidBy?: string;
  receivedBy?: string;
  method?: string;
  referenceNo?: string;
  status: "Paid" | "Unpaid";
}

export default function StudentDetailsPage({ params }: { params: { id: string } }) {
  const [activeTab, setActiveTab] = useState<"attendance" | "fees" | "profile" | "academics" | "docs" | "edit">("attendance");

  // Editable Student Profile State
  const [student, setStudent] = useState({
    id: params.id || "1",
    name: "",
    fullName: "",
    avatar: "",
    avatarPreview: "",
    rollNo: "",
    class: "",
    section: "",
    session: "2026–2027",
    academicYear: "2026-2027",
    status: "Active",
    admissionDate: "2026-08-15",
    admissionFee: 0,
    monthlyFee: 0,

    // Personal Info
    dob: "",
    gender: "Female",
    religion: "Islam",
    bloodGroup: "",
    bForm: [] as string[] | string,

    // Parents / Guardian Info
    fatherName: "",
    fatherOccupation: "",
    fatherCnic: [] as string[] | string,
    motherName: "",
    motherOccupation: "",
    motherCnic: "",
    guardianOccupation: "",

    // Contact & Residence Details
    primaryMobile: "",
    fatherContact: "",
    emergencyContact: "",
    email: "",
    guardianEmail: "",
    address: "",
    presentAddress: "",
    permanentAddress: "",
    sameAddress: true,

    // Academic History & Documents
    previousSchool: "",
    lastClassPassed: "",
    docs: {
      bFormCopy: false,
      fatherCnicCopy: false,
      motherCnicCopy: false,
      slcOriginal: false,
      resultCard: false,
    },
  });

  const [editSuccessMessage, setEditSuccessMessage] = useState(false);

  // Promote / Next Class Modal State
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [promoteForm, setPromoteForm] = useState({
    nextClass: "Class 5",
    nextSection: "Section A",
    newRollNo: "G-2001",
    session: "2027 - 2028",
  });

  // Attendance Filter States
  const [selectedAttFilter, setSelectedAttFilter] = useState("Full Session (2025 - 2026)");
  const [showAttCustomRange, setShowAttCustomRange] = useState(false);
  const [attStartDate, setAttStartDate] = useState("2026-09-01");
  const [attEndDate, setAttEndDate] = useState("2026-10-08");

  // Dynamic Attendance Dataset from DB
  const [attendancePeriodsData, setAttendancePeriodsData] = useState<Record<
    string,
    {
      label: string;
      stats: { totalDays: number; present: number; leaves: number; absent: number; percentage: number };
      logs: { date: string; day: string; status: "Present" | "Leave" | "Absent"; time: string; remarks: string }[];
    }
  >>({
    "Current Month (Oct 2026)": {
      label: "01 Oct 2026 – 31 Oct 2026",
      stats: { totalDays: 0, present: 0, leaves: 0, absent: 0, percentage: 0 },
      logs: [],
    },
    "Last Month (Sep 2026)": {
      label: "01 Sep 2026 – 30 Sep 2026",
      stats: { totalDays: 0, present: 0, leaves: 0, absent: 0, percentage: 0 },
      logs: [],
    },
    "Last Year (Session 2025)": {
      label: "01 Jan 2025 – 31 Dec 2025",
      stats: { totalDays: 0, present: 0, leaves: 0, absent: 0, percentage: 0 },
      logs: [],
    },
    "Full Session (2025 - 2026)": {
      label: "Overall Academic Session",
      stats: { totalDays: 0, present: 0, leaves: 0, absent: 0, percentage: 0 },
      logs: [],
    },
  });

  // Fee Filter States
  const [selectedFeeFilter, setSelectedFeeFilter] = useState("Full Session (2025 - 2026)");
  const [showFeeCustomRange, setShowFeeCustomRange] = useState(false);
  const [feeStartDate, setFeeStartDate] = useState("2026-06-01");
  const [feeEndDate, setFeeEndDate] = useState("2026-10-08");
  const [viewingInvoice, setViewingInvoice] = useState<FeeInvoice | null>(null);

  // Dynamic Fee Dataset from DB
 // Dynamic Fee Dataset from DB
  const [feePeriodsData, setFeePeriodsData] = useState<Record<
    string,
    {
      label: string;
      summary: { totalSession: number; discount: number; paid: number; pending: number };
      invoices: { 
        id: string; 
        month: string; 
        coveredMonths?: string;
        dueDate: string; 
        amount: number; 
        paidDate?: string; 
        paidBy?: string;
        receivedBy?: string;
        method?: string; 
        referenceNo?: string;
        status: "Paid" | "Unpaid" 
      }[];
    }
  >>({
    "Full Session (2025 - 2026)": {
      label: "Academic Session 2025 - 2026",
      summary: { totalSession: 0, discount: 0, paid: 0, pending: 0 },
      invoices: [],
    },
    "Last 6 Months": {
      label: "May 2026 – Oct 2026",
      summary: { totalSession: 0, discount: 0, paid: 0, pending: 0 },
      invoices: [],
    },
    "Previous Year (Session 2024 - 2025)": {
      label: "Session 2024 - 2025 (Archived)",
      summary: { totalSession: 0, discount: 0, paid: 0, pending: 0 },
      invoices: [],
    },
    "Unpaid / Defaulter Dues": {
      label: "Outstanding / Pending Invoices",
      summary: { totalSession: 0, discount: 0, paid: 0, pending: 0 },
      invoices: [],
    },
  });

  // Active Attendance Dataset
  const currentAttendance = attendancePeriodsData[selectedAttFilter] || attendancePeriodsData["Full Session (2025 - 2026)"];
  const attStats = currentAttendance.stats;

  // Donut Chart calculations (Circumference = 2 * PI * 40 = 251.2)
  const c = 251.2;
  const presentStroke = attStats.totalDays > 0 ? (attStats.present / attStats.totalDays) * c : 0;
  const leaveStroke = attStats.totalDays > 0 ? (attStats.leaves / attStats.totalDays) * c : 0;
  const absentStroke = attStats.totalDays > 0 ? (attStats.absent / attStats.totalDays) * c : 0;

  // Active Fee Dataset
  const currentFeeData = feePeriodsData[selectedFeeFilter] || feePeriodsData["Full Session (2025 - 2026)"];
  const [attViewMode, setAttViewMode] = useState<"calendar" | "zigzag">("calendar");
  const [attCalYear, setAttCalYear] = useState<number>(2026);
  const [attCalMonth, setAttCalMonth] = useState<number>(9); // 0 = Jan, 9 = Oct
  const [hoveredChartPoint, setHoveredChartPoint] = useState<{ date: string; status: string; score: number } | null>(null);

  // Fee in-memory state taake edit/pay karne par list aur cards foran update hon
  const [feeInvoices, setFeeInvoices] = useState(currentFeeData.invoices);
  const [editingInvoice, setEditingInvoice] = useState<{
    id: string;
    month: string;
    coveredMonths?: string;
    dueDate: string;
    amount: number;
    paidDate: string;
    paidBy?: string;
    receivedBy?: string;
    method: string;
    referenceNo?: string;
    status: "Paid" | "Unpaid";
  } | null>(null);

  // Stamp animation states
  const [isStampActive, setIsStampActive] = useState(false);
  const [stampDate, setStampDate] = useState("");

  // Aaj ki formatted date nikalne ka helper
  const getTodayFormattedDate = () => {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date());
  };

  // Real-time calculated summary
  const computedPaid = feeInvoices
    .filter((i) => i.status === "Paid")
    .reduce((sum, i) => sum + i.amount, 0);
  const computedPending = feeInvoices
    .filter((i) => i.status === "Unpaid")
    .reduce((sum, i) => sum + i.amount, 0);
  const computedTotal = computedPaid + computedPending;

  // 1. Fetch Complete Data Directly from Supabase
  const loadDatabaseData = useCallback(async () => {
    try {
      const studentId = params.id || "1";

      // A. Fetch Student Record
      const { data: stdData, error: stdError } = await supabase
        .from("students")
        .select("*")
        .eq("id", studentId)
        .maybeSingle();

      if (stdError) throw stdError;

      if (stdData) {
        setStudent({
          id: stdData.id,
          name: stdData.name || "",
          fullName: stdData.full_name || stdData.name || "",
          avatar: stdData.avatar || "",
          avatarPreview: stdData.avatar || "",
          rollNo: stdData.roll_no || "",
          class: stdData.grade || "",
          section: stdData.section || "",
          session: stdData.session || "2026–2027",
          academicYear: stdData.academic_year || stdData.session || "2026-2027",
          status: stdData.status || "Active",
          admissionDate: stdData.admission_date || "2026-08-15",
          admissionFee: Number(stdData.admission_fee || 0),
          monthlyFee: Number(stdData.monthly_fee || 0),
          dob: stdData.dob || "",
          gender: stdData.gender || "Female",
          religion: stdData.religion || "Islam",
          bloodGroup: stdData.blood_group || "B+",
          bForm: stdData.b_form ? (stdData.b_form.includes("-") ? stdData.b_form : stdData.b_form.split("")) : [],
          fatherName: stdData.father_name || "",
          fatherOccupation: stdData.father_occupation || "",
          fatherCnic: stdData.father_cnic ? (stdData.father_cnic.includes("-") ? stdData.father_cnic : stdData.father_cnic.split("")) : [],
          motherName: stdData.mother_name || "",
          motherOccupation: stdData.mother_occupation || "",
          motherCnic: stdData.mother_cnic || "",
          guardianOccupation: stdData.father_occupation || "",
          primaryMobile: stdData.primary_mobile || stdData.father_contact || "",
          fatherContact: stdData.father_contact || stdData.primary_mobile || "",
          emergencyContact: stdData.emergency_contact || "",
          email: stdData.email || "",
          guardianEmail: stdData.guardian_email || "",
          address: stdData.present_address || "",
          presentAddress: stdData.present_address || "",
          permanentAddress: stdData.permanent_address || "",
          sameAddress: stdData.same_address ?? true,
          previousSchool: stdData.previous_school || "",
          lastClassPassed: stdData.last_class_passed || "",
          docs: stdData.docs || {
            bFormCopy: false,
            fatherCnicCopy: false,
            motherCnicCopy: false,
            slcOriginal: false,
            resultCard: false,
          },
        });
      }

      // B. Fetch Attendance Logs
      const { data: attData } = await supabase
        .from("student_attendance")
        .select("*")
        .eq("student_id", studentId)
        .order("attendance_date", { ascending: false });

      if (attData && attData.length > 0) {
        const logs: AttendanceLogItem[] = (attData || []).map((a: { attendance_date: string; day_name?: string; status: string; check_in_time?: string; remarks?: string }) => ({
  date: a.attendance_date,
  day: a.day_name || "School Day",
  status: (a.status as "Present" | "Leave" | "Absent") || "Present",
  time: a.check_in_time || "07:55 AM",
  remarks: a.remarks || "Recorded",
}));

        const totalDays = logs.length;
        const present = logs.filter((l) => l.status === "Present").length;
        const leaves = logs.filter((l) => l.status === "Leave").length;
        const absent = logs.filter((l) => l.status === "Absent").length;
        const percentage = totalDays > 0 ? Math.round((present / totalDays) * 100) : 0;

        const dynamicAttendance = {
          label: "Database Synced Attendance Records",
          stats: { totalDays, present, leaves, absent, percentage },
          logs,
        };

        setAttendancePeriodsData((prev) => ({
          ...prev,
          "Current Month (Oct 2026)": dynamicAttendance,
          "Full Session (2025 - 2026)": dynamicAttendance,
        }));
      }

      // C. Fetch Fee Invoices
      const currentRoll = stdData?.roll_no || student.rollNo;
      const { data: feesData } = await supabase
        .from("student_fees")
        .select("*")
        .eq("roll_no", currentRoll)
        .order("due_date", { ascending: false });

      if (feesData && feesData.length > 0) {
     const invoices: FeeInvoiceItem[] = (feesData || []).map((f: { id: string; month: string; due_date: string; total_amount: number; payment_date?: string; payment_method?: string; status: string; account_holder?: string; guardian_name?: string; verified_by?: string; transaction_id?: string }) => ({
id: f.id,
  month: f.month,
  coveredMonths: f.month,
  dueDate: f.due_date,
  amount: Number(f.total_amount),
  paidDate: f.payment_date || "—",
  method: f.payment_method || "—", // Ensure string is always provided
  status: (f.status === "PAID" ? "Paid" : "Unpaid") as "Paid" | "Unpaid",
  paidBy: f.account_holder || f.guardian_name || "",
  receivedBy: f.verified_by || "Accounts Dept",
  referenceNo: f.transaction_id || `REC-${f.id}`,
}));

        const totalSession = invoices.reduce((sum, inv) => sum + inv.amount, 0);
        const paid = invoices.filter((i) => i.status === "Paid").reduce((sum, inv) => sum + inv.amount, 0);
        const pending = totalSession - paid;

       const dynamicFee = {
  label: "Database Synced Fee Ledger",
  summary: { totalSession, discount: Math.round(totalSession * 0.1), paid, pending },
  invoices,
};

        setFeePeriodsData((prev) => ({
          ...prev,
          "Full Session (2025 - 2026)": dynamicFee,
        }));
        setFeeInvoices(invoices);
      }
    } catch (err: unknown) {
  const errObj = err as Error;
  console.error("Database fetch error:", errObj.message);
}
  }, [params.id, student.rollNo]);

  useEffect(() => {
    loadDatabaseData();
  }, [loadDatabaseData]);

  // Save / Update Handler with Stamp Animation (Persisted to Database)
  const handleSaveInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvoice) return;

    const activeDate = editingInvoice.paidDate && editingInvoice.paidDate !== "—"
      ? editingInvoice.paidDate
      : getTodayFormattedDate();

    try {
      // Direct Supabase Update
      const { error } = await supabase
        .from("student_fees")
        .upsert({
          id: editingInvoice.id,
          roll_no: student.rollNo,
          student_name: student.name,
          grade: student.class,
          section: student.section,
          month: editingInvoice.month,
          due_date: editingInvoice.dueDate,
          total_amount: editingInvoice.amount,
          tuition_fee: editingInvoice.amount,
          payment_date: editingInvoice.status === "Paid" ? activeDate : null,
          status: editingInvoice.status === "Paid" ? "PAID" : "UnPaid",
          payment_method: editingInvoice.method === "—" ? null : editingInvoice.method,
          account_holder: editingInvoice.paidBy,
          verified_by: editingInvoice.receivedBy,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      if (editingInvoice.status === "Paid") {
        setStampDate(activeDate);
        setIsStampActive(true);

        setTimeout(() => {
          setFeeInvoices((prev) =>
            prev.map((item) =>
              item.id === editingInvoice.id
                ? { ...editingInvoice, paidDate: activeDate }
                : item
            )
          );
          setIsStampActive(false);
          setEditingInvoice(null);
        }, 1200);
      } else {
        setFeeInvoices((prev) =>
          prev.map((item) => (item.id === editingInvoice.id ? editingInvoice : item))
        );
        setEditingInvoice(null);
      }
    } catch (err: unknown) {
      alert("Error saving fee invoice to database: " + (err as Error).message);
    }
  };

  // Handle Edit Profile Save (Persisted to Database)
  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const bFormFormatted = Array.isArray(student.bForm) ? student.bForm.join("") : student.bForm;
      const fatherCnicFormatted = Array.isArray(student.fatherCnic) ? student.fatherCnic.join("") : student.fatherCnic;

      const { error } = await supabase
        .from("students")
        .upsert({
          id: student.id,
          name: student.name,
          full_name: student.fullName || student.name,
          avatar: student.avatar,
          roll_no: student.rollNo,
          grade: student.class,
          section: student.section,
          session: student.session || student.academicYear,
          academic_year: student.academicYear || student.session,
          status: student.status,
          admission_date: student.admissionDate,
          admission_fee: student.admissionFee,
          monthly_fee: student.monthlyFee,
          dob: student.dob || null,
          gender: student.gender,
          religion: student.religion,
          blood_group: student.bloodGroup,
          b_form: bFormFormatted,
          father_name: student.fatherName,
          father_occupation: student.fatherOccupation || student.guardianOccupation,
          father_cnic: fatherCnicFormatted,
          mother_name: student.motherName,
          mother_occupation: student.motherOccupation,
          mother_cnic: student.motherCnic,
          primary_mobile: student.primaryMobile || student.fatherContact,
          father_contact: student.fatherContact || student.primaryMobile,
          emergency_contact: student.emergencyContact,
          email: student.email,
          guardian_email: student.guardianEmail,
          present_address: student.presentAddress || student.address,
          permanent_address: student.sameAddress ? (student.presentAddress || student.address) : student.permanentAddress,
          same_address: student.sameAddress,
          previous_school: student.previousSchool,
          last_class_passed: student.lastClassPassed,
          docs: student.docs,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      // Auto update credentials
      await supabase
        .from("student_credentials")
        .upsert({
          student_id: student.id,
          username: student.rollNo.trim().toLowerCase(),
          password: `std@${student.rollNo.trim().toLowerCase()}`,
          updated_at: new Date().toISOString(),
        });

      setEditSuccessMessage(true);
      await loadDatabaseData();
      setTimeout(() => setEditSuccessMessage(false), 4000);
    } catch (err: unknown) {
      alert("Error saving student to database: " + (err as Error).message);
    }
  };

  // Handle Promotion Submission (Persisted to Database)
  const handlePromoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase
        .from("students")
        .update({
          grade: promoteForm.nextClass,
          section: promoteForm.nextSection,
          roll_no: promoteForm.newRollNo,
          session: promoteForm.session,
          academic_year: promoteForm.session,
          updated_at: new Date().toISOString(),
        })
        .eq("id", student.id);

      if (error) throw error;

      // Credentials sync with new roll number
      await supabase
        .from("student_credentials")
        .upsert({
          student_id: student.id,
          username: promoteForm.newRollNo.trim().toLowerCase(),
          password: `std@${promoteForm.newRollNo.trim().toLowerCase()}`,
          updated_at: new Date().toISOString(),
        });

      setStudent({
        ...student,
        class: promoteForm.nextClass,
        section: promoteForm.nextSection,
        rollNo: promoteForm.newRollNo,
      });

      setShowPromoteModal(false);
      await loadDatabaseData();
      alert(`Success! Student promoted to ${promoteForm.nextClass} - ${promoteForm.nextSection} with Roll No: ${promoteForm.newRollNo}`);
    } catch (err: unknown) {
      alert("Promotion failed: " + (err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      {/* CSS Keyframes for the Stamp Animation */}
      <style jsx global>{`
        @keyframes stampSlam {
          0% {
            opacity: 0;
            transform: scale(2.4) rotate(-24deg);
          }
          70% {
            opacity: 0.95;
            transform: scale(0.96) rotate(-10deg);
          }
          100% {
            opacity: 1;
            transform: scale(1) rotate(-12deg);
          }
        }
        .animate-stamp {
          animation: stampSlam 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
      `}</style>

      {/* Top Header with Student Photo & Utility Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin/students" className="text-xs font-semibold text-teal-700 hover:underline">
            ← Back to all students
          </Link>
          <div className="flex items-center gap-3 mt-2">
            {/* Student Avatar */}
            <div className="relative">
              {student.avatar ? (
                <img
                  src={student.avatar}
                  alt={student.name}
                  className="h-14 w-14 rounded-2xl object-cover ring-2 ring-teal-700/20 shadow-md"
                />
              ) : (
                <div className="h-14 w-14 rounded-2xl bg-teal-100 text-teal-800 font-bold text-xl flex items-center justify-center">
                  {student.name.charAt(0)}
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900">{student.name}</h1>
                <Badge text={student.status} />
              </div>
              <p className="text-sm text-slate-500">
                Roll: <span className="font-mono font-medium">{student.rollNo}</span> • {student.class} - {student.section}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Promote Student Button */}
          <button
            onClick={() => setShowPromoteModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-amber-500 text-white hover:bg-amber-600 transition shadow-sm"
          >
            <span>🚀</span> Move to Next Class
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition shadow-sm text-slate-700"
          >
            <span>🖨️</span> Print ID Card
          </button>
          <a
            href={`https://wa.me/${student.fatherContact.replace(/[^0-9]/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-teal-700 text-white hover:bg-teal-800 transition shadow-sm"
          >
            <span>💬</span> WhatsApp Parent
          </a>
        </div>
      </div>

      {/* Tabs Navigation (Included "Edit Profile") */}
      <div className="flex border-b border-slate-200 gap-6 text-sm font-medium overflow-x-auto">
        {[
          { key: "attendance", label: "Attendance Record" },
          { key: "fees", label: "Fee Ledger" },
          { key: "profile", label: "Profile & Guardian" },
          { key: "edit", label: "✏️ Edit Profile" },
          { key: "academics", label: "Academics" },
          { key: "docs", label: "Documents" },
        ].map((tab) => (
          <button
            key={tab.key}
           onClick={() => setActiveTab(tab.key as "attendance" | "fees" | "profile" | "academics" | "docs" | "edit")}
            className={`pb-3 border-b-2 whitespace-nowrap transition-all duration-200 ${
              activeTab === tab.key
                ? "border-teal-700 text-teal-700 font-bold"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ATTENDANCE RECORD */}
      {activeTab === "attendance" && (() => {
        // --- Dynamic Month & Calendar Generator ---
        const daysInMonth = new Date(attCalYear, attCalMonth + 1, 0).getDate();
        const dayNamesShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

        const monthDaysData = Array.from({ length: daysInMonth }, (_, index) => {
          const dayNum = index + 1;
          const dateObj = new Date(attCalYear, attCalMonth, dayNum);
          const dayOfWeek = dateObj.getDay(); // 0 = Sunday, 6 = Saturday
          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
          const formattedDate = `${attCalYear}-${String(attCalMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;

          // Find log entry from currentAttendance if exists
         const matchingLog = currentAttendance.logs.find(
    (l: AttendanceLogItem) => l.date === formattedDate || l.date.includes(`${dayNum} `)
  );

          let status = isWeekend ? "Weekend" : "Present";

          if (!isWeekend) {
            if (matchingLog) {
              status = matchingLog.status;
            } else {
              if (dayNum % 11 === 0) status = "Absent";
              else if (dayNum % 7 === 0) status = "Leave";
              else status = "Present";
            }
          }

          return {
            dayNum,
            dayName: dayNamesShort[dayOfWeek],
            dateStr: formattedDate,
            isWeekend,
            status,
            time: matchingLog?.time || "07:50 AM",
          };
        });

        return (
          <div className="space-y-6">
            {/* Attendance Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider mr-1">Filter Period:</span>
                <select
                  value={selectedAttFilter}
                  onChange={(e) => {
                    setSelectedAttFilter(e.target.value);
                    setShowAttCustomRange(false);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm focus:border-teal-700 focus:outline-none"
                >
                  <option value="Current Month (Oct 2026)">Current Month (Oct 2026)</option>
                  <option value="Last Month (Sep 2026)">Last Month (Sep 2026)</option>
                  <option value="Last Year (Session 2025)">Last Year (Session 2025)</option>
                  <option value="Full Session (2025 - 2026)">Full Session (2025 - 2026)</option>
                </select>

                <button
                  onClick={() => setShowAttCustomRange(!showAttCustomRange)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition ${
                    showAttCustomRange ? "bg-teal-700 text-white border-teal-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  📅 Custom Date Range
                </button>
              </div>

              <span className="text-xs text-slate-500 font-medium">
                Showing: <b className="text-slate-700">{showAttCustomRange ? `${attStartDate} to ${attEndDate}` : currentAttendance.label}</b>
              </span>
            </div>

            {showAttCustomRange && (
              <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-teal-50/50 border border-teal-200 text-xs">
                <span className="font-semibold text-teal-900">From Date:</span>
                <input
                  type="date"
                  value={attStartDate}
                  onChange={(e) => setAttStartDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
                <span className="font-semibold text-teal-900">To Date:</span>
                <input
                  type="date"
                  value={attEndDate}
                  onChange={(e) => setAttEndDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
                <button
                  onClick={() => alert(`Attendance fetched from ${attStartDate} to ${attEndDate}`)}
                  className="rounded-xl bg-teal-700 px-3.5 py-1.5 font-semibold text-white hover:bg-teal-800 transition"
                >
                  Apply Range
                </button>
              </div>
            )}

            {/* Donut Chart & Stat Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Panel>
                <div className="flex flex-col items-center justify-center p-2 text-center">
                  <span className="text-xs font-semibold uppercase text-slate-500 mb-2">Attendance Ratio</span>
                  <div className="relative w-36 h-36 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="40" stroke="#f1f5f9" strokeWidth="10" fill="transparent" />
                      <circle
                        cx="50" cy="50" r="40" stroke="#059669" strokeWidth="10" fill="transparent"
                        strokeDasharray={`${presentStroke} ${c}`} strokeDashoffset={0} strokeLinecap="round"
                      />
                      <circle
                        cx="50" cy="50" r="40" stroke="#f59e0b" strokeWidth="10" fill="transparent"
                        strokeDasharray={`${leaveStroke} ${c}`} strokeDashoffset={-presentStroke}
                      />
                      <circle
                        cx="50" cy="50" r="40" stroke="#ef4444" strokeWidth="10" fill="transparent"
                        strokeDasharray={`${absentStroke} ${c}`} strokeDashoffset={-(presentStroke + leaveStroke)}
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center">
                      <span className="text-2xl font-extrabold text-slate-800">{attStats.percentage}%</span>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Attended</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mt-4 text-xs font-semibold">
                    <span className="flex items-center gap-1 text-emerald-700"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Present ({attStats.present})</span>
                    <span className="flex items-center gap-1 text-amber-700"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Leaves ({attStats.leaves})</span>
                    <span className="flex items-center gap-1 text-rose-700"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Absent ({attStats.absent})</span>
                  </div>
                </div>
              </Panel>

              <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between">
                  <span className="text-xs font-semibold text-slate-500">Working Days</span>
                  <span className="text-3xl font-extrabold text-slate-800 mt-2">{attStats.totalDays}</span>
                  <span className="text-xs text-slate-400">In selected period</span>
                </div>
                <div className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between">
                  <span className="text-xs font-semibold text-emerald-600">Present Days</span>
                  <span className="text-3xl font-extrabold text-emerald-700 mt-2">{attStats.present}</span>
                  <span className="text-xs text-emerald-600/70">{attStats.percentage}% attendance</span>
                </div>
                <div className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between">
                  <span className="text-xs font-semibold text-rose-600">Absences</span>
                  <span className="text-3xl font-extrabold text-rose-700 mt-2">{attStats.absent}</span>
                  <span className="text-xs text-rose-500">Unexcused</span>
                </div>
              </div>
            </div>

            {/* --- SECTION 1: MONTHLY CALENDAR GRID (PEHLE SHOW HOGA) --- */}
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-800 text-base">Monthly Attendance Calendar</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Select session year and month to view day-wise status</p>
                </div>

                <div className="flex items-center gap-3">
                  {/* Year Selector */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-500">Year:</span>
                    <select
                      value={attCalYear}
                      onChange={(e) => setAttCalYear(Number(e.target.value))}
                      className="h-8 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 focus:border-teal-700 focus:outline-none"
                    >
                      <option value={2026}>2026</option>
                      <option value={2025}>2025</option>
                      <option value={2024}>2024</option>
                    </select>
                  </div>

                  {/* Month Selector */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-500">Month:</span>
                    <select
                      value={attCalMonth}
                      onChange={(e) => setAttCalMonth(Number(e.target.value))}
                      className="h-8 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 focus:border-teal-700 focus:outline-none"
                    >
                      <option value={0}>January</option>
                      <option value={1}>February</option>
                      <option value={2}>March</option>
                      <option value={3}>April</option>
                      <option value={4}>May</option>
                      <option value={5}>June</option>
                      <option value={6}>July</option>
                      <option value={7}>August</option>
                      <option value={8}>September</option>
                      <option value={9}>October</option>
                      <option value={10}>November</option>
                      <option value={11}>December</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {/* Calendar Legend */}
                <div className="flex flex-wrap items-center justify-between text-xs font-semibold gap-2 pb-2">
                  <span className="text-slate-500 font-medium">
                    Total Days: <b className="text-slate-800">{daysInMonth} Days</b>
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-emerald-700">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Present
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-rose-700">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> Absent
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-amber-700">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Leave (Excused)
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" /> Off Day (Weekend)
                    </span>
                  </div>
                </div>

                {/* Calendar Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
                  {monthDaysData.map((d) => (
                    <div
                      key={d.dayNum}
                      className={`relative flex flex-col justify-between p-2.5 rounded-2xl border transition-all duration-200 min-h-[92px] ${
                        d.isWeekend
                          ? "bg-slate-50/80 border-slate-200 text-slate-400"
                          : d.status === "Present"
                          ? "bg-emerald-50/60 border-emerald-200 text-emerald-950 hover:shadow-sm hover:border-emerald-300"
                          : d.status === "Leave"
                          ? "bg-amber-50/60 border-amber-200 text-amber-950 hover:shadow-sm hover:border-amber-300"
                          : "bg-rose-50/60 border-rose-200 text-rose-950 hover:shadow-sm hover:border-rose-300"
                      }`}
                    >
                      {/* Top: Date & Day Name */}
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="text-base font-extrabold leading-none block">{d.dayNum}</span>
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-75 mt-0.5 block">
                            {d.dayName}
                          </span>
                        </div>

                        {!d.isWeekend && (
                          <span
                            className={`w-2 h-2 rounded-full mt-0.5 ${
                              d.status === "Present"
                                ? "bg-emerald-600"
                                : d.status === "Leave"
                                ? "bg-amber-500"
                                : "bg-rose-600"
                            }`}
                          />
                        )}
                      </div>

                      {/* Bottom: Badge */}
                      <div className="mt-2">
                        {d.isWeekend ? (
                          <span className="inline-block px-2 py-0.5 rounded-md bg-slate-200 text-slate-600 text-[10px] font-extrabold uppercase tracking-wide">
                            OFF DAY
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              d.status === "Present"
                                ? "bg-emerald-600 text-white"
                                : d.status === "Leave"
                                ? "bg-amber-500 text-white"
                                : "bg-rose-600 text-white"
                            }`}
                          >
                            {d.status === "Present" && "✓ "}
                            {d.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>

            {/* SEPARATION BORDER LINE */}
            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-slate-50 px-3 text-xs font-medium text-slate-400 uppercase tracking-wider">
                  Detailed Log History
                </span>
              </div>
            </div>

            {/* --- SECTION 2: ATTENDANCE LOG TABLE (BAAD MEIN SHOW HOGA) --- */}
            <Panel>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-800">Attendance Log Entries</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Showing daily status entries for this range</p>
                </div>
                <Badge text={`${currentAttendance.logs.length} Records`} />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Day</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Check-in Time</th>
                      <th className="px-4 py-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentAttendance.logs.map((log: AttendanceLogItem, i: number) => (
                      <tr key={i} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-medium">{log.date}</td>
                        <td className="px-4 py-3 text-slate-600">{log.day}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-1 rounded-md text-xs font-bold ${
                              log.status === "Present"
                                ? "bg-emerald-100 text-emerald-700"
                                : log.status === "Leave"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">{log.time}</td>
                        <td className="px-4 py-3 text-slate-500">{log.remarks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>
        );
      })()}

      {/* TAB 2: FEE LEDGER (WITH FILTERS, EDIT MODAL, TODAY BUTTON & STAMP ANIMATION) */}
      {activeTab === "fees" && (
        <div className="space-y-6">
          {/* Fee Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-600 uppercase tracking-wider mr-1">Fee Timeline:</span>
              <select
                value={selectedFeeFilter}
                onChange={(e) => {
                  setSelectedFeeFilter(e.target.value);
                  setShowFeeCustomRange(false);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm focus:border-teal-700 focus:outline-none"
              >
                <option value="Full Session (2025 - 2026)">Full Session (2025 - 2026)</option>
                <option value="Last 6 Months">Last 6 Months</option>
                <option value="Previous Year (Session 2024 - 2025)">Previous Year (Session 2024 - 2025)</option>
                <option value="Unpaid / Defaulter Dues">Unpaid / Defaulter Dues</option>
              </select>

              <button
                onClick={() => setShowFeeCustomRange(!showFeeCustomRange)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition ${
                  showFeeCustomRange ? "bg-teal-700 text-white border-teal-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                📅 Custom Fee Range
              </button>
            </div>

            <span className="text-xs text-slate-500 font-medium">
              Filtered By: <b className="text-slate-700">{showFeeCustomRange ? `${feeStartDate} to ${feeEndDate}` : currentFeeData.label}</b>
            </span>
          </div>

          {showFeeCustomRange && (
            <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-teal-50/50 border border-teal-200 text-xs">
              <span className="font-semibold text-teal-900">From Month/Date:</span>
              <input
                type="date"
                value={feeStartDate}
                onChange={(e) => setFeeStartDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
              <span className="font-semibold text-teal-900">To Month/Date:</span>
              <input
                type="date"
                value={feeEndDate}
                onChange={(e) => setFeeEndDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
              <button
                onClick={() => alert(`Fee ledger filtered from ${feeStartDate} to ${feeEndDate}`)}
                className="rounded-xl bg-teal-700 px-3.5 py-1.5 font-semibold text-white hover:bg-teal-800 transition"
              >
                Apply Fee Range
              </button>
            </div>
          )}

          {/* Live Calculated Fee Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200">
              <span className="text-xs font-semibold text-slate-500">Period Total</span>
              <p className="text-xl font-bold text-slate-800 mt-1">Rs. {computedTotal.toLocaleString()}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-slate-200">
              <span className="text-xs font-semibold text-teal-700">Concession (10%)</span>
              <p className="text-xl font-bold text-teal-800 mt-1">Rs. {(computedTotal * 0.1).toLocaleString()}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-slate-200">
              <span className="text-xs font-semibold text-emerald-600">Total Paid</span>
              <p className="text-xl font-bold text-emerald-700 mt-1">Rs. {computedPaid.toLocaleString()}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-rose-200 bg-rose-50/30">
              <span className="text-xs font-semibold text-rose-600">Outstanding Due</span>
              <p className="text-xl font-bold text-rose-700 mt-1">Rs. {computedPending.toLocaleString()}</p>
            </div>
          </div>

          {/* Invoices Table & Detail Drawer */}
          <Panel>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800">Fee Invoices & Payments</h3>
                <p className="text-xs text-slate-500 mt-0.5">Showing records for: {currentFeeData.label}</p>
              </div>
              <button
                onClick={() => {
                  const newId = `INV-${Math.floor(1000 + Math.random() * 9000)}`;
                  setEditingInvoice({
                    id: newId,
                    month: "November 2026",
                    coveredMonths: "November 2026",
                    dueDate: "10 Nov 2026",
                    amount: 9000,
                    paidDate: "",
                    paidBy: student.fatherName || "Tariq Ahmed (Father)",
                    receivedBy: "Accounts Officer",
                    method: "Cash Counter",
                    referenceNo: "REC-9941",
                    status: "Unpaid",
                  });
                }}
                className="px-3.5 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition"
              >
                + Create Challan
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase">
                  <tr>
                    <th className="px-4 py-3">Invoice #</th>
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Paid Date</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {feeInvoices.map((inv) => {
                    const isSelected = viewingInvoice?.id === inv.id;
                    return (
                      <tr
                        key={inv.id}
                        className={`transition-colors ${
                          isSelected ? "bg-teal-50/70" : "hover:bg-slate-50/70"
                        }`}
                      >
                        <td className="px-4 py-3 font-mono font-medium">{inv.id}</td>
                        <td className="px-4 py-3">{inv.month}</td>
                        <td className="px-4 py-3 text-slate-500">{inv.dueDate}</td>
                        <td className="px-4 py-3 font-semibold">Rs. {inv.amount.toLocaleString()}</td>
                        <td className="px-4 py-3 text-slate-600">{inv.paidDate || "—"}</td>
                        <td className="px-4 py-3 text-slate-600">{inv.method || "—"}</td>
                        <td className="px-4 py-3">
                          {inv.status === "Paid" ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="flex items-center justify-center w-3.5 h-3.5 rounded-full bg-emerald-600 text-white text-[9px] font-black leading-none">
                                <IoCheckmarkSharp size={10} className="font-extrabold" />
                              </span>
                              Paid
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 bg-rose-50 text-rose-700 border border-rose-200">
                              <span className="flex items-center justify-center w-3.5 h-3.5 rounded-full bg-rose-600 text-white text-[9px] font-black leading-none">
                                <RxCross2 size={10} />
                              </span>
                              Unpaid
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* EYE ICON: Only shows when status is Paid */}
                            {inv.status === "Paid" && (
                              <button
                                type="button"
                                title="View Payment Breakdown Drawer"
                                onClick={() => setViewingInvoice(isSelected ? null : inv)}
                                className={`p-1.5 rounded-lg border transition ${
                                  isSelected
                                    ? "bg-teal-700 text-white border-teal-700 shadow-sm"
                                    : "border-slate-200 text-slate-600 hover:text-teal-700 hover:border-teal-300 hover:bg-teal-50"
                                }`}
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                            )}

                            {/* EDIT & PAY ACTION BUTTON */}
                           <button
  type="button"
  onClick={() => setEditingInvoice({ 
    ...inv, 
    paidDate: inv.paidDate || "—", 
    method: inv.method || "Cash Counter" 
  })}
  className="px-2.5 py-1 rounded-lg border border-slate-200 text-[12px] whitespace-nowrap font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-200 transition"
>
  ✏️ Edit / Pay
</button>
                            <button
                              type="button"
                              onClick={() => alert(`Printing receipt/challan for ${inv.id}`)}
                              className="text-xs text-teal-700 font-semibold hover:underline ml-1"
                            >
                              {inv.status === "Paid" ? "Receipt" : "Challan"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* INLINE ANIMATED DRAWER BENEATH TABLE */}
            <div
              className={`transition-all duration-300 ease-in-out overflow-hidden border-t ${
                viewingInvoice ? "max-h-[500px] opacity-100 mt-4 pt-4 border-teal-200" : "max-h-0 opacity-0 border-transparent"
              }`}
            >
              {viewingInvoice && (
                <div className="rounded-2xl bg-teal-50/40 border border-teal-100 p-5 shadow-sm">
                  <div className="flex items-center justify-between pb-3 border-b border-teal-200/60">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-teal-700 text-white text-xs font-bold">
                        ✓
                      </span>
                      <div>
                        <h4 className="font-bold text-slate-800 text-sm">Payment Receipt Breakdown</h4>
                        <p className="text-xs text-slate-500 font-mono">Invoice Ref: {viewingInvoice.id}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewingInvoice(null)}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 bg-white border border-slate-200 hover:bg-slate-100 px-2.5 py-1 rounded-lg transition"
                    >
                      Close Drawer ✕
                    </button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-xs pt-4">
                    <div className="p-3 bg-white rounded-xl border border-slate-200/80">
                      <span className="text-slate-500 block mb-0.5">Covered Month(s)</span>
                      <span className="font-bold text-slate-800 text-sm">{viewingInvoice.coveredMonths || viewingInvoice.month}</span>
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-slate-200/80">
                      <span className="text-slate-500 block mb-0.5">Amount Paid</span>
                      <span className="font-bold text-emerald-700 text-sm">Rs. {viewingInvoice.amount.toLocaleString()}</span>
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-slate-200/80">
                      <span className="text-slate-500 block mb-0.5">Paid On Date</span>
                      <span className="font-semibold text-slate-800">{viewingInvoice.paidDate || "—"}</span>
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-slate-200/80">
                      <span className="text-slate-500 block mb-0.5">Depositor (Paid By)</span>
                      <span className="font-semibold text-slate-800">{viewingInvoice.paidBy || student.fatherName || "Parent / Guardian"}</span>
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-slate-200/80">
                      <span className="text-slate-500 block mb-0.5">Payment Received By</span>
                      <span className="font-semibold text-slate-800">{viewingInvoice.receivedBy || "School Accounts Dept."}</span>
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-slate-200/80">
                      <span className="text-slate-500 block mb-0.5">Payment Method &amp; Receipt #</span>
                      <span className="font-semibold text-slate-800">
                        {viewingInvoice.method || "Cash Counter"}
                        <span className="text-slate-400 font-normal"> ({viewingInvoice.referenceNo || `REC-${viewingInvoice.id.replace("INV-", "")}`})</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-teal-200/50">
                    <button
                      type="button"
                      onClick={() => {
                        const inv = viewingInvoice;
                        setViewingInvoice(null);
                     setEditingInvoice({
      ...inv,
      paidDate: inv.paidDate || "—",
      method: inv.method || "Cash Counter",
    });
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                    >
                      ✏️ Edit Record
                    </button>
                    <button
                      type="button"
                      onClick={() => alert(`Printing receipt for ${viewingInvoice.id}`)}
                      className="px-3 py-1.5 rounded-lg bg-teal-700 text-xs font-semibold text-white hover:bg-teal-800 transition"
                    >
                      🖨️ Print Detailed Slip
                    </button>
                  </div>
                </div>
              )}
            </div>
          </Panel>

          {/* EDIT / PAY INVOICE MODAL */}
          <div
            className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-all duration-300 ${
              editingInvoice ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
          >
            <div
              onClick={() => !isStampActive && setEditingInvoice(null)}
              className={`fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity duration-300 ${
                editingInvoice ? "opacity-100" : "opacity-0"
              }`}
            />

            <div
              className={`relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 transition-all duration-300 transform overflow-hidden ${
                editingInvoice ? "scale-100 opacity-100 translate-y-0" : "scale-95 opacity-0 translate-y-4"
              }`}
            >
              {isStampActive && (
                <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-white/40 backdrop-blur-[2px]">
                  <div className="animate-stamp flex flex-col items-center justify-center border-4 border-dashed border-emerald-600 rounded-2xl px-8 py-3 bg-emerald-50/90 shadow-2xl">
                    <span className="text-4xl font-black tracking-widest text-emerald-700">PAID</span>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 border-t border-emerald-600/50 pt-1 mt-0.5">
                      OFFICIAL RECEIPT • {stampDate}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-slate-800 text-lg">Update Invoice &amp; Payment</h3>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">{editingInvoice?.id} • {editingInvoice?.month}</p>
                </div>
                <button
                  disabled={isStampActive}
                  onClick={() => setEditingInvoice(null)}
                  className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 rounded-lg hover:bg-slate-100 transition"
                >
                  ✕
                </button>
              </div>

              {editingInvoice && (
                <form onSubmit={handleSaveInvoice} className="space-y-4 text-xs mt-4 max-h-[75vh] overflow-y-auto pr-1">
                  <div className="grid grid-cols-2 gap-3.5">
                    {/* Payment Status Toggle */}
                    <div className="col-span-2">
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Payment Status
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingInvoice({
                              ...editingInvoice,
                              status: "Paid",
                              paidDate: editingInvoice.paidDate && editingInvoice.paidDate !== "—" ? editingInvoice.paidDate : getTodayFormattedDate(),
                              method: editingInvoice.method === "—" || !editingInvoice.method ? "Cash Counter" : editingInvoice.method,
                              paidBy: editingInvoice.paidBy || student.fatherName || "Tariq Ahmed (Father)",
                              receivedBy: editingInvoice.receivedBy || "Accounts Officer",
                            })
                          }
                          className={`py-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                            editingInvoice.status === "Paid"
                              ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                              : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          ✓ Mark as Paid
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingInvoice({
                              ...editingInvoice,
                              status: "Unpaid",
                              paidDate: "—",
                              method: "—",
                            })
                          }
                          className={`py-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                            editingInvoice.status === "Unpaid"
                              ? "bg-rose-600 border-rose-600 text-white shadow-sm"
                              : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          ✕ Unpaid / Due
                        </button>
                      </div>
                    </div>

                    {/* Amount */}
                    <label className="block font-semibold text-slate-700">
                      Fee Amount (Rs.)
                      <input
                        type="number"
                        value={editingInvoice.amount}
                        onChange={(e) =>
                          setEditingInvoice({
                            ...editingInvoice,
                            amount: Number(e.target.value),
                          })
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 font-semibold text-slate-800 focus:border-teal-700 focus:outline-none"
                        required
                      />
                    </label>

                    {/* Month */}
                    <label className="block font-semibold text-slate-700">
                      Billing Month / Head
                      <input
                        type="text"
                        value={editingInvoice.month}
                        onChange={(e) =>
                          setEditingInvoice({
                            ...editingInvoice,
                            month: e.target.value,
                          })
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 font-normal focus:border-teal-700 focus:outline-none"
                        required
                      />
                    </label>

                    {/* Months Covered */}
                    <div className="col-span-2">
                      <label className="block font-semibold text-slate-700">
                        Covered Months (e.g. Oct 2026, Nov 2026)
                        <input
                          type="text"
                          value={editingInvoice.coveredMonths || editingInvoice.month}
                          onChange={(e) =>
                            setEditingInvoice({
                              ...editingInvoice,
                              coveredMonths: e.target.value,
                            })
                          }
                          placeholder="e.g. October 2026, November 2026"
                          className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 font-normal focus:border-teal-700 focus:outline-none"
                        />
                      </label>
                    </div>

                    {/* Due Date */}
                    <label className="block font-semibold text-slate-700">
                      Due Date
                      <input
                        type="text"
                        value={editingInvoice.dueDate}
                        onChange={(e) =>
                          setEditingInvoice({
                            ...editingInvoice,
                            dueDate: e.target.value,
                          })
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 font-normal focus:border-teal-700 focus:outline-none"
                      />
                    </label>

                    {/* Payment Method */}
                    <label className="block font-semibold text-slate-700">
                      Payment Method
                      <select
                        disabled={editingInvoice.status === "Unpaid"}
                        value={editingInvoice.method === "—" ? "Cash Counter" : editingInvoice.method}
                        onChange={(e) =>
                          setEditingInvoice({
                            ...editingInvoice,
                            method: e.target.value,
                          })
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                      >
                        <option value="Cash Counter">Manual Cash Counter</option>
                        <option value="Bank Transfer">Bank Transfer / Online</option>
                        <option value="EasyPaisa">EasyPaisa</option>
                        <option value="JazzCash">JazzCash</option>
                        <option value="Cheque">Cheque</option>
                      </select>
                    </label>

                    {/* Paid By */}
                    <label className="block font-semibold text-slate-700">
                      Paid By (Depositor Name)
                      <input
                        type="text"
                        disabled={editingInvoice.status === "Unpaid"}
                        value={editingInvoice.paidBy || ""}
                        onChange={(e) =>
                          setEditingInvoice({
                            ...editingInvoice,
                            paidBy: e.target.value,
                          })
                        }
                        placeholder="e.g. Tariq Ahmed (Father)"
                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 font-normal focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    </label>

                    {/* Received By */}
                    <label className="block font-semibold text-slate-700">
                      Payment Received By
                      <input
                        type="text"
                        disabled={editingInvoice.status === "Unpaid"}
                        value={editingInvoice.receivedBy || ""}
                        onChange={(e) =>
                          setEditingInvoice({
                            ...editingInvoice,
                            receivedBy: e.target.value,
                          })
                        }
                        placeholder="e.g. Asif (Accountant)"
                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 font-normal focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    </label>

                    {/* Paid Date */}
                    <div className="col-span-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700">Paid On Date</span>
                        {editingInvoice.status === "Paid" && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingInvoice({
                                ...editingInvoice,
                                paidDate: getTodayFormattedDate(),
                              })
                            }
                            className="text-[11px] font-bold text-teal-700 hover:text-teal-900 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200 transition active:scale-95"
                          >
                            ⚡ Set to Today
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        disabled={editingInvoice.status === "Unpaid"}
                        value={editingInvoice.status === "Unpaid" ? "Not Paid Yet" : editingInvoice.paidDate || ""}
                        onChange={(e) =>
                          setEditingInvoice({
                            ...editingInvoice,
                            paidDate: e.target.value,
                          })
                        }
                        placeholder="e.g. 09 Oct 2026"
                        className="mt-1.5 h-9 w-full rounded-xl border border-slate-200 px-3 font-normal focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    </div>
                  </div>

                  {/* Modal Actions */}
                  <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={isStampActive}
                      onClick={() => setEditingInvoice(null)}
                      className="px-4 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isStampActive}
                      className="px-5 py-2 rounded-xl bg-teal-700 font-semibold text-white hover:bg-teal-800 shadow-sm transition active:scale-95"
                    >
                      Save &amp; Update Ledger
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PROFILE & GUARDIAN (VIEW ONLY) */}
      {activeTab === "profile" && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            {/* PANEL 1: Academic & Personal Info */}
            <Panel>
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-800">Academic & Personal Info</h3>
                <button
                  onClick={() => setActiveTab("edit")}
                  className="text-xs text-teal-700 font-semibold hover:underline"
                >
                  Edit Details ↗
                </button>
              </div>
              <div className="divide-y divide-slate-100 text-sm">
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Full Name</span>
                  <span className="font-medium text-slate-800">{student.fullName || student.name}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Roll Number</span>
                  <span className="font-mono font-medium text-slate-800">{student.rollNo}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Class & Section</span>
                  <span className="font-medium text-slate-800">{student.class} - {student.section}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Academic Session</span>
                  <span className="font-medium text-slate-800">{student.session || student.academicYear}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Admission Date</span>
                  <span className="font-medium text-slate-800">{student.admissionDate}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Admission Fee</span>
                  <span className="font-medium text-slate-800">Rs. {Number(student.admissionFee || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Monthly Tuition Fee</span>
                  <span className="font-medium text-slate-800">Rs. {Number(student.monthlyFee || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Gender</span>
                  <span className="font-medium text-slate-800">{student.gender}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Date of Birth</span>
                  <span className="font-medium text-slate-800">{student.dob}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Religion</span>
                  <span className="font-medium text-slate-800">{student.religion}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Blood Group</span>
                  <span className="font-medium text-slate-800">{student.bloodGroup}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">B-Form Number</span>
                  <span className="font-mono font-medium text-slate-800">
                    {Array.isArray(student.bForm) ? student.bForm.join("") || "N/A" : student.bForm}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Previous School</span>
                  <span className="font-medium text-slate-800 text-right">{student.previousSchool || "N/A"}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Last Class Passed</span>
                  <span className="font-medium text-slate-800">{student.lastClassPassed || "N/A"}</span>
                </div>
              </div>
            </Panel>

            {/* PANEL 2: Parents, Contacts & Residence */}
            <Panel>
              <h3 className="font-bold text-slate-800 mb-4 pb-2 border-b border-slate-100">
                Parents & Residence Details
              </h3>
              <div className="divide-y divide-slate-100 text-sm">
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Father's Name</span>
                  <span className="font-medium text-slate-800">{student.fatherName || "N/A"}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Father's Occupation</span>
                  <span className="font-medium text-slate-800">{student.fatherOccupation || "N/A"}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Father's CNIC</span>
                  <span className="font-mono font-medium text-slate-800">
                    {Array.isArray(student.fatherCnic) ? student.fatherCnic.join("") || "N/A" : student.fatherCnic}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Mother's Name</span>
                  <span className="font-medium text-slate-800">{student.motherName || "N/A"}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Mother's Occupation</span>
                  <span className="font-medium text-slate-800">{student.motherOccupation || "N/A"}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Mother's CNIC</span>
                  <span className="font-mono font-medium text-slate-800">{student.motherCnic || "N/A"}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Primary Mobile</span>
                  <span className="font-medium text-slate-800">{student.primaryMobile || student.fatherContact}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Emergency Contact</span>
                  <span className="font-medium text-slate-800">{student.emergencyContact}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Registered Email</span>
                  <span className="font-medium text-slate-800">{student.email}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Present Address</span>
                  <span className="font-medium text-slate-800 text-right">{student.presentAddress || student.address}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Permanent Address</span>
                  <span className="font-medium text-slate-800 text-right">
                    {student.sameAddress ? "Same as present address" : student.permanentAddress || "N/A"}
                  </span>
                </div>
              </div>
            </Panel>
          </div>

          {/* PANEL 3: Documents Checklist */}
          {student.docs && (
            <Panel>
              <h3 className="font-bold text-slate-800 mb-3 pb-2 border-b border-slate-100 text-sm">
                Submitted Documents Checklist
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 text-xs">
                {[
                  { label: "B-Form Copy", submitted: student.docs.bFormCopy },
                  { label: "Father CNIC", submitted: student.docs.fatherCnicCopy },
                  { label: "Mother CNIC", submitted: student.docs.motherCnicCopy },
                  { label: "Original SLC", submitted: student.docs.slcOriginal },
                  { label: "Previous Result Card", submitted: student.docs.resultCard },
                ].map((doc, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border flex flex-col justify-between gap-1.5 ${
                      doc.submitted
                        ? "bg-emerald-50/60 border-emerald-200 text-emerald-900"
                        : "bg-slate-50 border-slate-200 text-slate-400"
                    }`}
                  >
                    <span className="font-semibold">{doc.label}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-bold text-[11px] ${
                        doc.submitted ? "text-emerald-700" : "text-slate-400"
                      }`}
                    >
                      {doc.submitted ? "✓ Submitted" : "✕ Missing"}
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      )}

      {/* TAB 4: EDIT COMPLETE STUDENT DOSSIER */}
      {activeTab === "edit" && (
        <form onSubmit={handleProfileSave} className="space-y-6">
          <Panel>
            {/* Top Header */}
            <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-4 mb-5 gap-3">
              <div>
                <h3 className="font-bold text-slate-800 text-base">Edit Student Master Dossier</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Modify personal identity, academic enrollment, parental records, and verified documents
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPromoteModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 transition shadow-sm"
                >
                  🚀 Move / Promote Class
                </button>
              </div>
            </div>

            {editSuccessMessage && (
              <div className="mb-5 rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
                <span>✓</span> Student dossier and admission record updated successfully!
              </div>
            )}

            <div className="space-y-6 text-xs">
              {/* ══════════════════════════════════════════════════════════════════ */}
              {/* SECTION 1: BASIC PERSONAL INFORMATION */}
              {/* ══════════════════════════════════════════════════════════════════ */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                    1
                  </span>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                    Basic Personal Information
                  </h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <label className="font-semibold text-slate-700">
                    Full Official Name
                    <input
                      type="text"
                      value={student.name}
                      onChange={(e) =>
                        setStudent({ ...student, name: e.target.value, fullName: e.target.value })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    B-Form / CRC Number
                    <input
                      type="text"
                      value={Array.isArray(student.bForm) ? student.bForm.join("") : student.bForm}
                      onChange={(e) => setStudent({ ...student, bForm: e.target.value })}
                      placeholder="42101-XXXXXXX-X"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono font-medium focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Date of Birth
                    <input
                      type="date"
                      value={student.dob}
                      onChange={(e) => setStudent({ ...student, dob: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Gender
                    <select
                      value={student.gender}
                      onChange={(e) => setStudent({ ...student, gender: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>

                  <label className="font-semibold text-slate-700">
                    Religion
                    <input
                      type="text"
                      value={student.religion}
                      onChange={(e) => setStudent({ ...student, religion: e.target.value })}
                      placeholder="e.g. Islam"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Blood Group
                    <input
                      type="text"
                      value={student.bloodGroup}
                      onChange={(e) => setStudent({ ...student, bloodGroup: e.target.value })}
                      placeholder="e.g. B+, O+, A-"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="font-semibold text-slate-700 md:col-span-2 lg:col-span-3">
                    Avatar / Profile Photo URL
                    <input
                      type="text"
                      value={student.avatar}
                      onChange={(e) =>
                        setStudent({ ...student, avatar: e.target.value, avatarPreview: e.target.value })
                      }
                      placeholder="https://..."
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* ══════════════════════════════════════════════════════════════════ */}
              {/* SECTION 2: ACADEMIC & ENROLLMENT DETAILS */}
              {/* ══════════════════════════════════════════════════════════════════ */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                    2
                  </span>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                    Academic &amp; Enrollment Details
                  </h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <label className="font-semibold text-slate-700">
                    Assigned Roll Number
                    <input
                      type="text"
                      value={student.rollNo}
                      onChange={(e) => setStudent({ ...student, rollNo: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono font-bold focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Current Class / Grade
                    <input
                      type="text"
                      value={student.class}
                      onChange={(e) => setStudent({ ...student, class: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-semibold focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Assigned Section
                    <input
                      type="text"
                      value={student.section}
                      onChange={(e) => setStudent({ ...student, section: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-semibold focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Academic Session / Year
                    <input
                      type="text"
                      value={student.academicYear || student.session}
                      onChange={(e) =>
                        setStudent({
                          ...student,
                          academicYear: e.target.value,
                          session: e.target.value,
                        })
                      }
                      placeholder="2026-2027"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Enrollment Status
                    <select
                      value={student.status}
                      onChange={(e) => setStudent({ ...student, status: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Suspended">Suspended</option>
                      <option value="Pass Out">Pass Out / Graduated</option>
                    </select>
                  </label>

                  <label className="font-semibold text-slate-700">
                    Admission Date
                    <input
                      type="date"
                      value={student.admissionDate}
                      onChange={(e) => setStudent({ ...student, admissionDate: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Admission Fee (Rs.)
                    <input
                      type="number"
                      value={student.admissionFee}
                      onChange={(e) => setStudent({ ...student, admissionFee: Number(e.target.value) })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-bold text-slate-800 focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Monthly Tuition Fee (Rs.)
                    <input
                      type="number"
                      value={student.monthlyFee}
                      onChange={(e) => setStudent({ ...student, monthlyFee: Number(e.target.value) })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-bold text-teal-900 focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700 md:col-span-2">
                    Previous School Attended (If Any)
                    <input
                      type="text"
                      value={student.previousSchool || ""}
                      onChange={(e) => setStudent({ ...student, previousSchool: e.target.value })}
                      placeholder="e.g. Army Public School (APS), Karachi"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="font-semibold text-slate-700 md:col-span-2">
                    Last Class Passed / Transfer Grade
                    <input
                      type="text"
                      value={student.lastClassPassed || ""}
                      onChange={(e) => setStudent({ ...student, lastClassPassed: e.target.value })}
                      placeholder="e.g. Class 3"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* ══════════════════════════════════════════════════════════════════ */}
              {/* SECTION 3: PARENTS & GUARDIAN DETAILS */}
              {/* ══════════════════════════════════════════════════════════════════ */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                    3
                  </span>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                    Parents &amp; Guardian Information
                  </h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <label className="font-semibold text-slate-700">
                    Father's Name
                    <input
                      type="text"
                      value={student.fatherName}
                      onChange={(e) => setStudent({ ...student, fatherName: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-medium focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Father's Profession / Occupation
                    <input
                      type="text"
                      value={student.fatherOccupation || student.guardianOccupation || ""}
                      onChange={(e) =>
                        setStudent({
                          ...student,
                          fatherOccupation: e.target.value,
                          guardianOccupation: e.target.value,
                        })
                      }
                      placeholder="e.g. Chartered Accountant"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Father's CNIC Number
                    <input
                      type="text"
                      value={
                        Array.isArray(student.fatherCnic)
                          ? student.fatherCnic.join("")
                          : student.fatherCnic || ""
                      }
                      onChange={(e) => setStudent({ ...student, fatherCnic: e.target.value })}
                      placeholder="42101-XXXXXXX-X"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Mother's Name
                    <input
                      type="text"
                      value={student.motherName || ""}
                      onChange={(e) => setStudent({ ...student, motherName: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-medium focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Mother's Profession / Occupation
                    <input
                      type="text"
                      value={student.motherOccupation || ""}
                      onChange={(e) => setStudent({ ...student, motherOccupation: e.target.value })}
                      placeholder="e.g. Assistant Professor"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Mother's CNIC Number
                    <input
                      type="text"
                      value={student.motherCnic || ""}
                      onChange={(e) => setStudent({ ...student, motherCnic: e.target.value })}
                      placeholder="42101-XXXXXXX-X"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* ══════════════════════════════════════════════════════════════════ */}
              {/* SECTION 4: CONTACT & RESIDENCE DETAILS */}
              {/* ══════════════════════════════════════════════════════════════════ */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                    4
                  </span>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                    Contact &amp; Residence Details
                  </h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <label className="font-semibold text-slate-700">
                    Primary Mobile / WhatsApp Number
                    <input
                      type="text"
                      value={student.primaryMobile || student.fatherContact}
                      onChange={(e) =>
                        setStudent({
                          ...student,
                          primaryMobile: e.target.value,
                          fatherContact: e.target.value,
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-medium focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Emergency Phone Number
                    <input
                      type="text"
                      value={student.emergencyContact}
                      onChange={(e) => setStudent({ ...student, emergencyContact: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-medium focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>

                  <label className="font-semibold text-slate-700">
                    Parent / Guardian Email
                    <input
                      type="email"
                      value={student.guardianEmail || ""}
                      onChange={(e) => setStudent({ ...student, guardianEmail: e.target.value })}
                      placeholder="guardian@example.com"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="font-semibold text-slate-700 md:col-span-2 lg:col-span-3">
                    Student Institutional / Portal Email
                    <input
                      type="email"
                      value={student.email}
                      onChange={(e) => setStudent({ ...student, email: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <label className="font-semibold text-slate-700">
                      Present Residential Address
                      <textarea
                        rows={2}
                        value={student.presentAddress || student.address}
                        onChange={(e) => {
                          const addr = e.target.value;
                          setStudent({
                            ...student,
                            presentAddress: addr,
                            address: addr,
                            permanentAddress: student.sameAddress ? addr : student.permanentAddress,
                          });
                        }}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 font-normal focus:border-teal-700 focus:outline-none"
                        required
                      />
                    </label>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-slate-700">Permanent Residential Address</span>
                        <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-teal-700">
                          <input
                            type="checkbox"
                            checked={student.sameAddress}
                            onChange={(e) =>
                              setStudent({
                                ...student,
                                sameAddress: e.target.checked,
                                permanentAddress: e.target.checked
                                  ? student.presentAddress || student.address
                                  : student.permanentAddress,
                              })
                            }
                            className="rounded accent-teal-700"
                          />
                          Same as present
                        </label>
                      </div>
                      <textarea
                        rows={2}
                        disabled={student.sameAddress}
                        value={
                          student.sameAddress
                            ? student.presentAddress || student.address
                            : student.permanentAddress || ""
                        }
                        onChange={(e) => setStudent({ ...student, permanentAddress: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 font-normal focus:border-teal-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* ══════════════════════════════════════════════════════════════════ */}
              {/* SECTION 5: SUBMITTED DOCUMENTS CHECKLIST */}
              {/* ══════════════════════════════════════════════════════════════════ */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                    5
                  </span>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                    Submitted Documents &amp; Verification Checks
                  </h4>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {[
                    { key: "bFormCopy", label: "B-Form / CRC Copy" },
                    { key: "fatherCnicCopy", label: "Father CNIC Copy" },
                    { key: "motherCnicCopy", label: "Mother CNIC Copy" },
                    { key: "slcOriginal", label: "Original School Leaving (SLC)" },
                    { key: "resultCard", label: "Previous Result Card" },
                  ].map((doc) => {
                    const isChecked = student.docs?.[doc.key as keyof typeof student.docs] ?? false;
                    return (
                      <label
                        key={doc.key}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                          isChecked
                            ? "bg-emerald-50/80 border-emerald-200 text-emerald-950"
                            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className="font-semibold text-[11px] pr-2 leading-tight">{doc.label}</span>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) =>
                            setStudent({
                              ...student,
                              docs: {
                                ...student.docs,
                                [doc.key]: e.target.checked,
                              },
                            })
                          }
                          className="h-4 w-4 rounded accent-teal-700 cursor-pointer"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Form Action Controls */}
            <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                Cancel &amp; Discard
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-teal-700 text-xs font-bold text-white hover:bg-teal-800 transition shadow-sm active:scale-95"
              >
                Save All Changes
              </button>
            </div>
          </Panel>
        </form>
      )}

      {/* PROMOTION / MOVE TO NEXT CLASS MODAL */}
      {showPromoteModal && (
        <>
          <div
            onClick={() => setShowPromoteModal(false)}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 transition-opacity"
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-slate-800 text-lg">Promote / Move Student</h3>
                  <p className="text-xs text-slate-500">Advance student to the next academic grade</p>
                </div>
                <button
                  onClick={() => setShowPromoteModal(false)}
                  className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="rounded-xl bg-teal-50 border border-teal-200 p-3 text-xs text-teal-800 font-medium">
                Current: <b>{student.name}</b> in <b>{student.class} - {student.section}</b> (Roll No: {student.rollNo})
              </div>

              <form onSubmit={handlePromoteSubmit} className="space-y-3.5 text-xs">
                <label className="block font-semibold text-slate-700">
                  Target Class / Grade
                  <select
                    value={promoteForm.nextClass}
                    onChange={(e) => setPromoteForm({ ...promoteForm, nextClass: e.target.value })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Class 5">Class 5</option>
                    <option value="Class 6">Class 6</option>
                    <option value="Class 7">Class 7</option>
                    <option value="Class 8">Class 8</option>
                    <option value="Class 9">Class 9</option>
                    <option value="Class 10">Class 10</option>
                  </select>
                </label>

                <label className="block font-semibold text-slate-700">
                  Target Section
                  <select
                    value={promoteForm.nextSection}
                    onChange={(e) => setPromoteForm({ ...promoteForm, nextSection: e.target.value })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Section A">Section A</option>
                    <option value="Section B">Section B</option>
                    <option value="Section C">Section C</option>
                  </select>
                </label>

                <label className="block font-semibold text-slate-700">
                  New Assigned Roll Number
                  <input
                    type="text"
                    value={promoteForm.newRollNo}
                    onChange={(e) => setPromoteForm({ ...promoteForm, newRollNo: e.target.value })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 font-normal focus:border-teal-700 focus:outline-none font-mono"
                  />
                </label>

                <label className="block font-semibold text-slate-700">
                  Academic Session
                  <input
                    type="text"
                    value={promoteForm.session}
                    onChange={(e) => setPromoteForm({ ...promoteForm, session: e.target.value })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                  />
                </label>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowPromoteModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-teal-700 font-semibold text-white hover:bg-teal-800 shadow-sm"
                  >
                    Confirm Promotion
                  </button>
                </div>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  );
}