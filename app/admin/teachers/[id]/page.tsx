"use client";

import { useState, useEffect, use, Fragment, useMemo } from "react";
import Link from "next/link";
import { Badge, Panel } from "@/components/portal/ui";
import { IoCheckmarkSharp } from "react-icons/io5";
import { RxCross2 } from "react-icons/rx";
import { supabase } from "@/lib/supabase"; // 👈 Ensure this path matches your project setup

export interface DeductionDetail {
  id: string;
  title: string;
  amount: number;
  reason: string;
}

interface ExamGradingAssignment {
  id: string;
  exam_title: string;
  exam_type: string;
  academic_session: string;
  grade: number;
  section: string;
  subject_name: string;
  total_marks: number;
  passing_marks: number;
  total_students_enrolled: number;
  marks_uploaded_count: number;
  submission_deadline: string;
  updated_at: string;
  created_at: string;
  status: string;
  is_locked: boolean;
}

interface StudentExamMark {
  id: string;
  student_id: string;
  roll_number: string;
  student_name: string;
  obtained_marks: number;
  is_absent: boolean;
  remarks: string;
}

interface TimetableSlot {
  id: string;
  day: string;
  periodNo: number;
  startTime: string;
  endTime: string;
  isBreak?: boolean;
  isFree?: boolean;
  class?: string;
  section?: string;
  subject?: string;
  room?: string;
}

interface TeacherProfileData {
  id?: string;
  name: string;
  fullName: string;
  avatar: string;
  guardianOrHusbandName: string;
  cnic: string;
  dob: string;
  gender: string;
  bloodGroup: string;
  primaryMobile: string;
  email: string;
  currentAddress: string;
  permanentAddress: string;
  address?: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;
  highestQualification: string;
  majorSubject: string;
  certifications: string;
  instituteGraduated: string;
  totalExperience: string;
  previousInstitutes: string;
  relievingLetterStatus: string;
  department: string;
  designation: string;
  classInCharge: string;
  weeklyWorkload: string;
  shiftTiming: string;
  status: "Active" | "On Leave" | "Resigned" | "Suspended" | string;
  assignedSubjects: {
    class: string;
    section: string;
    subject: string;
    periodsPerWeek?: number;
  }[];
  employeeCode: string;
  employmentType: string;
  joiningDate: string;
  probationDuration: string;
  basicSalary: number;
  allowances?: number;
  bankName: string;
  bankAccountTitle: string;
  bankAccountNumber: string;
  bankIban: string;
  docs: {
    photograph?: boolean;
    cnicFrontBack?: boolean;
    degreeTranscripts?: boolean;
    resumeCv?: boolean;
    policeVerification?: boolean;
    relievingLetter?: boolean;
    [key: string]: boolean | undefined;
  };
  systemUsername: string;
  systemRole: string;
  permissions: string;
  restrictedAccess: string;
}

interface DatabaseExamMarkRow {
  id: string;
  student_id: string;
  roll_number: string;
  student_name: string;
  marks_data?: Record<
    string,
    {
      obtained_marks?: number | string;
      is_absent?: boolean | string;
      remarks?: string;
    }
  >;
}

interface SalaryPayslip {
  id: string;
  rawId?: string;
  month: string;
  coveredPeriod?: string;
  disbursementDate: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  netPayable: number;
  paidDate?: string;
  disbursedBy?: string;
  method?: string;
  transactionRef?: string;
  status: "Paid" | "Unpaid" | "Processing" | string;
  receiverBank?: string;
  receiverAccountTitle?: string;
  receiverIban?: string;
  senderBank?: string;
  senderAccountTitle?: string;
  senderIban?: string;
  deductionsList?: DeductionDetail[];
  previousDuesAdded?: number;
  duesIndexes?: number[];
}

interface SalaryAdjustmentLog {
  id: string;
  date: string;
  type: "Increment" | "Decrement";
  previousSalary: number;
  changeAmount: number;
  newSalary: number;
  reason: string;
  approvedBy: string;
}
interface DatabaseTimetableRow {
  id: string;
  time_range?: string | null;
  class_grade?: number | null;
  section?: string | null;
  teacher_id?: string | null;
  teacher_name?: string | null;
  subject?: string | null;
  room?: string | null;
}

interface AttendanceLogItem {
  date: string;
  day: string;
  status:
    | "Present"
    | "Leave"
    | "Absent"
    | "Late"
    | "Weekend"
    | "Upcoming"
    | "N/A";
  time: string;
  checkIn: string;
  checkOut: string;
  workingHours: string;
  snapshotUrl: string | null;
}

export default function TeacherDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const teacherId = resolvedParams.id;

  const ALL_MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  // UI Tabs & States
  const [activeTab, setActiveTab] = useState<
    | "attendance"
    | "payroll"
    | "profile"
    | "schedule"
    | "docs"
    | "edit"
    | "exams"
  >("attendance");
  const [examAssignments, setExamAssignments] = useState<
    ExamGradingAssignment[]
  >([]);
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [selectedExamDetails, setSelectedExamDetails] =
    useState<ExamGradingAssignment | null>(null);
  const [studentMarks, setStudentMarks] = useState<StudentExamMark[]>([]);
  const [isLoadingMarks, setIsLoadingMarks] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [editSuccessMessage, setEditSuccessMessage] = useState(false);

  // Core Data States (Initialized empty)
  const [teacher, setTeacher] = useState<TeacherProfileData | null>(null);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [salarySlips, setSalarySlips] = useState<SalaryPayslip[]>([]);
  const [attendancePeriodsData, setAttendancePeriodsData] = useState<
    Record<
      string,
      {
        label: string;
        stats: {
          totalDays: number;
          present: number;
          late: number;
          leaves: number;
          absent: number;
          percentage: number;
        };
        logs: AttendanceLogItem[];
      }
    >
  >({});
  const [salaryPeriodsData, setSalaryPeriodsData] = useState<
    Record<
      string,
      {
        label: string;
        summary: {
          totalGross: number;
          totalDeductions: number;
          totalDisbursed: number;
          pendingSalary: number;
        };
        slips: SalaryPayslip[];
      }
    >
  >({});

  const [adjustmentLogs, setAdjustmentLogs] = useState<SalaryAdjustmentLog[]>(
    [],
  );

  // Auxiliary States
  const [selectedDay, setSelectedDay] = useState<string>("All");
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);
  const [slotError, setSlotError] = useState<string>("");
  const [dbTimings, setDbTimings] = useState<string[]>([]);
  const [dbClasses, setDbClasses] = useState<
    { grade: number; section: string }[]
  >([]);
  const [dayAllSlots, setDayAllSlots] = useState<DatabaseTimetableRow[]>([]);
  const [liveConflict, setLiveConflict] = useState<{
    type: "error" | "success" | "info" | "";
    msg: string;
  }>({ type: "", msg: "" });
  const [isCheckingConflict, setIsCheckingConflict] = useState(false);

  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [payMonth, setPayMonth] = useState(ALL_MONTHS[new Date().getMonth()]);
  const [payYear, setPayYear] = useState(new Date().getFullYear());
  const [selectedArrearsIds, setSelectedArrearsIds] = useState<string[]>([]);
  const [customDeductions, setCustomDeductions] = useState<DeductionDetail[]>(
    [],
  );
  const [payMethod, setPayMethod] = useState(
    "Direct Interbank Electronic Transfer (1LINK / PRISM)",
  );
  const [transactionRefInput, setTransactionRefInput] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);

  const TIME_OPTIONS = [
    "—",
    "07:30 AM",
    "08:00 AM",
    "08:15 AM",
    "08:40 AM",
    "08:45 AM",
    "09:00 AM",
    "09:20 AM",
    "09:30 AM",
    "09:40 AM",
    "10:00 AM",
    "10:15 AM",
    "10:30 AM",
    "10:45 AM",
    "11:00 AM",
    "11:15 AM",
    "11:45 AM",
    "12:00 PM",
    "12:30 PM",
    "01:00 PM",
    "01:30 PM",
    "02:00 PM",
  ];
  const daysList = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ] as const;

  // Filter States
  const [selectedAttFilter, setSelectedAttFilter] = useState("All Time");
  const [showAttCustomRange, setShowAttCustomRange] = useState(false);
  const [attStartDate, setAttStartDate] = useState("");
  const [attEndDate, setAttEndDate] = useState("");

  const [selectedSalaryFilter, setSelectedSalaryFilter] = useState("All Time");
  const [viewingSlip, setViewingSlip] = useState<SalaryPayslip | null>(null);
  const [editingSlip, setEditingSlip] = useState<SalaryPayslip | null>(null);

  // Calendar States
  const [attCalYear, setAttCalYear] = useState<number>(
    new Date().getFullYear(),
  );
  const [attCalMonth, setAttCalMonth] = useState<number>(new Date().getMonth());

  // Stamp States
  const [isStampActive, setIsStampActive] = useState(false);
  const [stampDate, setStampDate] = useState("");

  // Modals & Salary Structures
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [promotionForm, setPromotionForm] = useState({
    nextDesignation: "",
    department: "",
    newBasicSalary: 0,
    newAllowances: 0,
    effectiveDate: "",
  });

  const [showSalaryStructureModal, setShowSalaryStructureModal] =
    useState<boolean>(false);
  const [currentSalary, setCurrentSalary] = useState<number>(0);
  const [nextReviewDate, setNextReviewDate] = useState<string>("01 Aug 2027");
  const [tempAdjustmentForm, setTempAdjustmentForm] = useState({
    previousSalary: 0,
    type: "Increment" as "Increment" | "Decrement",
    amount: 0,
    calculatedNewSalary: 0,
    effectiveDate: "",
    nextReviewDate: "",
    reason: "",
  });

  // =======================================================================
  // 1. SUPABASE DATA FETCHING (MASTER EFFECT)
  // =======================================================================
  useEffect(() => {
    if (!teacherId) return;

    const fetchAllData = async () => {
      setIsLoading(true);
      setErrorMsg("");

      try {
        // A. Fetch Teacher Profile
        const { data: tData, error: tError } = await supabase
          .from("teachers")
          .select("*")
          .eq("id", teacherId)
          .single();
        if (tError) throw tError;

        if (tData) {
          let parsedAssignedSubjects: {
            class: string;
            section: string;
            subject: string;
            periodsPerWeek?: number;
          }[] = [];
          if (tData.assigned_subjects_classes) {
            try {
              const parsed = JSON.parse(tData.assigned_subjects_classes);
              parsedAssignedSubjects = Array.isArray(parsed) ? parsed : [];
            } catch (parseError) {
              parsedAssignedSubjects = [
                {
                  class: "—",
                  section: "—",
                  subject: tData.assigned_subjects_classes,
                  periodsPerWeek: 0,
                },
              ];
            }
          }

          const profile: TeacherProfileData = {
            id: tData.id,
            name: tData.full_name?.split(" ")[0] || "Teacher",
            fullName: tData.full_name || "—",
            avatar: tData.photo_url || "",
            guardianOrHusbandName: tData.guardian_name || "—",
            cnic: tData.cnic || "—",
            dob: tData.dob
              ? new Date(tData.dob).toLocaleDateString("en-GB")
              : "—",
            gender: tData.gender || "—",
            bloodGroup: tData.blood_group || "—",
            primaryMobile: tData.phone || "—",
            email: tData.official_email || "—",
            currentAddress: tData.current_address || "—",
            permanentAddress: tData.permanent_address || "—",
            address: tData.current_address || "—",
            emergencyContactName: tData.emergency_contact_person || "—",
            emergencyContactRelation: tData.emergency_contact_relation || "—",
            emergencyContactPhone: tData.emergency_contact_phone || "—",
            highestQualification: tData.highest_qualification || "—",
            majorSubject: tData.specialization || "—",
            certifications: tData.certifications || "—",
            instituteGraduated: tData.graduating_institute || "—",
            totalExperience: `${tData.total_experience_years || 0} Years`,
            previousInstitutes: tData.previous_experience || "—",
            relievingLetterStatus: tData.relieving_noc_status || "—",
            department: tData.assigned_department || "—",
            designation: "Faculty Member", // DB didn't have designation, defaulting
            classInCharge: tData.class_teacher_incharge || "—",
            weeklyWorkload: tData.weekly_workload || "—",
            shiftTiming: tData.campus_shift_timings || "—",
            status: tData.is_active ? "Active" : "Inactive",
            assignedSubjects: parsedAssignedSubjects,
            employeeCode: tData.emp_code || "—",
            employmentType: tData.employment_type || "—",
            joiningDate: tData.date_of_joining
              ? new Date(tData.date_of_joining).toLocaleDateString("en-GB")
              : "—",
            probationDuration: tData.probation_status || "—",
            basicSalary: Number(tData.monthly_salary) || 0,
            allowances: 0,
            bankName: tData.bank_name || "—",
            bankAccountTitle: tData.bank_account_title || "—",
            bankAccountNumber: tData.bank_account_number || "—",
            bankIban: tData.iban || "—",
            docs: {
              photograph: !!tData.photo_url,
              cnicFrontBack: !!tData.cnic_copy_url,
              degreeTranscripts: !!tData.degree_transcripts_url,
              resumeCv: !!tData.resume_url,
              policeVerification: !!tData.police_clearance_url,
              relievingLetter: !!tData.relieving_noc_url,
            },
            systemUsername: tData.official_email || "—",
            systemRole: "Teacher",
            permissions: "Default Faculty Permissions",
            restrictedAccess: "Restricted from Admin Modules",
          };
          setTeacher(profile);
          setCurrentSalary(profile.basicSalary);
        }

        // B. Fetch Timetable & Build Full Sequential Grid (1 to 6)
        const { data: ttData, error: ttError } = await supabase
          .from("school_timetables")
          .select("*")
          .eq("teacher_id", teacherId);

        if (ttError && ttError.code !== "PGRST116") throw ttError;

        if (ttData) {
          const fetchedSlots = ttData.map((t) => {
            const times = t.time_range
              ? t.time_range.split("-").map((str: string) => str.trim())
              : ["—", "—"];
            const rawDay = t.day_name || "";
            const normalizedDay =
              rawDay.charAt(0).toUpperCase() + rawDay.slice(1).toLowerCase();

            const subjectName = t.subject || "Free";
            const isFreeSlot = subjectName.toLowerCase().includes("free");
            const isBreakSlot = subjectName.toLowerCase().includes("break");

            return {
              id: t.id,
              day: normalizedDay,
              periodNo: Number(t.period_number) || 0,
              startTime: times[0] || "—",
              endTime: times[1] || "—",
              isBreak: isBreakSlot,
              isFree: isFreeSlot,
              class: t.class_grade ? `Class ${t.class_grade}` : "",
              section: t.section || "",
              subject: isFreeSlot ? "Free" : subjectName,
              room: t.room || "—",
            };
          });

          // Generate a strict sequential 6-period grid for every day
          const standardDays = [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
          ];
          const completeTimetable: TimetableSlot[] = [];

          standardDays.forEach((day) => {
            for (let p = 1; p <= 6; p++) {
              const existingSlot = fetchedSlots.find(
                (s) => s.day === day && s.periodNo === p,
              );
              if (existingSlot) {
                completeTimetable.push(existingSlot);
              } else {
                completeTimetable.push({
                  id: `empty-${day}-${p}`,
                  day: day,
                  periodNo: p,
                  startTime: "—",
                  endTime: "—",
                  isFree: true,
                  isBreak: false,
                  class: "",
                  section: "",
                  subject: "Free",
                  room: "—",
                });
              }
            }
          });

          // Final sort to strictly guarantee sequence
          completeTimetable.sort((a, b) => a.periodNo - b.periodNo);
          setTimetable(completeTimetable);
        }

        // C. Fetch Payroll with Full Database Schema Mapping
        // C. Fetch Payroll with Full Database Schema Mapping
        const { data: prData, error: prError } = await supabase
          .from("teacher_payrolls")
          .select("*")
          .eq("teacher_id", teacherId);

        if (prError && prError.code !== "PGRST116") {
          console.error("Payroll Fetch Error:", prError.message);
        }

        if (prData) {
          const slips = prData.map((p, _, currentArray) => {
            let parsedNotes: DeductionDetail[] = [];
            if (p.deductions_list) {
              parsedNotes =
                typeof p.deductions_list === "string"
                  ? JSON.parse(p.deductions_list)
                  : p.deductions_list;
            }
            const base = Number(p.base_salary) || 0;
            const net = Number(p.net_salary) || 0;
            const deductions = Number(p.total_deductions) || 0;

            // 👈 SMART ARREARS TEXT & AMOUNT LOGIC WITH INDEXES
            let actualPrevDues = Number(p.previous_dues_added || 0);
            const isPending = p.status?.toLowerCase() !== "paid";
            let dynamicArrearsString = "";
            let duesIndexes: number[] = []; // 👈 Array to hold month indexes

            if (isPending) {
              const genuineUnpaidPrior = currentArray.filter((priorRec) => {
                if (priorRec.status?.toLowerCase() === "paid") return false;
                if (priorRec.id === p.id) return false;
                const pY = Number(priorRec.year);
                const iY = Number(p.year);
                if (pY < iY) return true;
                if (
                  pY === iY &&
                  ALL_MONTHS.indexOf(priorRec.month) <
                    ALL_MONTHS.indexOf(p.month)
                )
                  return true;
                return false;
              });

              genuineUnpaidPrior.sort((a, b) => {
                if (a.year !== b.year) return Number(a.year) - Number(b.year);
                return (
                  ALL_MONTHS.indexOf(a.month) - ALL_MONTHS.indexOf(b.month)
                );
              });

              actualPrevDues = genuineUnpaidPrior.length * base;

              if (genuineUnpaidPrior.length > 0) {
                dynamicArrearsString = genuineUnpaidPrior
                  .map((pr) => `${pr.month} ${pr.year}`)
                  .join(", ");
                // 👈 Get indexes (1-based, so Jan = 1, Feb = 2)
                duesIndexes = genuineUnpaidPrior.map(
                  (pr) => ALL_MONTHS.indexOf(pr.month) + 1,
                );
              }

              parsedNotes = parsedNotes.map((note) => {
                if (
                  note.title.includes("Salary & Arrears Breakdown") ||
                  note.title.includes("Salary & Clearance Note")
                ) {
                  return {
                    ...note,
                    reason: `Payment covers salary for ${p.month} ${p.year}${dynamicArrearsString ? ` + Arrears (${dynamicArrearsString})` : ""}`,
                  };
                }
                return note;
              });
            }

            return {
              id: p.record_code || p.id,
              rawId: p.id,
              month: `${p.month} ${p.year}`,
              coveredPeriod: `Salary for ${p.month} ${p.year}`,
              disbursementDate: p.payment_date || "—",
              basicSalary: base,
              allowances: 0,
              deductions: deductions,
              netPayable: isPending
                ? Math.max(0, base + actualPrevDues - deductions)
                : net,
              paidDate: p.payment_date || "—",
              status: p.status || "Processing",
              method: p.payment_method || "Direct Bank Transfer",
              transactionRef: p.transaction_ref || "—",
              receiverBank: p.receiver_bank || teacher?.bankName || "—",
              receiverAccountTitle:
                p.receiver_account_title || teacher?.bankAccountTitle || "—",
              receiverIban:
                p.receiver_iban ||
                teacher?.bankIban ||
                teacher?.bankAccountNumber ||
                "—",
              senderBank: p.sender_bank || "Learning Grove School System",
              senderAccountTitle: p.sender_account_title || "Institution Fund",
              senderIban: p.sender_iban || "—",
              deductionsList: Array.isArray(parsedNotes) ? parsedNotes : [],
              previousDuesAdded: actualPrevDues,
              duesIndexes: duesIndexes, // 👈 Passing indexes down to the slip object
            };
          });

          setSalarySlips(slips);
          setSalaryPeriodsData({
            "All Time": {
              label: "All Records",
              summary: {
                totalGross: slips.reduce((sum, s) => sum + s.basicSalary, 0),
                totalDeductions: slips.reduce(
                  (sum, s) => sum + s.deductions,
                  0,
                ),
                totalDisbursed: slips
                  .filter((s) => s.status === "Paid")
                  .reduce((sum, s) => sum + s.netPayable, 0),
                pendingSalary: slips
                  .filter((s) => s.status !== "Paid")
                  .reduce((sum, s) => sum + s.netPayable, 0),
              },
              slips: slips,
            },
          });
        }

        // D. Fetch Attendance with Robust Error Handling
        try {
          const { data: attData, error: attError } = await supabase
            .from("teacher_attendance")
            .select("*")
            .eq("teacher_id", teacherId);

          if (attError) {
            console.error("Supabase Attendance Table Error:", attError.message);
            throw attError;
          }

          if (attData && attData.length > 0) {
            let totalPresent = 0;
            let totalLate = 0;
            let totalAbsent = 0;
            let totalLeaves = 0;

            const logs = attData.map((a) => {
              const dateObj = a.attendance_date
                ? new Date(a.attendance_date)
                : new Date();
              const statusStr = a.status || "Present";
              const lowerStatus = statusStr.toLowerCase();
              if (lowerStatus === "present") totalPresent++;
              else if (lowerStatus === "late") totalLate++;
              else if (lowerStatus === "absent") totalAbsent++;
              else totalLeaves++;

              const formatTime = (timestamp: string | null) => {
                if (!timestamp) return "—";
                const d = new Date(timestamp);
                return isNaN(d.getTime())
                  ? timestamp
                  : d.toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                    });
              };

              return {
                date: !isNaN(dateObj.getTime())
                  ? dateObj.toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : "—",
                day: !isNaN(dateObj.getTime())
                  ? dateObj.toLocaleDateString("en-GB", { weekday: "long" })
                  : "—",
                status: statusStr as "Present" | "Leave" | "Absent" | "Late",
                time: formatTime(a.check_in),
                checkIn: formatTime(a.check_in),
                checkOut: formatTime(a.check_out),
                workingHours: a.working_hours || "—",
                snapshotUrl: a.snapshot_url || null,
              };
            });

            setAttendancePeriodsData({
              "All Time": {
                label: "Overall Academic Session",
                stats: {
                  totalDays: logs.length,
                  present: totalPresent,
                  late: totalLate,
                  leaves: totalLeaves,
                  absent: totalAbsent,
                  percentage:
                    logs.length > 0
                      ? Math.round((totalPresent / logs.length) * 100)
                      : 0,
                },
                logs: logs,
              },
            });
          } else {
            setAttendancePeriodsData({
              "All Time": {
                label: "Overall Academic Session",
                stats: {
                  totalDays: 0,
                  present: 0,
                  late: 0,
                  leaves: 0,
                  absent: 0,
                  percentage: 0,
                },
                logs: [],
              },
            });
          }
        } catch (attCatchErr: unknown) {
          console.error(
            "Failed to process teacher attendance:",
            (attCatchErr as Error).message || attCatchErr,
          );
          setAttendancePeriodsData({
            "All Time": {
              label: "Overall Academic Session",
              stats: {
                totalDays: 0,
                present: 0,
                late: 0,
                leaves: 0,
                absent: 0,
                percentage: 0,
              },
              logs: [],
            },
          });
        }

        // E. Fetch Exam Assignments
        try {
          const { data: examsData, error: examsError } = await supabase
            .from("exam_grading_assignments")
            .select("*")
            .eq("teacher_id", teacherId)
            .order("created_at", { ascending: false });

          if (examsError && examsError.code !== "PGRST116") {
            console.error("Exams Fetch Error:", examsError.message);
          } else if (examsData) {
            setExamAssignments(examsData);
          }
        } catch (e) {
          console.error("Failed to process exams:", e);
        }
      } catch (err: unknown) {
        console.error("Error fetching data:", (err as Error).message);
        setErrorMsg((err as Error).message || "Failed to load teacher data.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAllData();
  }, [teacherId]);

  // =======================================================================
  // Helper Functions & Handlers
  // =======================================================================

  const getTruncatedWords = (text: string, count: number = 3) => {
    if (!text) return "—";
    const words = text.trim().split(/\s+/);
    if (words.length <= count) return text;
    return words.slice(0, count).join(" ") + "...";
  };

  const getTodayFormattedDate = () => {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date());
  };

  // Active Datasets Mapping
  const currentAttendance = attendancePeriodsData[selectedAttFilter] ||
    attendancePeriodsData["All Time"] || {
      stats: { totalDays: 0, present: 0, leaves: 0, absent: 0, percentage: 0 },
      logs: [],
    };
  const attStats = currentAttendance.stats;

  const currentSalaryData = salaryPeriodsData[selectedSalaryFilter] ||
    salaryPeriodsData["All Time"] || { summary: {}, slips: [] };

  // 👈 FIX: Accurate Calculations (Double-counting of Arrears Removed)
  const computedTotal = salarySlips.reduce((sum, s) => sum + s.basicSalary, 0);

  const computedDisbursed = salarySlips
    .filter((s) => s.status === "Paid")
    .reduce((sum, s) => sum + s.netPayable, 0);

  const computedPending = salarySlips
    .filter((s) => s.status !== "Paid")
    .reduce((sum, s) => sum + Math.max(0, s.basicSalary - s.deductions), 0);

  const c = 251.2;
  const presentStroke =
    attStats.totalDays > 0 ? (attStats.present / attStats.totalDays) * c : 0;
  const leaveStroke =
    attStats.totalDays > 0 ? (attStats.leaves / attStats.totalDays) * c : 0;
  const absentStroke =
    attStats.totalDays > 0 ? (attStats.absent / attStats.totalDays) * c : 0;

  // Handle Profile Update (Supabase Sync)
  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher) return;
    try {
      const { error } = await supabase
        .from("teachers")
        .update({
          full_name: teacher.fullName,
          cnic: teacher.cnic,
          phone: teacher.primaryMobile,
          official_email: teacher.email,
          current_address: teacher.currentAddress,
          permanent_address: teacher.permanentAddress,
          guardian_name: teacher.guardianOrHusbandName,
          blood_group: teacher.bloodGroup,
          emergency_contact_person: teacher.emergencyContactName,
          emergency_contact_phone: teacher.emergencyContactPhone,
          emergency_contact_relation: teacher.emergencyContactRelation,
          highest_qualification: teacher.highestQualification,
          specialization: teacher.majorSubject,
          graduating_institute: teacher.instituteGraduated,
          certifications: teacher.certifications,
          previous_experience: teacher.previousInstitutes,
          relieving_noc_status: teacher.relievingLetterStatus,
          assigned_department: teacher.department,
          class_teacher_incharge: teacher.classInCharge,
          weekly_workload: teacher.weeklyWorkload,
          campus_shift_timings: teacher.shiftTiming,
          emp_code: teacher.employeeCode,
          employment_type: teacher.employmentType,
          probation_status: teacher.probationDuration,
          monthly_salary: currentSalary,
          bank_name: teacher.bankName,
          bank_account_title: teacher.bankAccountTitle,
          bank_account_number: teacher.bankAccountNumber,
          iban: teacher.bankIban,
          photo_url: teacher.avatar,
        })
        .eq("id", teacherId);

      if (error) throw error;

      setEditSuccessMessage(true);
      setTimeout(() => setEditSuccessMessage(false), 4000);
    } catch (err: unknown) {
      alert("Failed to update profile: " + (err as Error).message);
    }
  };

  // --- Payroll Advanced Logic ---
  const activeTeacherUnpaidList = useMemo(() => {
    if (!teacher) return [];
    const payMonthIdx = ALL_MONTHS.indexOf(payMonth);
    const unpaid = salarySlips.filter(
      (p) =>
        p.status?.toLowerCase() !== "paid" &&
        (Number(p.month.split(" ")[1]) < payYear ||
          (Number(p.month.split(" ")[1]) === payYear &&
            ALL_MONTHS.indexOf(p.month.split(" ")[0]) < payMonthIdx)),
    );
    unpaid.sort(
      (a, b) =>
        ALL_MONTHS.indexOf(a.month.split(" ")[0]) -
        ALL_MONTHS.indexOf(b.month.split(" ")[0]),
    );
    return unpaid;
  }, [teacher, salarySlips, payMonth, payYear]);

  useEffect(() => {
    setSelectedArrearsIds(activeTeacherUnpaidList.map((p) => p.rawId || p.id));
  }, [activeTeacherUnpaidList]);

  const selectedArrearsTotalAmount = useMemo(() => {
    if (!teacher) return 0;
    return selectedArrearsIds.length * teacher.basicSalary;
  }, [teacher, selectedArrearsIds]);

  const calculatedDeductionsTotal = useMemo(() => {
    return customDeductions.reduce((acc, d) => acc + Number(d.amount || 0), 0);
  }, [customDeductions]);

  const finalPayableAmount = useMemo(() => {
    if (!teacher) return 0;
    return Math.max(
      0,
      teacher.basicSalary +
        selectedArrearsTotalAmount -
        calculatedDeductionsTotal,
    );
  }, [teacher, selectedArrearsTotalAmount, calculatedDeductionsTotal]);

  useEffect(() => {
    if (teacher && salarySlips.length > 0) {
      const pendingSlip = salarySlips.find(
        (s) => s.status?.toLowerCase() !== "paid",
      );
      if (pendingSlip) {
        setPayMonth(pendingSlip.month.split(" ")[0]);
        setPayYear(Number(pendingSlip.month.split(" ")[1]));
      }
    }
  }, [teacher, salarySlips]);

  const handleOpenFreshPayModal = () => {
    setCustomDeductions([]);
    setPayMethod("Direct Interbank Electronic Transfer (1LINK / PRISM)");
    setTransactionRefInput(`TRX-PK-${Date.now().toString().slice(-8)}`);
    setProofFile(null);
    setIsPayModalOpen(true);
  };

  const handleToggleArrearsCheckbox = (id: string) => {
    if (selectedArrearsIds.includes(id)) {
      setSelectedArrearsIds(selectedArrearsIds.filter((item) => item !== id));
    } else {
      setSelectedArrearsIds([...selectedArrearsIds, id]);
    }
  };

  // --- Main Execution Function ---
  const handleExecutePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher) return;

    const targetExistingRecord = salarySlips.find(
      (p) => p.month === `${payMonth} ${payYear}`,
    );

    if (
      targetExistingRecord &&
      targetExistingRecord.status?.toLowerCase() === "paid"
    ) {
      alert(`Error: Salary for ${payMonth} ${payYear} is already Paid.`);
      return;
    }

    const nowFormatted = new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date());
    const validDeductions = customDeductions.filter(
      (d) => d.title.trim() !== "",
    );
    const checkedArrearsRecords = activeTeacherUnpaidList.filter((p) =>
      selectedArrearsIds.includes(p.rawId || p.id),
    );
    const coveredMonthsList = checkedArrearsRecords
      .map((p) => p.month)
      .join(", ");
    const clearanceNote = `Payment covers salary for ${payMonth} ${payYear}${coveredMonthsList ? ` + Arrears (${coveredMonthsList})` : ""}`;

    const finalDeductionsList = [
      {
        id: `cov-${Date.now()}`,
        title: "Salary & Arrears Breakdown",
        amount: 0,
        reason: clearanceNote,
      },
      ...validDeductions,
    ];

    try {
      if (targetExistingRecord) {
        await supabase
          .from("teacher_payrolls")
          .update({
            base_salary: teacher.basicSalary,
            previous_dues_added: selectedArrearsTotalAmount,
            total_deductions: calculatedDeductionsTotal,
            net_salary: finalPayableAmount,
            status: "Paid",
            payment_date: nowFormatted,
            payment_method: payMethod,
            transaction_ref: transactionRefInput,
            deductions_list: finalDeductionsList,
          })
          .eq("id", targetExistingRecord.rawId);
      } else {
        await supabase.from("teacher_payrolls").insert([
          {
            teacher_id: teacherId,
            record_code: `SAL-${payYear}-${Date.now().toString().slice(-4)}`,
            month: payMonth,
            year: payYear,
            base_salary: teacher.basicSalary,
            previous_dues_added: selectedArrearsTotalAmount,
            total_deductions: calculatedDeductionsTotal,
            net_salary: finalPayableAmount,
            status: "Paid",
            payment_date: nowFormatted,
            payment_method: payMethod,
            transaction_ref: transactionRefInput,
            deductions_list: finalDeductionsList,
          },
        ]);
      }

      // Zero-Balance Clubbing for Arrears
      for (const checkedRec of checkedArrearsRecords) {
        await supabase
          .from("teacher_payrolls")
          .update({
            status: "Paid",
            net_salary: 0,
            payment_date: nowFormatted,
            deductions_list: [
              {
                id: `zero-${Date.now()}`,
                title: "Clubbed Payment Note",
                amount: 0,
                reason: `Paid with ${payMonth} ${payYear}`,
              },
            ],
          })
          .eq("id", checkedRec.rawId);
      }

      setIsPayModalOpen(false);
      alert("Salary authorized successfully! Arrears clubbed.");
      // Refresh page to load updated DB data
      window.location.reload();
    } catch (err: unknown) {
      alert("Error: " + (err as Error).message);
    }
  };

  // 1. Fetch Existing Times & Classes from DB when Modal Opens
  useEffect(() => {
    if (editingSlot) {
      const fetchDropdownData = async () => {
        const { data, error } = await supabase
          .from("school_timetables")
          .select("time_range, class_grade, section");
        if (data && !error) {
          // Unique Times nikalna
          const times = Array.from(
            new Set(
              data.map((d) => d.time_range).filter((t) => t && t.includes("-")),
            ),
          ).sort();
          setDbTimings(times as string[]);

          // Unique Classes nikalna
          const classMap = new Map();
          data.forEach((d) => {
            if (d.class_grade && d.section && d.class_grade > 0) {
              classMap.set(`${d.class_grade}-${d.section}`, {
                grade: d.class_grade,
                section: d.section,
              });
            }
          });
          const sortedClasses = Array.from(classMap.values()).sort(
            (a, b) => a.grade - b.grade || a.section.localeCompare(b.section),
          );
          setDbClasses(sortedClasses);
        }
      };
      fetchDropdownData();
    }
  }, [editingSlot]);

  // 1. Fetch ALL slots for this day to determine exact class working hours
  useEffect(() => {
    if (editingSlot) {
      const fetchDayData = async () => {
        const { data, error } = await supabase
          .from("school_timetables")
          .select(
            "id, time_range, class_grade, section, teacher_id, teacher_name, subject, room",
          )
          .eq("day_name", editingSlot.day);

        if (data && !error) setDayAllSlots(data);
      };
      fetchDayData();
    }
  }, [editingSlot?.day]); // Sirf tab fetch karega jab din tabdeel ho

  // 2. Ultra-Fast Live Conflict Checker (Runs locally against dayAllSlots)
  useEffect(() => {
    if (!editingSlot) {
      setLiveConflict({ type: "", msg: "" });
      return;
    }

    setIsCheckingConflict(true);
    const timeRangeToCheck = `${editingSlot.startTime} - ${editingSlot.endTime}`;
    const classGradeToCheck =
      parseInt(String(editingSlot.class).replace(/\D/g, "")) || 0;
    const sectionToCheck = editingSlot.section?.trim().toUpperCase() || "";

    if (editingSlot.startTime === "—" || editingSlot.endTime === "—") {
      setLiveConflict({
        type: "info",
        msg: "ℹ️ Please select a Class and a valid Time Slot to check availability.",
      });
      setIsCheckingConflict(false);
      return;
    }

    // Filter out the slot being currently edited
    const otherConflicts = dayAllSlots.filter(
      (c) => c.id !== editingSlot.id && c.time_range === timeRangeToCheck,
    );

    // A) TEACHER CHECK
    const teacherConflict = otherConflicts.find(
      (c) => c.teacher_id === teacherId,
    );
    if (teacherConflict) {
      if (teacherConflict.subject?.toLowerCase().includes("break")) {
        setLiveConflict({
          type: "error",
          msg: `⛔ ${teacher?.name} is already on Break/Recess at ${timeRangeToCheck}.`,
        });
      } else {
        setLiveConflict({
          type: "error",
          msg: `⛔ ${teacher?.name} is already teaching Class ${teacherConflict.class_grade}-${teacherConflict.section} at ${timeRangeToCheck}.`,
        });
      }
      setIsCheckingConflict(false);
      return;
    }

    if (editingSlot.isBreak || editingSlot.isFree) {
      setLiveConflict({
        type: "success",
        msg: `✨ ${teacher?.name} is available! Ready to mark as ${editingSlot.isBreak ? "Break" : "Free"}.`,
      });
      setIsCheckingConflict(false);
      return;
    }

    // B) CLASS AVAILABILITY CHECK
    if (!classGradeToCheck || !sectionToCheck) {
      setLiveConflict({
        type: "info",
        msg: "ℹ️ Select a Class to verify its availability.",
      });
      setIsCheckingConflict(false);
      return;
    }

    const classConflict = otherConflicts.find(
      (c) =>
        c.class_grade === classGradeToCheck &&
        c.section?.toUpperCase() === sectionToCheck,
    );
    if (classConflict) {
      if (classConflict.teacher_id && classConflict.teacher_id !== teacherId) {
        setLiveConflict({
          type: "error",
          msg: `⛔ Class ${classGradeToCheck}-${sectionToCheck} is already booked with ${classConflict.teacher_name} for ${classConflict.subject}.`,
        });
        setIsCheckingConflict(false);
        return;
      }
    }

    // C) ROOM AVAILABILITY CHECK
    const roomToSave = editingSlot.room?.trim();
    if (roomToSave && roomToSave !== "—" && roomToSave !== "-") {
      const roomConflict = otherConflicts.find(
        (c) => c.room?.trim().toLowerCase() === roomToSave.toLowerCase(),
      );
      if (roomConflict) {
        setLiveConflict({
          type: "error",
          msg: `⛔ Room '${roomToSave}' is already occupied by ${roomConflict.teacher_name}.`,
        });
        setIsCheckingConflict(false);
        return;
      }
    }

    setLiveConflict({
      type: "success",
      msg: `✨ Excellent! Time, Class and Room are available for ${teacher?.name}.`,
    });
    setIsCheckingConflict(false);
  }, [editingSlot, dayAllSlots, teacherId, teacher?.name]);

  // 3. Handle Timetable Update & Assign (Free/Break Delete fix)
  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlot) return;
    setSlotError("");

    if (liveConflict.type === "error") {
      setSlotError("Please resolve the scheduling conflict before saving.");
      return;
    }

    try {
      if (editingSlot.isFree || editingSlot.isBreak) {
        if (!editingSlot.id.startsWith("empty-")) {
          const { error } = await supabase
            .from("school_timetables")
            .delete()
            .eq("id", editingSlot.id);
          if (error) throw error;
        }
        setTimetable((prev) =>
          prev.map((slot) => {
            if (slot.id === editingSlot.id)
              return {
                ...editingSlot,
                id: `empty-${editingSlot.day}-${editingSlot.periodNo}`,
                subject: editingSlot.isBreak ? "Break" : "Free",
                class: "",
                section: "",
                room: "—",
              };
            return slot;
          }),
        );
        setEditingSlot(null);
        setLiveConflict({ type: "", msg: "" });
        return;
      }

      const classGradeNum = parseInt(
        String(editingSlot.class).replace(/\D/g, ""),
      );
      if (!classGradeNum || classGradeNum <= 0) {
        setSlotError("Please select a valid Class.");
        return;
      }

      const dbPayload = {
        subject: editingSlot.subject,
        room: editingSlot.room || "—",
        section: editingSlot.section?.toUpperCase() || "A",
        class_grade: classGradeNum,
        time_range: `${editingSlot.startTime} - ${editingSlot.endTime}`,
        day_name: editingSlot.day,
        period_number: editingSlot.periodNo,
        teacher_id: teacherId,
        teacher_name: teacher?.name || teacher?.fullName || "Faculty",
      };

      if (editingSlot.id.startsWith("empty-")) {
        const { data, error } = await supabase
          .from("school_timetables")
          .insert([dbPayload])
          .select()
          .single();
        if (error) throw error;
        setTimetable((prev) =>
          prev.map((slot) =>
            slot.id === editingSlot.id
              ? { ...editingSlot, id: data.id, class: `Class ${classGradeNum}` }
              : slot,
          ),
        );
      } else {
        const { error } = await supabase
          .from("school_timetables")
          .update(dbPayload)
          .eq("id", editingSlot.id);
        if (error) throw error;
        setTimetable((prev) =>
          prev.map((slot) =>
            slot.id === editingSlot.id
              ? { ...editingSlot, class: `Class ${classGradeNum}` }
              : slot,
          ),
        );
      }

      setEditingSlot(null);
      setLiveConflict({ type: "", msg: "" });
    } catch (err: unknown) {
      setSlotError("Database Error: " + (err as Error).message);
    }
  };

  // Handle Payslip Update (Supabase Sync)
  const handleSaveSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlip) return;

    try {
      const { error } = await supabase
        .from("teacher_payrolls")
        .update({
          net_salary: editingSlip.netPayable,
          status: editingSlip.status,
          payment_date:
            editingSlip.paidDate !== "—" ? editingSlip.paidDate : null,
          payment_method:
            editingSlip.method !== "—" ? editingSlip.method : null,
          transaction_ref:
            editingSlip.transactionRef !== "—"
              ? editingSlip.transactionRef
              : null,
        })
        .eq("id", editingSlip.rawId || editingSlip.id);

      if (error) throw error;

      if (editingSlip.status === "Paid") {
        const activeDate =
          editingSlip.paidDate && editingSlip.paidDate !== "—"
            ? editingSlip.paidDate
            : getTodayFormattedDate();
        setStampDate(activeDate);
        setIsStampActive(true);
        setTimeout(() => {
          setSalarySlips((prev) =>
            prev.map((item) =>
              item.id === editingSlip.id
                ? { ...editingSlip, paidDate: activeDate }
                : item,
            ),
          );
          setIsStampActive(false);
          setEditingSlip(null);
        }, 1200);
      } else {
        setSalarySlips((prev) =>
          prev.map((item) => (item.id === editingSlip.id ? editingSlip : item)),
        );
        setEditingSlip(null);
      }
    } catch (err: unknown) {
      alert("Error updating payroll voucher: " + (err as Error).message);
    }
  };

  // Fetch Student Marks when clicking "View Marks"
  const handleViewExamMarks = async (assignment: ExamGradingAssignment) => {
    setSelectedExamDetails(assignment);
    setIsExamModalOpen(true);
    setIsLoadingMarks(true);
    setStudentMarks([]);

    try {
      // 1. Fetch marks using the exam_title to match the new JSONB schema logic
      const { data: marksData, error: marksError } = await supabase
        .from("student_exam_marks")
        .select("*")
        .eq("exam_title", assignment.exam_title.trim())
        .order("roll_number", { ascending: true });

      if (marksError) throw marksError;

      if (marksData) {
        const typedMarksData = marksData as DatabaseExamMarkRow[];
        // 2. Extract specific subject marks from the JSONB 'marks_data' column
        const formattedMarks = typedMarksData.map((row) => {
          // Trim subject name to avoid spacing mismatch issues
          const cleanSubjName = assignment.subject_name.trim();
          const subjectData = row.marks_data?.[cleanSubjName] || {};

          // Check if absent string "A" or boolean was stored
          const isAbsent =
            subjectData.is_absent === true ||
            subjectData.is_absent === "true" ||
            subjectData.obtained_marks === "A";

          return {
            id: row.id,
            student_id: row.student_id,
            roll_number: row.roll_number,
            student_name: row.student_name,
            obtained_marks:
              isAbsent || subjectData.obtained_marks == null
                ? 0
                : Number(subjectData.obtained_marks),
            is_absent: isAbsent,
            remarks: subjectData.remarks || "—",
          };
        });

        setStudentMarks(formattedMarks);
      }
    } catch (e: unknown) {
      console.error("Error fetching student marks:", (e as Error).message);
    } finally {
      setIsLoadingMarks(false);
    }
  };

  const handlePromotionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher) return;
    try {
      await supabase
        .from("teachers")
        .update({
          assigned_department: promotionForm.department,
          monthly_salary: promotionForm.newBasicSalary,
        })
        .eq("id", teacherId);

      setTeacher({
        ...teacher,
        designation: promotionForm.nextDesignation,
        department: promotionForm.department,
        basicSalary: Number(promotionForm.newBasicSalary),
        allowances: Number(promotionForm.newAllowances),
      });
      setCurrentSalary(Number(promotionForm.newBasicSalary));
      setShowPromoteModal(false);
      alert(
        `Teacher promoted to ${promotionForm.nextDesignation}! New compensation structure updated.`,
      );
    } catch (err: unknown) {
      alert("Error processing promotion: " + (err as Error).message);
    }
  };

  // =======================================================================
  // LOADING / ERROR STATES
  // =======================================================================
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-10 h-10 border-4 border-teal-200 border-t-teal-700 rounded-full animate-spin"></div>
        <p className="text-sm font-semibold text-slate-500 animate-pulse">
          Loading Faculty Dossier & Records...
        </p>
      </div>
    );
  }

  if (errorMsg || !teacher) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
        <div className="text-4xl mb-3">⚠️</div>
        <h3 className="text-lg font-bold text-slate-800">
          Record Not Found or Error Occurred
        </h3>
        <p className="text-sm text-slate-500 mt-2">
          {errorMsg || "The teacher ID provided doesn't exist in the system."}
        </p>
        <Link
          href="/admin/teachers"
          className="mt-6 px-4 py-2 bg-teal-700 text-white font-semibold rounded-xl text-sm hover:bg-teal-800 transition"
        >
          ← Return to Faculty Directory
        </Link>
      </div>
    );
  }

  // =======================================================================
  // RENDER UI
  // =======================================================================
  return (
    <div className="space-y-6">
      {/* Stamp Keyframes */}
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
          animation: stampSlam 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)
            forwards;
        }
      `}</style>

      {/* Top Header: Teacher Photo & Utility Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/teachers"
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            ← Back to faculty directory
          </Link>
          <div className="flex items-center gap-3 mt-2">
            <div className="relative">
              {teacher.avatar ? (
                <img
                  src={teacher.avatar}
                  alt={teacher.name}
                  className="h-14 w-14 rounded-2xl object-cover ring-2 ring-teal-700/20 shadow-md"
                />
              ) : (
                <div className="h-14 w-14 rounded-2xl bg-teal-100 text-teal-800 font-bold text-xl flex items-center justify-center">
                  {teacher.name.charAt(0)}
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900">
                  {teacher.name}
                </h1>
                <Badge text={teacher.status} />
              </div>
              <p className="text-sm text-slate-500">
                Emp Code:{" "}
                <span className="font-mono font-medium">
                  {teacher.employeeCode}
                </span>{" "}
                • {teacher.designation} ({teacher.department})
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowPromoteModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-amber-500 text-white hover:bg-amber-600 transition shadow-sm"
          >
            <span>⭐</span> Promote / Increment
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition shadow-sm text-slate-700"
          >
            <span>🖨️</span> Print Faculty Card
          </button>
          <a
            href={`https://wa.me/${teacher.primaryMobile.replace(/[^0-9]/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-teal-700 text-white hover:bg-teal-800 transition shadow-sm"
          >
            <span>💬</span> WhatsApp Teacher
          </a>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 gap-6 text-sm font-medium overflow-x-auto">
        {[
          { key: "attendance", label: "Attendance & Log" },
          { key: "payroll", label: "Payroll & Salary Ledger" },
          { key: "schedule", label: "Classes & Schedule" },
          { key: "exams", label: "Exams Handling" },
          { key: "profile", label: "Personal & Credentials" },
          { key: "edit", label: "✏️ Edit Profile" },
          { key: "docs", label: "Document Vault" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() =>
              setActiveTab(
                tab.key as
                  | "attendance"
                  | "payroll"
                  | "profile"
                  | "schedule"
                  | "docs"
                  | "edit"
                  | "exams",
              )
            }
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

      {/* TAB 1: ATTENDANCE & BIOMETRIC RECORD */}
      {activeTab === "attendance" &&
        (() => {
          const daysInMonth = new Date(
            attCalYear,
            attCalMonth + 1,
            0,
          ).getDate();
          const dayNamesShort = [
            "Sun",
            "Mon",
            "Tue",
            "Wed",
            "Thu",
            "Fri",
            "Sat",
          ];

          const monthDaysData = Array.from(
            { length: daysInMonth },
            (_, index) => {
              const dayNum = index + 1;
              const dateObj = new Date(attCalYear, attCalMonth, dayNum);
              const dayOfWeek = dateObj.getDay();
              const isWeekend = dayOfWeek === 0; // Sunday
              const formattedDate = `${attCalYear}-${String(attCalMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;

              const dbFormattedDate = dateObj.toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              });
              const matchingLog = currentAttendance.logs.find(
                (l: AttendanceLogItem) => l.date === dbFormattedDate,
              );

              // Aaj ki date (Future dates ko absent mark hone se bachane k liye)
              const today = new Date();
              today.setHours(0, 0, 0, 0);

              // Teacher ki joining date (taake joining se pehle absent na lage)
              const joinDateStr =
                teacher?.joiningDate && teacher.joiningDate !== "—"
                  ? teacher.joiningDate
                  : null;

              let joinDate = new Date(0);
              if (joinDateStr) {
                const parsedDate = new Date(Date.parse(joinDateStr));
                if (!isNaN(parsedDate.getTime())) joinDate = parsedDate;
              }

              let status = "Present";

              if (isWeekend) {
                status = "Weekend";
              } else if (matchingLog) {
                status = matchingLog.status; // DB mein jo status hai wo dikhaye
              } else {
                if (dateObj > today) {
                  status = "Upcoming"; // Aane wale din
                } else if (dateObj >= joinDate) {
                  status = "Absent"; // Joining k baad aur aaj tak agar record nahi to sidha Absent
                } else {
                  status = "N/A"; // Joining date se pehle ka waqt
                }
              }

              return {
                dayNum,
                dayName: dayNamesShort[dayOfWeek],
                dateStr: formattedDate,
                isWeekend:
                  isWeekend || status === "Upcoming" || status === "N/A", // Inko gray out karne k liye
                status,
                time: matchingLog?.time || "—",
              };
            },
          );
          return (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wider mr-1">
                    Filter Period:
                  </span>
                  <select
                    value={selectedAttFilter}
                    onChange={(e) => {
                      setSelectedAttFilter(e.target.value);
                      setShowAttCustomRange(false);
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="All Time">All Time Records</option>
                    <option value="Current Month (Oct 2026)">
                      Current Month (Oct 2026)
                    </option>
                    <option value="Last Month (Sep 2026)">
                      Last Month (Sep 2026)
                    </option>
                    <option value="Last Year (Session 2025)">
                      Last Year (Session 2025)
                    </option>
                    <option value="Full Session (2025 - 2026)">
                      Full Session (2025 - 2026)
                    </option>
                  </select>

                  <button
                    onClick={() => setShowAttCustomRange(!showAttCustomRange)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition ${
                      showAttCustomRange
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    📅 Custom Date Range
                  </button>
                </div>

                <span className="text-xs text-slate-500 font-medium">
                  Log Timeline:{" "}
                  <b className="text-slate-700">
                    {showAttCustomRange
                      ? `${attStartDate} to ${attEndDate}`
                      : currentAttendance.label}
                  </b>
                </span>
              </div>

              {showAttCustomRange && (
                <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-teal-50/50 border border-teal-200 text-xs">
                  <span className="font-semibold text-teal-900">
                    From Date:
                  </span>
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
                    onClick={() =>
                      alert(
                        `Teacher attendance records fetched from ${attStartDate} to ${attEndDate}`,
                      )
                    }
                    className="rounded-xl bg-teal-700 px-3.5 py-1.5 font-semibold text-white hover:bg-teal-800 transition"
                  >
                    Fetch Range
                  </button>
                </div>
              )}

              {/* Attendance Analytics Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Panel>
                  {(() => {
                    const lateStroke =
                      attStats.totalDays > 0
                        ? ((attStats.late || 0) / attStats.totalDays) * c
                        : 0;
                    return (
                      <div className="flex flex-col items-center justify-center p-2 text-center">
                        <span className="text-xs font-semibold uppercase text-slate-500 mb-2">
                          Faculty Attendance Ratio
                        </span>
                        <div className="relative w-36 h-36 flex items-center justify-center">
                          <svg
                            className="w-full h-full transform -rotate-90"
                            viewBox="0 0 100 100"
                          >
                            <circle
                              cx="50"
                              cy="50"
                              r="40"
                              stroke="#f1f5f9"
                              strokeWidth="10"
                              fill="transparent"
                            />
                            <circle
                              cx="50"
                              cy="50"
                              r="40"
                              stroke="#059669"
                              strokeWidth="10"
                              fill="transparent"
                              strokeDasharray={`${presentStroke} ${c}`}
                              strokeDashoffset={0}
                              strokeLinecap="round"
                            />
                            <circle
                              cx="50"
                              cy="50"
                              r="40"
                              stroke="#2563eb"
                              strokeWidth="10"
                              fill="transparent"
                              strokeDasharray={`${lateStroke} ${c}`}
                              strokeDashoffset={-presentStroke}
                            />
                            <circle
                              cx="50"
                              cy="50"
                              r="40"
                              stroke="#f59e0b"
                              strokeWidth="10"
                              fill="transparent"
                              strokeDasharray={`${leaveStroke} ${c}`}
                              strokeDashoffset={-(presentStroke + lateStroke)}
                            />
                            <circle
                              cx="50"
                              cy="50"
                              r="40"
                              stroke="#ef4444"
                              strokeWidth="10"
                              fill="transparent"
                              strokeDasharray={`${absentStroke} ${c}`}
                              strokeDashoffset={
                                -(presentStroke + lateStroke + leaveStroke)
                              }
                            />
                          </svg>
                          <div className="absolute flex flex-col items-center">
                            <span className="text-2xl font-extrabold text-slate-800">
                              {attStats.percentage}%
                            </span>
                            <span className="text-[10px] uppercase font-bold text-slate-400">
                              Punctuality
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mt-4 text-[11px] font-semibold flex-wrap justify-center">
                          <span className="flex items-center gap-1 text-emerald-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />{" "}
                            Present ({attStats.present})
                          </span>
                          <span className="flex items-center gap-1 text-blue-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />{" "}
                            Late ({attStats.late || 0})
                          </span>
                          <span className="flex items-center gap-1 text-amber-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />{" "}
                            Leaves ({attStats.leaves})
                          </span>
                          <span className="flex items-center gap-1 text-rose-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />{" "}
                            Absent ({attStats.absent})
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </Panel>

                <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between">
                    <span className="text-xs font-semibold text-slate-500">
                      Working Days
                    </span>
                    <span className="text-3xl font-extrabold text-slate-800 mt-2">
                      {attStats.totalDays}
                    </span>
                    <span className="text-xs text-slate-400">
                      Total Academic Days
                    </span>
                  </div>
                  <div className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between relative">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-emerald-600">
                        Present (On-Duty)
                      </span>
                      {attStats.late > 0 && (
                        <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-blue-100 text-blue-700 border border-blue-200">
                          ⏱️ {attStats.late} Late
                        </span>
                      )}
                    </div>
                    <span className="text-3xl font-extrabold text-emerald-700 mt-2">
                      {attStats.present + (attStats.late || 0)}
                    </span>

                    {/* Visual Line / Bar for On-Time vs Late Breakdown */}
                    <div className="mt-3 space-y-1">
                      <div className="flex justify-between items-center text-[10px] text-slate-500 font-medium">
                        <span>Breakdown</span>
                        <span className="flex items-center gap-1.5">
                          <span className="text-emerald-700 font-bold">
                            🟢 {attStats.present} On-time
                          </span>
                          <span className="text-blue-700 font-bold">
                            🔵 {attStats.late || 0} Late
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex">
                        {attStats.present > 0 && (
                          <div
                            style={{
                              width: `${(attStats.present / (attStats.present + (attStats.late || 0) || 1)) * 100}%`,
                            }}
                            className="bg-emerald-600 h-full transition-all duration-300"
                          />
                        )}
                        {attStats.late > 0 && (
                          <div
                            style={{
                              width: `${((attStats.late || 0) / (attStats.present + (attStats.late || 0) || 1)) * 100}%`,
                            }}
                            className="bg-blue-600 h-full transition-all duration-300"
                          />
                        )}
                        {attStats.present + (attStats.late || 0) === 0 && (
                          <div className="w-full bg-slate-200 h-full" />
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between">
                    <span className="text-xs font-semibold text-amber-600">
                      Leaves Availed
                    </span>
                    <span className="text-3xl font-extrabold text-amber-700 mt-2">
                      {attStats.leaves}
                    </span>
                    <span className="text-xs text-amber-600">
                      Remaining Balance: 14
                    </span>
                  </div>
                </div>
              </div>

              {/* Monthly Calendar View */}
              <Panel>
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <h3 className="font-bold text-slate-800 text-base">
                      Monthly Faculty Attendance Grid
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Check-in biometric logs and daily duty verification
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-500">
                        Year:
                      </span>
                      <select
                        value={attCalYear}
                        onChange={(e) => setAttCalYear(Number(e.target.value))}
                        className="h-8 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 focus:border-teal-700 focus:outline-none"
                      >
                        <option value={2026}>2026</option>
                        <option value={2025}>2025</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-500">
                        Month:
                      </span>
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
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
                    {monthDaysData.map((d) => (
                      <div
                        key={d.dayNum}
                        className={`relative flex flex-col justify-between p-2.5 rounded-2xl border transition-all duration-200 min-h-[92px] ${
                          d.isWeekend
                            ? "bg-slate-50/80 border-slate-200 text-slate-400"
                            : d.status === "Present"
                              ? "bg-emerald-50/60 border-emerald-200 text-emerald-950 hover:shadow-sm"
                              : d.status === "Late"
                                ? "bg-blue-50/60 border-blue-200 text-blue-950 hover:shadow-sm"
                                : d.status === "Leave"
                                  ? "bg-amber-50/60 border-amber-200 text-amber-950 hover:shadow-sm"
                                  : "bg-rose-50/60 border-rose-200 text-rose-950 hover:shadow-sm"
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="text-base font-extrabold leading-none block">
                              {d.dayNum}
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-wider opacity-75 mt-0.5 block">
                              {d.dayName}
                            </span>
                          </div>
                          {!d.isWeekend && (
                            <span className="text-[10px] font-mono text-slate-500 font-medium">
                              {d.status === "Present" ? d.time : "—"}
                            </span>
                          )}
                        </div>

                        <div className="mt-2">
                          {d.isWeekend ? (
                            <span className="inline-block px-2 py-0.5 rounded-md bg-slate-200 text-slate-600 text-[10px] font-extrabold uppercase">
                              {d.status === "Weekend" ? "OFF DAY" : d.status}
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                d.status === "Present"
                                  ? "bg-emerald-600 text-white"
                                  : d.status === "Late"
                                    ? "bg-blue-600 text-white"
                                    : d.status === "Leave"
                                      ? "bg-amber-500 text-white"
                                      : "bg-rose-600 text-white"
                              }`}
                            >
                              {(d.status === "Present" ||
                                d.status === "Late") &&
                                "✓ "}
                              {d.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Panel>

              {/* Attendance Log Table */}
              <Panel>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-slate-800">
                      Biometric Punch, Snapshot &amp; Working Hours
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Official machine punch-in, punch-out times, snapshots and
                      working hours
                    </p>
                  </div>
                  <Badge text={`${currentAttendance.logs.length} Entries`} />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase">
                      <tr>
                        <th className="px-4 py-3">Snapshot</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Day</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Punch In Time</th>
                        <th className="px-4 py-3">Punch Out Time</th>
                        <th className="px-4 py-3">Working Hours</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {currentAttendance.logs.map(
                        (log: AttendanceLogItem, i: number) => (
                          <tr
                            key={i}
                            className="hover:bg-slate-50/70 transition-colors"
                          >
                            <td className="px-4 py-3">
                              {log.snapshotUrl ? (
                                <a
                                  href={log.snapshotUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Click to view full image"
                                >
                                  <img
                                    src={log.snapshotUrl}
                                    alt="Snapshot"
                                    className="h-10 w-10 rounded-lg object-cover border border-slate-200 hover:scale-105 transition shadow-sm"
                                  />
                                </a>
                              ) : (
                                <span className="text-slate-400 text-xs">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-medium">
                              {log.date}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {log.day}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-1 rounded-md text-xs font-bold ${
                                  log.status === "Present"
                                    ? "bg-emerald-100 text-emerald-700"
                                    : log.status === "Late"
                                      ? "bg-blue-100 text-blue-700"
                                      : log.status === "Leave"
                                        ? "bg-amber-100 text-amber-700"
                                        : "bg-rose-100 text-rose-700"
                                }`}
                              >
                                {log.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs">
                              {log.checkIn || log.time || "—"}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs">
                              {log.checkOut || "—"}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                              {log.workingHours || "—"}
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
          );
        })()}

      {/* TAB 2: PAYROLL & SALARY LEDGER */}
      {activeTab === "payroll" && (
        <div className="space-y-6">
          {/* Top Quick Stats Summary (Same as before) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Panel className="p-5 flex flex-col justify-between">
              <span className="text-xs font-semibold text-slate-500 mb-1">
                Gross Payroll Billed
              </span>
              <p className="text-2xl font-extrabold text-slate-800">
                Rs. {computedTotal.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Total accumulated base salaries
              </p>
            </Panel>
            <Panel className="p-5 flex flex-col justify-between bg-emerald-50/30 border-emerald-200">
              <span className="text-xs font-semibold text-emerald-700 mb-1">
                Total Disbursed (Cleared)
              </span>
              <p className="text-2xl font-extrabold text-emerald-800">
                Rs. {computedDisbursed.toLocaleString()}
              </p>
              <p className="text-[11px] text-emerald-600/80 mt-1">
                Payments marked as Paid
              </p>
            </Panel>
            <Panel className="p-5 flex flex-col justify-between bg-rose-50/40 border-rose-200">
              <span className="text-xs font-semibold text-rose-700 mb-1">
                Pending Balance (Due)
              </span>
              <p className="text-2xl font-extrabold text-rose-800">
                Rs. {computedPending.toLocaleString()}
              </p>
              <p className="text-[11px] text-rose-600/80 mt-1">
                Currently processing or unpaid
              </p>
            </Panel>
            <Panel className="p-5 flex flex-col justify-between bg-amber-50/50 border-amber-200">
              <span className="text-xs font-semibold text-amber-700 mb-1">
                Upcoming Salary Review
              </span>
              <p className="text-lg font-bold font-mono text-amber-900 mt-2">
                {nextReviewDate}
              </p>
              <button
                type="button"
                onClick={() => setShowSalaryStructureModal(true)}
                className="mt-2 text-left text-xs font-bold text-amber-800 hover:underline"
              >
                ✏️ Adjust Base Salary Now
              </button>
            </Panel>
          </div>

          <Panel>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-800">
                  Monthly Payslips &amp; Ledger History
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Itemized invoices, arrears zero-balance clubbing, and
                  disbursements
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedSalaryFilter}
                  onChange={(e) => setSelectedSalaryFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-700"
                >
                  <option value="All Time">All Time Records</option>
                  <option value="Pending Disbursements">Pending Only</option>
                </select>
                {/* 👈 NEW PAYMENT BUTTON ADDED HERE */}
                <button
                  onClick={handleOpenFreshPayModal}
                  className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold shadow-sm hover:bg-teal-800 transition flex items-center gap-1.5"
                >
                  💵 Pay Salary / Clear Arrears
                </button>
              </div>
            </div>

            {/* (Your existing salarySlips table code remains identical here) */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 uppercase font-semibold tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Month / Period</th>
                    <th className="px-5 py-3">Base Salary</th>
                    <th className="px-5 py-3 text-center">Prev Dues</th>
                    <th className="px-5 py-3 text-center">Deductions</th>
                    <th className="px-5 py-3">Net Disbursed</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Details & Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {[...salarySlips]
                    .sort((a, b) => {
                      const [monthA, yearA] = a.month.split(" ");
                      const [monthB, yearB] = b.month.split(" ");
                      const yearNumA = Number(yearA);
                      const yearNumB = Number(yearB);
                      if (yearNumA !== yearNumB) return yearNumB - yearNumA;
                      return (
                        ALL_MONTHS.indexOf(monthB) - ALL_MONTHS.indexOf(monthA)
                      );
                    })
                    .map((slip: SalaryPayslip) => {
                      const isExpanded = viewingSlip?.id === slip.id;
                      const isPaid = slip.status === "Paid";
                      return (
                        <Fragment key={slip.rawId || slip.id}>
                          <tr
                            className={`transition-colors ${isExpanded ? "bg-teal-50/40" : "hover:bg-slate-50/70"}`}
                          >
                            <td className="px-5 py-4 font-bold text-slate-700">
                              {slip.month}
                            </td>
                            <td className="px-5 py-4 font-semibold text-slate-800">
                              Rs. {slip.basicSalary.toLocaleString()}
                            </td>
                            <td className="px-5 py-4 text-center">
                              {(slip.previousDuesAdded ?? 0) > 0 ? (
                                <span
                                  className={`font-bold px-2.5 py-1 rounded-full border ${isPaid ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-rose-700 bg-rose-50 border-rose-200"}`}
                                >
                                  + Rs.{" "}
                                  {(
                                    slip.previousDuesAdded ?? 0
                                  ).toLocaleString()}{" "}
                                  {slip.duesIndexes &&
                                    slip.duesIndexes.length > 0 &&
                                    `(${slip.duesIndexes.join(",")})`}
                                </span>
                              ) : (
                                <span className="text-slate-400 font-medium">
                                  Rs. 0
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-4 text-center">
                              {slip.deductions > 0 ? (
                                <span className="font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                                  - Rs. {slip.deductions.toLocaleString()}
                                </span>
                              ) : (
                                <span className="text-slate-400 font-medium">
                                  Rs. 0
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <div className="inline-flex items-center gap-1.5 font-extrabold text-slate-900">
                                {isPaid ? (
                                  <IoCheckmarkSharp
                                    size={14}
                                    className="text-emerald-600"
                                  />
                                ) : (
                                  <RxCross2
                                    size={14}
                                    className="text-amber-500"
                                  />
                                )}
                                <span>
                                  Rs. {slip.netPayable.toLocaleString()}
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              {isPaid ? (
                                <span className="px-3 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Paid
                                </span>
                              ) : (
                                <span className="px-3 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200">
                                  {slip.status || "Processing"}
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() =>
                                    setViewingSlip(isExpanded ? null : slip)
                                  }
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${isExpanded ? "bg-teal-700 text-white border-teal-700 shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
                                >
                                  👁️ {isExpanded ? "Close" : "Details"}
                                </button>
                              </div>
                            </td>
                          </tr>

                          {/* 👈 MISSING DETAILED INVOICE DRAWER ADDED HERE */}
                          {isExpanded && (
                            <tr>
                              <td
                                colSpan={7}
                                className="bg-slate-50/95 p-5 sm:p-7 border-b-2 border-teal-600"
                              >
                                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between border-b border-slate-100 pb-4 mb-4 gap-4">
                                    <div>
                                      <div className="flex items-center gap-2 mb-1.5">
                                        <span className="rounded-md bg-teal-800 px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                                          Official Salary Invoice
                                        </span>
                                        <h4 className="text-sm font-bold text-slate-900">
                                          LEARNING GROVE SCHOOL SYSTEM
                                        </h4>
                                      </div>
                                      <p className="text-xs font-semibold text-slate-600">
                                        Remuneration Advice & Settlement
                                        Statement • {slip.month}
                                      </p>
                                      <p className="text-[11px] text-slate-400 mt-1">
                                        Period Covered: {slip.coveredPeriod}
                                      </p>
                                    </div>
                                    <div className="text-left sm:text-right">
                                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                        Voucher / Record Code
                                      </p>
                                      <p className="font-mono text-sm font-black text-slate-800">
                                        {slip.id}
                                      </p>
                                      <p className="text-[11px] text-slate-500 font-mono mt-1">
                                        Date: {slip.disbursementDate}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="grid gap-4 md:grid-cols-2">
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs space-y-1.5">
                                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                          Sent From (Employer Account)
                                        </span>
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700">
                                          Corporate
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          Organization Title:
                                        </span>{" "}
                                        <b className="text-slate-800 text-right">
                                          {slip.senderAccountTitle}
                                        </b>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          Bank Name:
                                        </span>{" "}
                                        <span className="font-semibold text-slate-700">
                                          {slip.senderBank}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          Sender IBAN:
                                        </span>{" "}
                                        <span className="font-mono text-slate-800 font-bold">
                                          {slip.senderIban}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 text-xs space-y-1.5">
                                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-teal-200/80">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                                          Sent To (Faculty Account)
                                        </span>
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-200/50 text-teal-800">
                                          Verified Payee
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          Beneficiary Name:
                                        </span>{" "}
                                        <b className="text-teal-950 text-right">
                                          {slip.receiverAccountTitle}
                                        </b>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          Bank Name:
                                        </span>{" "}
                                        <span className="font-semibold text-slate-800">
                                          {slip.receiverBank}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          Receiver IBAN:
                                        </span>{" "}
                                        <span className="font-mono text-teal-950 font-bold">
                                          {slip.receiverIban}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="mt-5 space-y-2 text-xs border-b border-slate-200 pb-4">
                                    <div className="flex justify-between py-1.5 text-slate-600 font-semibold border-b border-dashed border-slate-200 pb-2">
                                      <span>
                                        Agreed Base Compensation (
                                        {slip.month.split(" ")[0]})
                                      </span>
                                      <span className="text-slate-800 font-bold">
                                        Rs. {slip.basicSalary.toLocaleString()}
                                      </span>
                                    </div>

                                    {(slip.previousDuesAdded ?? 0) > 0 && (
                                      <div className="flex justify-between py-1.5 text-emerald-700 font-semibold">
                                        <span>
                                          + Pending Arrears / Prior Months
                                          Unpaid Dues Added
                                        </span>
                                        <span className="font-bold">
                                          + Rs.{" "}
                                          {(
                                            slip.previousDuesAdded ?? 0
                                          ).toLocaleString()}
                                        </span>
                                      </div>
                                    )}

                                    {slip.deductions > 0 && (
                                      <div className="flex justify-between py-1.5 text-rose-600 font-semibold">
                                        <span>
                                          - Total Deductions Withheld (Taxes,
                                          Leaves, Fines)
                                        </span>
                                        <span className="font-bold">
                                          - Rs.{" "}
                                          {slip.deductions.toLocaleString()}
                                        </span>
                                      </div>
                                    )}

                                    {Array.isArray(slip.deductionsList) &&
                                      slip.deductionsList.length > 0 &&
                                      slip.deductionsList.map(
                                        (
                                          note: DeductionDetail,
                                          idx: number,
                                        ) => (
                                          <div
                                            key={idx}
                                            className="flex justify-between py-1.5 text-slate-500 bg-slate-50/50 px-2 rounded-md italic"
                                          >
                                            <span>
                                              • {note.title}: {note.reason}
                                            </span>
                                            <span className="font-mono text-slate-600 font-semibold">
                                              {note.amount > 0
                                                ? `- Rs. ${note.amount}`
                                                : "—"}
                                            </span>
                                          </div>
                                        ),
                                      )}

                                    <div className="flex justify-between items-center bg-teal-50 p-3 rounded-xl mt-3 border border-teal-100">
                                      <div className="flex items-center gap-2">
                                        {isPaid ? (
                                          <IoCheckmarkSharp
                                            size={20}
                                            className="text-emerald-600"
                                          />
                                        ) : (
                                          <RxCross2
                                            size={20}
                                            className="text-amber-600"
                                          />
                                        )}
                                        <span className="text-[11px] font-black uppercase tracking-wider text-teal-900">
                                          Net Final Amount Transferred
                                        </span>
                                      </div>
                                      <span className="text-xl font-black text-teal-950">
                                        Rs. {slip.netPayable.toLocaleString()}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500">
                                    <div>
                                      <p>
                                        Payment Mode:{" "}
                                        <b className="text-slate-700">
                                          {slip.method}
                                        </b>
                                      </p>
                                      <p>
                                        Transaction Reference:{" "}
                                        <b className="font-mono text-slate-800">
                                          {slip.transactionRef}
                                        </b>
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <button
                                        onClick={() => window.print()}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition"
                                      >
                                        🖨️ Print Document
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* 👈 NEW: SMART PAYMENT EXECUTION MODAL */}
          {isPayModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
              <div className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl max-h-[92vh] flex flex-col">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Authorize & Mark Salary as Paid
                    </h3>
                    <p className="text-xs text-slate-500">
                      Select arrears, configure deductions, and authorize
                      payment for {teacher?.name}.
                    </p>
                  </div>
                  <button
                    onClick={() => setIsPayModalOpen(false)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                  >
                    <RxCross2 size={18} />
                  </button>
                </div>

                <form
                  onSubmit={handleExecutePayment}
                  className="flex-1 overflow-y-auto py-4 space-y-5 text-xs"
                >
                  {/* Billing Period Selection */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <label className="font-bold text-slate-800 block text-xs">
                      Step 1: Current Salary Billing Period
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-500">
                          Month of Salary
                        </label>
                        <select
                          value={payMonth}
                          onChange={(e) => setPayMonth(e.target.value)}
                          className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 font-semibold text-slate-700 outline-none focus:border-teal-500"
                        >
                          {ALL_MONTHS.map((m) => {
                            const rec = salarySlips.find(
                              (p) =>
                                p.month.split(" ")[0] === m &&
                                Number(p.month.split(" ")[1]) === payYear,
                            );
                            if (!rec) return null; // 👈 Hide if not generated yet
                            const isPaid = rec.status?.toLowerCase() === "paid";
                            return (
                              <option key={m} value={m} disabled={isPaid}>
                                {m} {isPaid ? "(✓ Already Paid )" : ""}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-500">
                          Fiscal Year
                        </label>
                        <select
                          value={payYear}
                          onChange={(e) => setPayYear(Number(e.target.value))}
                          className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 font-semibold text-slate-700 outline-none focus:border-teal-500"
                        >
                          <option value={2026}>2026</option>
                          <option value={2025}>2025</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Arrears Selection */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <label className="font-bold text-slate-800 block text-xs">
                      Step 2: Choose Previous Arrears to Pay (Optional)
                    </label>
                    {activeTeacherUnpaidList.length > 0 ? (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2">
                        <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                          <span className="font-bold text-amber-900">
                            ⚠️ Select Pending Arrears Months to Clear:
                          </span>
                          <b className="text-amber-950 text-sm">
                            Rs. {selectedArrearsTotalAmount.toLocaleString()}
                          </b>
                        </div>
                        <div className="space-y-1.5 pt-1">
                          {activeTeacherUnpaidList.map((p) => {
                            const isChecked = selectedArrearsIds.includes(
                              p.rawId || p.id,
                            );
                            return (
                              <label
                                key={p.id}
                                className={`flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer transition ${isChecked ? "bg-amber-100/70 border-amber-300 font-bold" : "bg-white border-amber-200/60 font-semibold"} text-slate-700`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() =>
                                      handleToggleArrearsCheckbox(
                                        p.rawId || p.id,
                                      )
                                    }
                                    className="size-4 accent-teal-700 cursor-pointer"
                                  />
                                  <span>📅 {p.month}</span>
                                </div>
                                <span className="text-teal-900">
                                  Rs. {teacher?.basicSalary.toLocaleString()}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">
                        <IoCheckmarkSharp size={14} /> No previous pending
                        arrears for prior months. Account fully reconciled.
                      </div>
                    )}
                  </div>

                  {/* Custom Deductions */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 block text-xs">
                        Step 3: Deductions & Penalties (Optional)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomDeductions([
                            ...customDeductions,
                            {
                              id: `ded-${Date.now()}`,
                              title: "",
                              amount: 0,
                              reason: "",
                            },
                          ])
                        }
                        className="text-xs font-bold text-teal-700 hover:underline"
                      >
                        + Add Deduction
                      </button>
                    </div>
                    {customDeductions.length > 0 ? (
                      <div className="space-y-2">
                        {customDeductions.map((d, idx) => (
                          <div
                            key={d.id}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-700">
                                Deduction #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setCustomDeductions(
                                    customDeductions.filter(
                                      (item) => item.id !== d.id,
                                    ),
                                  )
                                }
                                className="text-slate-400 hover:text-rose-600"
                              >
                                <RxCross2 size={16} />
                              </button>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                placeholder="Title (e.g. Late Arrival Fine)"
                                value={d.title}
                                onChange={(e) =>
                                  setCustomDeductions(
                                    customDeductions.map((item) =>
                                      item.id === d.id
                                        ? { ...item, title: e.target.value }
                                        : item,
                                    ),
                                  )
                                }
                                className="col-span-2 h-8 rounded-lg border border-slate-200 px-2.5 outline-none focus:border-teal-500"
                              />
                              <input
                                type="number"
                                placeholder="Amount (PKR)"
                                value={d.amount || ""}
                                onChange={(e) =>
                                  setCustomDeductions(
                                    customDeductions.map((item) =>
                                      item.id === d.id
                                        ? {
                                            ...item,
                                            amount: Number(e.target.value),
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className="h-8 rounded-lg border border-slate-200 px-2.5 font-semibold text-rose-600 outline-none focus:border-teal-500"
                              />
                            </div>
                            <input
                              placeholder="Explanation reason..."
                              value={d.reason}
                              onChange={(e) =>
                                setCustomDeductions(
                                  customDeductions.map((item) =>
                                    item.id === d.id
                                      ? { ...item, reason: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                              className="h-8 w-full rounded-lg border border-slate-200 px-2.5 outline-none focus:border-teal-500"
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">
                        No deductions configured.
                      </p>
                    )}
                  </div>

                  {/* Summary Block */}
                  <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-2 text-xs">
                    <p className="font-bold text-teal-900 uppercase tracking-wide text-[11px]">
                      Final Payment Disbursement Summary
                    </p>
                    <div className="space-y-1 text-slate-600">
                      <div className="flex justify-between">
                        <span>
                          Base Salary ({payMonth} {payYear}):
                        </span>
                        <b className="text-slate-800">
                          Rs. {teacher?.basicSalary.toLocaleString()}
                        </b>
                      </div>
                      <div className="flex justify-between text-emerald-700">
                        <span>
                          + Selected Arrears ({selectedArrearsIds.length}{" "}
                          months):
                        </span>
                        <b>
                          + Rs. {selectedArrearsTotalAmount.toLocaleString()}
                        </b>
                      </div>
                      {calculatedDeductionsTotal > 0 && (
                        <div className="flex justify-between text-rose-600">
                          <span>- Total Deductions Withheld:</span>
                          <b>
                            - Rs. {calculatedDeductionsTotal.toLocaleString()}
                          </b>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-teal-200 pt-2 text-sm font-extrabold text-teal-950">
                        <span>Net Final Amount to Transfer:</span>
                        <span className="text-base">
                          Rs. {finalPayableAmount.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setIsPayModalOpen(false)}
                      className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition bg-teal-700 hover:bg-teal-800"
                    >
                      Confirm & Mark as Paid
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ACADEMIC SCHEDULE & ASSIGNED SUBJECTS */}
      {activeTab === "schedule" &&
        (() => {
          // Dynamically calculate assigned subjects and workloads directly from the timetable grid
          const activeClasses = timetable.filter(
            (s) => !s.isBreak && !s.isFree && s.class,
          );
          const uniqueSubjectsMap = new Map();

          activeClasses.forEach((slot) => {
            const key = `${slot.class}-${slot.section}-${slot.subject}`;
            if (uniqueSubjectsMap.has(key)) {
              uniqueSubjectsMap.get(key).periodsPerWeek += 1;
            } else {
              uniqueSubjectsMap.set(key, {
                class: slot.class,
                section: slot.section,
                subject: slot.subject,
                periodsPerWeek: 1,
              });
            }
          });
          const derivedAssignedSubjects = Array.from(
            uniqueSubjectsMap.values(),
          );

          return (
            <div className="space-y-6">
              <div className="grid md:grid-cols-3 gap-6">
                <Panel>
                  <h3 className="font-bold text-slate-800 mb-2 pb-2 border-b border-slate-100 text-sm">
                    Workload &amp; Role Summary
                  </h3>
                  <div className="space-y-3 text-xs">
                    <div className="p-3 rounded-xl bg-teal-50 border border-teal-200">
                      <span className="text-teal-900 font-semibold block">
                        Class Teacher (Incharge):
                      </span>
                      <span className="text-sm font-bold text-teal-950 mt-0.5 block">
                        {teacher?.classInCharge || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-slate-100">
                      <span className="text-slate-500">
                        Weekly Teaching Load
                      </span>
                      <span className="font-bold text-slate-800">
                        {activeClasses.length} Periods / Week
                      </span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-slate-100">
                      <span className="text-slate-500">Department</span>
                      <span className="font-medium text-slate-800">
                        {teacher?.department}
                      </span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500">Campus Timing</span>
                      <span className="font-medium text-slate-800">
                        {teacher?.shiftTiming}
                      </span>
                    </div>
                  </div>
                </Panel>

                <div className="md:col-span-2">
                  <Panel>
                    <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
                      <div>
                        <h3 className="font-bold text-slate-800 text-sm">
                          Assigned Classes &amp; Course Mapping
                        </h3>
                        <p className="text-xs text-slate-500">
                          Auto-generated from active schedule timetable
                        </p>
                      </div>
                      <Badge
                        text={`${derivedAssignedSubjects.length} Classes`}
                      />
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase">
                          <tr>
                            <th className="px-3.5 py-2.5">
                              Class &amp; Section
                            </th>
                            <th className="px-3.5 py-2.5">Subject</th>
                            <th className="px-3.5 py-2.5 text-center">
                              Periods / Wk
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {derivedAssignedSubjects.length > 0 ? (
                            derivedAssignedSubjects.map(
                              (
                                sub: {
                                  class: string;
                                  section: string;
                                  subject: string;
                                  periodsPerWeek: number;
                                },
                                idx: number,
                              ) => (
                                <tr key={idx} className="hover:bg-slate-50/70">
                                  <td className="px-3.5 py-3 font-semibold text-slate-800">
                                    {/* 👈 FIX 1: Proper spacing and rendering for Class and Section */}
                                    {sub.class} - {sub.section}
                                  </td>
                                  <td className="px-3.5 py-3 font-medium text-teal-800">
                                    {sub.subject}
                                  </td>
                                  <td className="px-3.5 py-3 text-center font-bold text-slate-600">
                                    {sub.periodsPerWeek}
                                  </td>
                                </tr>
                              ),
                            )
                          ) : (
                            <tr>
                              <td
                                colSpan={3}
                                className="px-3.5 py-6 text-center text-slate-400 italic"
                              >
                                No assigned classes found. Add periods to the
                                schedule below.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Panel>
                </div>
              </div>

              <Panel>
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-800 text-base">
                        Weekly Class Timetable Schedule
                      </h3>
                      <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-teal-100 text-teal-800">
                        Live Grid
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Click any free or active period to configure schedule
                      data.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {["All", ...daysList].map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        className={`px-3 py-1 rounded-xl text-xs font-semibold transition ${selectedDay === day ? "bg-teal-700 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 py-3 text-xs font-medium border-b border-slate-50 text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-md bg-teal-600" /> Active
                    Class
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-md bg-amber-400" /> Break /
                    Recess
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-md border border-slate-300 bg-slate-50" />{" "}
                    Free Period
                  </span>
                  <span className="text-slate-400 ml-auto hidden sm:inline">
                    💡 Changes sync instantly to database
                  </span>
                </div>
                <div className="mt-4 space-y-6">
                  {(selectedDay === "All"
                    ? daysList
                    : [selectedDay as (typeof daysList)[number]]
                  ).map((day) => {
                    const daySlots = timetable
                      .filter((s) => s.day === day)
                      .sort((a, b) => a.periodNo - b.periodNo);
                    return (
                      <div
                        key={day}
                        className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <span className="flex items-center justify-center w-7 h-7 rounded-xl bg-teal-800 text-white text-xs font-bold shadow-sm">
                              {day.slice(0, 2)}
                            </span>
                            <h4 className="font-bold text-slate-800 text-sm">
                              {day}
                            </h4>
                          </div>
                          <span className="text-xs text-slate-500 font-medium">
                            {
                              daySlots.filter((s) => !s.isBreak && !s.isFree)
                                .length
                            }{" "}
                            Teaching Periods
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                          {daySlots.map((slot) => {
                            if (slot.isBreak) {
                              return (
                                <div
                                  key={slot.id}
                                  onClick={() => setEditingSlot(slot)}
                                  className="group relative flex flex-col justify-between p-3 rounded-2xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 transition-all cursor-pointer shadow-sm hover:shadow"
                                >
                                  <div className="flex justify-between items-start">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-800">
                                      Break #{slot.periodNo}
                                    </span>
                                    <span className="text-[10px] font-bold text-amber-700 opacity-80 group-hover:opacity-100">
                                      ✏️ Edit
                                    </span>
                                  </div>
                                  <div className="my-2.5 text-center">
                                    <span className="text-xl">🥪</span>
                                    <p className="text-xs font-bold text-amber-900 mt-1">
                                      Recess / Break
                                    </p>
                                  </div>
                                  <div className="text-[10px] text-center font-mono font-semibold text-amber-800 bg-amber-200/60 rounded-lg py-0.5">
                                    {slot.startTime} – {slot.endTime}
                                  </div>
                                </div>
                              );
                            }

                            if (slot.isFree) {
                              return (
                                <div
                                  key={slot.id}
                                  onClick={() => {
                                    // 1. Kisi doosre din (day) se is period ka original time nikalna (Smart Check)
                                    const exactSlot = timetable.find(
                                      (s) =>
                                        s.periodNo === slot.periodNo &&
                                        s.startTime &&
                                        s.startTime !== "—",
                                    );

                                    // Agar kisi aur din ye period assign hai toh wahan se time uthayega, warna default fallback use karega
                                    const defaultStart = exactSlot
                                      ? exactSlot.startTime
                                      : slot.periodNo === 1
                                        ? "08:00 AM"
                                        : slot.periodNo === 2
                                          ? "08:45 AM"
                                          : slot.periodNo === 3
                                            ? "09:30 AM"
                                            : slot.periodNo === 4
                                              ? "10:15 AM"
                                              : slot.periodNo === 5
                                                ? "11:00 AM"
                                                : "11:45 AM";

                                    const defaultEnd = exactSlot
                                      ? exactSlot.endTime
                                      : slot.periodNo === 1
                                        ? "08:45 AM"
                                        : slot.periodNo === 2
                                          ? "09:30 AM"
                                          : slot.periodNo === 3
                                            ? "10:15 AM"
                                            : slot.periodNo === 4
                                              ? "11:00 AM"
                                              : slot.periodNo === 5
                                                ? "11:45 AM"
                                                : "12:30 PM";

                                    setEditingSlot({
                                      ...slot,
                                      isFree: false,
                                      isBreak: false,
                                      startTime:
                                        slot.startTime !== "—"
                                          ? slot.startTime
                                          : defaultStart,
                                      endTime:
                                        slot.endTime !== "—"
                                          ? slot.endTime
                                          : defaultEnd,
                                      class: "",
                                      section: "",
                                      subject: "",
                                      room: "",
                                    });
                                  }}
                                  className="group relative flex flex-col justify-between p-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 hover:border-teal-400 hover:bg-teal-50/30 transition-all cursor-pointer"
                                >
                                  <div className="flex justify-between items-start">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                      Period {slot.periodNo}
                                    </span>
                                    <span className="text-[10px] font-medium text-slate-400 group-hover:text-teal-700">
                                      ✏️ Assign
                                    </span>
                                  </div>
                                  <div className="my-3 text-center">
                                    <span className="text-xl font-black text-slate-400 block uppercase tracking-widest">
                                      Free
                                    </span>
                                    <span className="text-[10px] font-semibold text-slate-400 block mt-1">
                                      No Class Assigned
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-center font-mono text-slate-400 bg-slate-200/50 rounded-lg py-0.5">
                                    {slot.startTime} – {slot.endTime}
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={slot.id}
                                onClick={() => setEditingSlot(slot)}
                                className="group relative flex flex-col justify-between p-3 rounded-2xl border border-teal-200 bg-white hover:border-teal-400 hover:shadow-md transition-all cursor-pointer"
                              >
                                <div className="flex justify-between items-start">
                                  <span className="text-[10px] font-black uppercase tracking-wider text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-100">
                                    Period {slot.periodNo}
                                  </span>
                                  <span className="text-[10px] text-slate-400 group-hover:text-teal-700 font-bold">
                                    ✏️ Edit
                                  </span>
                                </div>
                                <div className="my-2 space-y-0.5">
                                  <p
                                    className="font-bold text-slate-800 text-xs truncate"
                                    title={slot.subject}
                                  >
                                    {slot.subject}
                                  </p>
                                  {/* 👈 FIX 2: Proper formatting for card details */}
                                  <p className="text-[11px] font-semibold text-teal-700">
                                    {slot.class} • {slot.section}
                                  </p>
                                  <p className="text-[10px] text-slate-500 flex items-center gap-1 font-medium">
                                    <span>📍</span> {slot.room || "Main Hall"}
                                  </p>
                                </div>
                                <div className="text-[10px] text-center font-mono font-medium text-slate-600 bg-slate-50 group-hover:bg-teal-50/60 rounded-lg py-0.5 border border-slate-100">
                                  {slot.startTime} – {slot.endTime}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            </div>
          );
        })()}

      {/* TAB 4: EXAMS HANDLING & GRADING */}

      {activeTab === "exams" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Panel className="p-5">
              <span className="text-xs font-semibold text-slate-500">
                Total Exams Assigned
              </span>
              <p className="text-3xl font-extrabold text-slate-800 mt-1">
                {examAssignments.length}
              </p>
            </Panel>
            <Panel className="p-5 bg-emerald-50/50 border-emerald-200">
              <span className="text-xs font-semibold text-emerald-700">
                Completed Grading
              </span>
              <p className="text-3xl font-extrabold text-emerald-800 mt-1">
                {
                  examAssignments.filter(
                    (e) =>
                      e.status?.toLowerCase() === "completed" ||
                      e.marks_uploaded_count === e.total_students_enrolled,
                  ).length
                }
              </p>
            </Panel>
            <Panel className="p-5 bg-amber-50/50 border-amber-200">
              <span className="text-xs font-semibold text-amber-700">
                Pending Submissions
              </span>
              <p className="text-3xl font-extrabold text-amber-800 mt-1">
                {
                  examAssignments.filter(
                    (e) =>
                      e.status?.toLowerCase() !== "completed" &&
                      e.marks_uploaded_count < e.total_students_enrolled,
                  ).length
                }
              </p>
            </Panel>
          </div>

          <Panel>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-800 text-base">
                  Grading & Exam Assignments
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Assigned papers, deadlines, and marks upload status
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="px-4 py-3">Exam Details</th>
                    <th className="px-4 py-3">Class / Subject</th>
                    <th className="px-4 py-3">
                      Timeline (Deadline vs Submitted)
                    </th>
                    <th className="px-4 py-3 text-center">Grading Progress</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {examAssignments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="text-center p-6 text-slate-400"
                      >
                        No exams assigned to this teacher yet.
                      </td>
                    </tr>
                  ) : (
                    examAssignments.map((exam) => {
                      const isComplete =
                        exam.marks_uploaded_count >=
                          exam.total_students_enrolled ||
                        exam.status?.toLowerCase() === "completed";
                      const progressPct =
                        exam.total_students_enrolled > 0
                          ? (exam.marks_uploaded_count /
                              exam.total_students_enrolled) *
                            100
                          : 0;

                      return (
                        <tr
                          key={exam.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-800">
                              {exam.exam_title}
                            </p>
                            <p className="text-[10px] text-slate-500 uppercase tracking-wider">
                              {exam.exam_type} • {exam.academic_session}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-teal-800">
                              {exam.subject_name}
                            </p>
                            <p className="text-[11px] text-slate-600">
                              Class {exam.grade} - {exam.section}
                            </p>
                          </td>

                          {/* UPDATED TIMELINE COLUMN */}
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-1.5">
                              <span className="text-[11px] font-medium text-slate-500">
                                Assigned:{" "}
                                <b className="text-slate-800">
                                  {exam.created_at
                                    ? new Date(
                                        exam.created_at,
                                      ).toLocaleDateString("en-GB")
                                    : "—"}
                                </b>
                              </span>
                              <span className="text-[11px] font-medium text-slate-500">
                                Deadline:{" "}
                                <b className="text-rose-700">
                                  {exam.submission_deadline
                                    ? new Date(
                                        exam.submission_deadline,
                                      ).toLocaleDateString("en-GB")
                                    : "—"}
                                </b>
                              </span>
                              {isComplete ? (
                                <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 w-fit px-1.5 py-0.5 rounded">
                                  Submitted:{" "}
                                  <b>
                                    {exam.updated_at
                                      ? new Date(
                                          exam.updated_at,
                                        ).toLocaleDateString("en-GB")
                                      : "—"}
                                  </b>
                                </span>
                              ) : (
                                <span className="text-[11px] font-medium text-amber-700 bg-amber-50 w-fit px-1.5 py-0.5 rounded">
                                  ⏳ Awaiting Submission
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col items-center justify-center space-y-1">
                              <span className="text-[10px] font-bold text-slate-600">
                                {exam.marks_uploaded_count} /{" "}
                                {exam.total_students_enrolled} Uploaded
                              </span>
                              <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${progressPct}%` }}
                                  className={`h-full ${isComplete ? "bg-emerald-500" : "bg-amber-500"}`}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {isComplete ? (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Completed
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                Pending
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => handleViewExamMarks(exam)}
                              className="px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 text-[11px] font-bold hover:bg-teal-100 transition shadow-sm"
                            >
                              👁️ View Marks
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {/* STUDENT MARKS VIEW MODAL */}
      {isExamModalOpen && selectedExamDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsExamModalOpen(false)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
          />
          <div className="relative w-full max-w-4xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 z-10 transform flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4 shrink-0">
              <div>
                <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                  <span className="text-xl">📊</span> Student Exam Scores
                </h3>
                <p className="text-xs font-semibold text-slate-500 mt-1">
                  {selectedExamDetails.exam_title} •{" "}
                  <span className="text-teal-700">
                    {selectedExamDetails.subject_name}
                  </span>{" "}
                  (Class {selectedExamDetails.grade}-
                  {selectedExamDetails.section})
                </p>
                <div className="flex gap-4 mt-2 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  <span>Total Marks: {selectedExamDetails.total_marks}</span>
                  <span>
                    Passing Marks: {selectedExamDetails.passing_marks}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setIsExamModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-2 bg-slate-50 hover:bg-slate-100 rounded-xl transition"
              >
                ✕ Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto min-h-[300px]">
              {isLoadingMarks ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-3">
                  <div className="w-8 h-8 border-4 border-teal-200 border-t-teal-700 rounded-full animate-spin" />
                  <span className="text-xs font-semibold">
                    Loading student marks...
                  </span>
                </div>
              ) : studentMarks.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400">
                  <span className="text-4xl mb-2">📄</span>
                  <span className="text-sm font-semibold">
                    No marks uploaded for this exam yet.
                  </span>
                </div>
              ) : (
                <table className="w-full text-left text-xs border border-slate-100 rounded-xl overflow-hidden">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-semibold sticky top-0">
                    <tr>
                      <th className="px-4 py-3 border-b border-slate-200">
                        Roll No
                      </th>
                      <th className="px-4 py-3 border-b border-slate-200">
                        Student Name
                      </th>
                      <th className="px-4 py-3 border-b border-slate-200 text-center">
                        Marks Obtained
                      </th>
                      <th className="px-4 py-3 border-b border-slate-200 text-center">
                        Percentage
                      </th>
                      <th className="px-4 py-3 border-b border-slate-200 text-center">
                        Result Status
                      </th>
                      <th className="px-4 py-3 border-b border-slate-200">
                        Remarks
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentMarks.map((mark) => {
                      const isAbsent = mark.is_absent;
                      const percentage =
                        !isAbsent && selectedExamDetails.total_marks > 0
                          ? (
                              (mark.obtained_marks /
                                selectedExamDetails.total_marks) *
                              100
                            ).toFixed(1)
                          : "0.0";
                      const hasPassed =
                        mark.obtained_marks >=
                        selectedExamDetails.passing_marks;

                      return (
                        <tr
                          key={mark.id}
                          className={`hover:bg-slate-50 transition ${isAbsent ? "bg-rose-50/20" : ""}`}
                        >
                          <td className="px-4 py-2.5 font-mono font-bold text-slate-600">
                            {mark.roll_number}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-slate-800">
                            {mark.student_name}
                          </td>
                          <td className="px-4 py-2.5 text-center font-bold">
                            {isAbsent ? (
                              <span className="text-rose-400">ABSENT</span>
                            ) : (
                              <span
                                className={
                                  hasPassed ? "text-teal-800" : "text-rose-600"
                                }
                              >
                                {mark.obtained_marks}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-center font-mono font-medium text-slate-500">
                            {isAbsent ? "—" : `${percentage}%`}
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            {isAbsent ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700">
                                Absent
                              </span>
                            ) : hasPassed ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700">
                                Passed
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-600">
                                Failed
                              </span>
                            )}
                          </td>
                          <td
                            className="px-4 py-2.5 text-slate-500 italic truncate max-w-[120px]"
                            title={mark.remarks}
                          >
                            {mark.remarks || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: TEACHER PROFILE & CREDENTIALS */}
      {activeTab === "profile" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-teal-50/70 border border-teal-200">
            <div>
              <h2 className="text-base font-extrabold text-teal-950">
                Faculty Master Dossier &amp; Institutional Profile
              </h2>
              <p className="text-xs text-teal-800 mt-0.5">
                Comprehensive record encompassing identity, verified
                credentials, workloads, and system rights
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("edit")}
              className="px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition shadow-sm"
            >
              ✏️ Edit Complete Dossier
            </button>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Panel>
              <div className="flex items-center justify-between pb-3 mb-1 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-teal-100 text-teal-800 text-xs font-bold">
                    1
                  </span>
                  <h3 className="font-bold text-slate-800 text-sm">
                    Basic Personal Information
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
                  Verified Identity
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Pura Naam (Official Name)
                  </span>
                  <span className="font-bold text-slate-800">
                    {teacher.fullName}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Father / Husband's Name
                  </span>
                  <span className="font-semibold text-slate-800">
                    {teacher.guardianOrHusbandName}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    CNIC Number
                  </span>
                  <span className="font-mono font-bold text-teal-900 bg-slate-100 px-2 py-0.5 rounded">
                    {teacher.cnic}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Date of Birth &amp; Gender
                  </span>
                  <span className="font-medium text-slate-800">
                    {teacher.dob} •{" "}
                    <b className="text-slate-900">{teacher.gender}</b> (Blood:{" "}
                    {teacher.bloodGroup})
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Primary Mobile Contact
                  </span>
                  <span className="font-mono font-bold text-slate-800">
                    {teacher.primaryMobile}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Active Official Email
                  </span>
                  <span className="font-medium text-teal-800">
                    {teacher.email}
                  </span>
                </div>
                <div className="py-2.5">
                  <div className="flex justify-between items-start">
                    <span className="text-slate-500 font-medium">
                      Current Address
                    </span>
                    <span className="font-medium text-slate-800 text-right max-w-xs">
                      {teacher.currentAddress}
                    </span>
                  </div>
                </div>
                <div className="py-2.5">
                  <div className="flex justify-between items-start">
                    <span className="text-slate-500 font-medium">
                      Permanent Address
                    </span>
                    <span className="font-medium text-slate-800 text-right max-w-xs">
                      {teacher.permanentAddress}
                    </span>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 mt-2">
                  <div className="flex justify-between items-center text-amber-950 font-semibold mb-1">
                    <span className="flex items-center gap-1">
                      <span>🚨</span> Emergency Contact Details:
                    </span>
                    <span className="font-mono font-bold">
                      {teacher.emergencyContactPhone}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-900">
                    Contact Person: <b>{teacher.emergencyContactName}</b>{" "}
                    (Relation: {teacher.emergencyContactRelation})
                  </p>
                </div>
              </div>
            </Panel>

            <Panel>
              <div className="flex items-center justify-between pb-3 mb-1 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-teal-100 text-teal-800 text-xs font-bold">
                    2
                  </span>
                  <h3 className="font-bold text-slate-800 text-sm">
                    Academic &amp; Professional Qualifications
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                  HEC / Board Verified
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Highest Degree / Qualification
                  </span>
                  <span className="font-extrabold text-teal-900">
                    {teacher.highestQualification}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Major Subject / Specialization
                  </span>
                  <span className="font-bold text-slate-800">
                    {teacher.majorSubject}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Graduating University / Institute
                  </span>
                  <span className="font-medium text-slate-800">
                    {teacher.instituteGraduated}
                  </span>
                </div>
                <div className="py-2.5">
                  <span className="text-slate-500 font-medium block mb-1">
                    Professional Certifications &amp; Diplomas:
                  </span>
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-medium">
                    {teacher.certifications}
                  </div>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Total Teaching Tenure
                  </span>
                  <span className="font-bold text-slate-800">
                    {teacher.totalExperience}
                  </span>
                </div>
                <div className="py-2.5">
                  <span className="text-slate-500 font-medium block mb-1">
                    Previous Work Experience (Schools/Colleges):
                  </span>
                  <p className="font-medium text-slate-800 bg-slate-50 p-2 rounded-xl border border-slate-100">
                    {teacher.previousInstitutes}
                  </p>
                </div>
                <div className="flex justify-between items-center py-2.5">
                  <span className="text-slate-500 font-medium">
                    Experience &amp; Relieving Letter / NOC
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                    ✓ {teacher.relievingLetterStatus}
                  </span>
                </div>
              </div>
            </Panel>

            <Panel>
              <div className="flex items-center justify-between pb-3 mb-1 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-teal-100 text-teal-800 text-xs font-bold">
                    3
                  </span>
                  <h3 className="font-bold text-slate-800 text-sm">
                    System &amp; Role Allocation
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
                  Academics
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Assigned Department
                  </span>
                  <span className="font-bold text-slate-800">
                    {teacher.department}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Class Teacher (Incharge Role)
                  </span>
                  <span className="font-extrabold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-100">
                    {teacher.classInCharge}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Weekly Target Workload
                  </span>
                  <span className="font-mono font-bold text-slate-800">
                    {teacher.weeklyWorkload}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Campus Shift Timings
                  </span>
                  <span className="font-medium text-slate-800">
                    {teacher.shiftTiming}
                  </span>
                </div>
                <div className="py-2.5">
                  <span className="text-slate-500 font-medium block mb-1.5">
                    Assigned Teaching Subjects &amp; Classes:
                  </span>
                  <div className="space-y-1.5">
                    {teacher.assignedSubjects.length > 0 ? (
                      teacher.assignedSubjects.map(
                        (
                          sub: {
                            class: string;
                            section: string;
                            subject: string;
                            periodsPerWeek?: number;
                          },
                          idx: number,
                        ) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200"
                          >
                            <span className="font-bold text-slate-800">
                              {sub.subject}
                            </span>
                            <span className="font-semibold text-teal-800 bg-white px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                              {sub.class} - {sub.section}
                            </span>
                          </div>
                        ),
                      )
                    ) : (
                      <div className="text-slate-500 italic">
                        No assigned subjects found
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Panel>
            <Panel>
              <div className="flex items-center justify-between pb-3 mb-1 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-teal-100 text-teal-800 text-xs font-bold">
                    4
                  </span>
                  <h3 className="font-bold text-slate-800 text-sm">
                    Payroll, HR &amp; Banking Details
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                  Confidential
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Employment Type
                  </span>
                  <span className="font-bold text-slate-800">
                    {teacher.employmentType}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Official Date of Joining
                  </span>
                  <span className="font-medium text-slate-800">
                    {teacher.joiningDate}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Probation Period Status
                  </span>
                  <span className="font-semibold text-slate-800">
                    {teacher.probationDuration}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Agreed Monthly Package
                  </span>
                  <span className="font-extrabold text-teal-900 text-sm">
                    Rs. {currentSalary.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Designated Salary Bank
                  </span>
                  <span className="font-semibold text-slate-800">
                    {teacher.bankName}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Bank Account Title
                  </span>
                  <span className="font-medium text-slate-800">
                    {teacher.bankAccountTitle}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    Bank Account Number
                  </span>
                  <span className="font-mono font-bold text-slate-800">
                    {teacher.bankAccountNumber}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 font-medium">
                    IBAN Number (1Link Wire)
                  </span>
                  <span className="font-mono font-bold text-teal-950 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                    {teacher.bankIban}
                  </span>
                </div>
              </div>
            </Panel>
            <Panel>
              <div className="flex items-center justify-between pb-3 mb-1 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-teal-100 text-teal-800 text-xs font-bold">
                    6
                  </span>
                  <h3 className="font-bold text-slate-800 text-sm">
                    System Access &amp; Security Setup
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md">
                  Role-Based Access
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex justify-between items-center py-2.5">
                  <span className="text-slate-500 font-medium">
                    Official Portal Username
                  </span>
                  <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                    {teacher.systemUsername}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2.5">
                  <span className="text-slate-500 font-medium">
                    Assigned System Role
                  </span>
                  <span className="font-bold text-teal-900 bg-teal-50 px-2 py-0.5 rounded border border-teal-100">
                    {teacher.systemRole}
                  </span>
                </div>
                <div className="py-2.5">
                  <span className="text-slate-500 font-medium block mb-1">
                    Permitted Module Authorizations:
                  </span>
                  <div className="p-2 rounded-xl bg-emerald-50/60 border border-emerald-200 text-emerald-950 font-medium">
                    {teacher.permissions}
                  </div>
                </div>
                <div className="py-2.5">
                  <span className="text-slate-500 font-medium block mb-1">
                    Enforced Access Restrictions:
                  </span>
                  <div className="p-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 font-medium flex items-center gap-1.5">
                    <span>🔒</span> {teacher.restrictedAccess}
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      alert(
                        `Reset password email link sent to ${teacher.email}`,
                      )
                    }
                    className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline"
                  >
                    🔑 Send Password Reset Link
                  </button>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {/* TAB 6: EDIT COMPLETE TEACHER DOSSIER */}
      {activeTab === "edit" && (
        <form onSubmit={handleProfileSave} className="space-y-6">
          <Panel>
            <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-4 mb-5 gap-3">
              <div>
                <h3 className="font-bold text-slate-800 text-base">
                  Edit Faculty Master Dossier
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Modify personal records, degrees, subjects, banking
                  credentials, and system access rights
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPromoteModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 transition shadow-sm"
                >
                  ⭐ Adjust Rank / Increment
                </button>
              </div>
            </div>

            {editSuccessMessage && (
              <div className="mb-5 rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
                <span>✓</span> Faculty master record and configuration updated
                successfully in Database!
              </div>
            )}

            <div className="space-y-6 text-xs">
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
                    Pura Naam (Official Name){" "}
                    <input
                      type="text"
                      value={teacher.fullName}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          fullName: e.target.value,
                          name: e.target.value,
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Father's / Husband's Name{" "}
                    <input
                      type="text"
                      value={teacher.guardianOrHusbandName || ""}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          guardianOrHusbandName: e.target.value,
                        })
                      }
                      placeholder="e.g. Tariq Mahmood Khan"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    CNIC / National Identity Number{" "}
                    <input
                      type="text"
                      value={teacher.cnic}
                      onChange={(e) =>
                        setTeacher({ ...teacher, cnic: e.target.value })
                      }
                      placeholder="42101-XXXXXXX-X"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono font-medium focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Date of Birth{" "}
                    <input
                      type="text"
                      value={teacher.dob}
                      onChange={(e) =>
                        setTeacher({ ...teacher, dob: e.target.value })
                      }
                      placeholder="e.g. 18 Apr 1991"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Gender
                    <select
                      value={teacher.gender}
                      onChange={(e) =>
                        setTeacher({ ...teacher, gender: e.target.value })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>
                  <label className="font-semibold text-slate-700">
                    Blood Group{" "}
                    <input
                      type="text"
                      value={teacher.bloodGroup}
                      onChange={(e) =>
                        setTeacher({ ...teacher, bloodGroup: e.target.value })
                      }
                      placeholder="e.g. O+, B+, A-"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Primary Mobile Contact{" "}
                    <input
                      type="text"
                      value={teacher.primaryMobile}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          primaryMobile: e.target.value,
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Active Official Email{" "}
                    <input
                      type="email"
                      value={teacher.email}
                      onChange={(e) =>
                        setTeacher({ ...teacher, email: e.target.value })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Profile Avatar Image URL{" "}
                    <input
                      type="text"
                      value={teacher.avatar}
                      onChange={(e) =>
                        setTeacher({ ...teacher, avatar: e.target.value })
                      }
                      placeholder="https://..."
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <label className="font-semibold text-slate-700">
                      Current Residential Address{" "}
                      <input
                        type="text"
                        value={teacher.currentAddress || teacher.address || ""}
                        onChange={(e) =>
                          setTeacher({
                            ...teacher,
                            currentAddress: e.target.value,
                            address: e.target.value,
                          })
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                      />
                    </label>
                    <label className="font-semibold text-slate-700">
                      Permanent Residential Address{" "}
                      <input
                        type="text"
                        value={
                          teacher.permanentAddress || teacher.address || ""
                        }
                        onChange={(e) =>
                          setTeacher({
                            ...teacher,
                            permanentAddress: e.target.value,
                          })
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                      />
                    </label>
                  </div>
                  <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-3 p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                    <label className="font-semibold text-amber-950">
                      Emergency Contact Name{" "}
                      <input
                        type="text"
                        value={teacher.emergencyContactName || ""}
                        onChange={(e) =>
                          setTeacher({
                            ...teacher,
                            emergencyContactName: e.target.value,
                          })
                        }
                        placeholder="e.g. Shahid Khan"
                        className="mt-1 h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                      />
                    </label>
                    <label className="font-semibold text-amber-950">
                      Relationship{" "}
                      <input
                        type="text"
                        value={teacher.emergencyContactRelation || ""}
                        onChange={(e) =>
                          setTeacher({
                            ...teacher,
                            emergencyContactRelation: e.target.value,
                          })
                        }
                        placeholder="e.g. Brother / Spouse"
                        className="mt-1 h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                      />
                    </label>
                    <label className="font-semibold text-amber-950">
                      Emergency Phone Number{" "}
                      <input
                        type="text"
                        value={teacher.emergencyContactPhone || ""}
                        onChange={(e) =>
                          setTeacher({
                            ...teacher,
                            emergencyContactPhone: e.target.value,
                          })
                        }
                        placeholder="+92 321 XXXXXXX"
                        className="mt-1 h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono focus:border-teal-700 focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                    2
                  </span>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                    Academic &amp; Professional Qualifications
                  </h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <label className="font-semibold text-slate-700">
                    Highest Qualification / Degree{" "}
                    <input
                      type="text"
                      value={teacher.highestQualification}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          highestQualification: e.target.value,
                        })
                      }
                      placeholder="e.g. M.Phil, M.Sc, BS, B.Ed"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-semibold focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Specialization / Major Subject{" "}
                    <input
                      type="text"
                      value={teacher.majorSubject || ""}
                      onChange={(e) =>
                        setTeacher({ ...teacher, majorSubject: e.target.value })
                      }
                      placeholder="e.g. Mathematics, Physics, English"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Graduating University / Institute{" "}
                    <input
                      type="text"
                      value={teacher.instituteGraduated}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          instituteGraduated: e.target.value,
                        })
                      }
                      placeholder="University / Board name"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Total Teaching Tenure (Experience){" "}
                    <input
                      type="text"
                      value={teacher.totalExperience}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          totalExperience: e.target.value,
                        })
                      }
                      placeholder="e.g. 7.5 Years"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Experience Letters &amp; Relieving / NOC
                    <select
                      value={
                        teacher.relievingLetterStatus ||
                        "Verified & Archived (NOC Approved)"
                      }
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          relievingLetterStatus: e.target.value,
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Verified & Archived (NOC Approved)">
                        Verified &amp; Archived (NOC Approved)
                      </option>
                      <option value="Submitted (Under Verification)">
                        Submitted (Under Verification)
                      </option>
                      <option value="Pending Submission">
                        Pending Submission
                      </option>
                      <option value="Not Applicable">Not Applicable</option>
                    </select>
                  </label>
                  <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <label className="font-semibold text-slate-700">
                      Teaching Diplomas / Certifications{" "}
                      <input
                        type="text"
                        value={teacher.certifications || ""}
                        onChange={(e) =>
                          setTeacher({
                            ...teacher,
                            certifications: e.target.value,
                          })
                        }
                        placeholder="e.g. B.Ed, Cambridge Pedagogy Training Course"
                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                      />
                    </label>
                    <label className="font-semibold text-slate-700">
                      Previous Work Experience Record{" "}
                      <input
                        type="text"
                        value={teacher.previousInstitutes || ""}
                        onChange={(e) =>
                          setTeacher({
                            ...teacher,
                            previousInstitutes: e.target.value,
                          })
                        }
                        placeholder="Schools/colleges taught with designations and duration"
                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                    3
                  </span>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                    System &amp; Role Allocation (Classes &amp; Subjects)
                  </h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <label className="font-semibold text-slate-700">
                    Assigned Department
                    <select
                      value={teacher.department}
                      onChange={(e) =>
                        setTeacher({ ...teacher, department: e.target.value })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Pre-Primary Wing">Pre-Primary Wing</option>
                      <option value="Primary Wing">Primary Wing</option>
                      <option value="Middle School">Middle School</option>
                      <option value="Secondary & Matric Wing">
                        Secondary &amp; Matric Wing
                      </option>
                      <option value="O/A Levels Cambridge Section">
                        O/A Levels Cambridge Section
                      </option>
                      <option value="Science & Mathematics">
                        Science &amp; Mathematics
                      </option>
                    </select>
                  </label>
                  <label className="font-semibold text-slate-700">
                    Current Designation{" "}
                    <input
                      type="text"
                      value={teacher.designation}
                      onChange={(e) =>
                        setTeacher({ ...teacher, designation: e.target.value })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-medium focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Class In-Charge (Class Teacher Role){" "}
                    <input
                      type="text"
                      value={teacher.classInCharge}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          classInCharge: e.target.value,
                        })
                      }
                      placeholder="e.g. Class 9 - Section A"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-medium text-teal-800 focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Weekly Target Workload{" "}
                    <input
                      type="text"
                      value={teacher.weeklyWorkload || "23 Periods / Week"}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          weeklyWorkload: e.target.value,
                        })
                      }
                      placeholder="e.g. 23 Periods / Week"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Shift Timings{" "}
                    <input
                      type="text"
                      value={teacher.shiftTiming}
                      onChange={(e) =>
                        setTeacher({ ...teacher, shiftTiming: e.target.value })
                      }
                      placeholder="e.g. 07:30 AM – 02:00 PM"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Faculty Status
                    <select
                      value={teacher.status}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          status: e.target
                            .value as TeacherProfileData["status"],
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Active">Active</option>
                      <option value="On Leave">On Leave</option>
                      <option value="Resigned">Resigned</option>
                      <option value="Suspended">Suspended</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                    4
                  </span>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                    Payroll, HR &amp; Banking Details
                  </h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <label className="font-semibold text-slate-700">
                    Employee ID / Code{" "}
                    <input
                      type="text"
                      value={teacher.employeeCode}
                      onChange={(e) =>
                        setTeacher({ ...teacher, employeeCode: e.target.value })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono font-bold focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Employment Type
                    <select
                      value={teacher.employmentType}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          employmentType: e.target.value,
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Permanent / Full-Time">
                        Permanent / Full-Time
                      </option>
                      <option value="Contractual / Full-Time">
                        Contractual / Full-Time
                      </option>
                      <option value="Part-Time / Visiting">
                        Part-Time / Visiting
                      </option>
                      <option value="Probationary">Probationary</option>
                    </select>
                  </label>
                  <label className="font-semibold text-slate-700">
                    Official Joining Date{" "}
                    <input
                      type="text"
                      value={teacher.joiningDate}
                      onChange={(e) =>
                        setTeacher({ ...teacher, joiningDate: e.target.value })
                      }
                      placeholder="e.g. 10 Aug 2021"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Probation Period{" "}
                    <input
                      type="text"
                      value={
                        teacher.probationDuration || "3 Months (Completed)"
                      }
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          probationDuration: e.target.value,
                        })
                      }
                      placeholder="e.g. 3 Months"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Agreed Monthly Salary (Rs.){" "}
                    <input
                      type="number"
                      value={currentSalary}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCurrentSalary(val);
                        setTeacher({ ...teacher, basicSalary: val });
                      }}
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-bold text-teal-900 focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Designated Bank Name{" "}
                    <input
                      type="text"
                      value={teacher.bankName}
                      onChange={(e) =>
                        setTeacher({ ...teacher, bankName: e.target.value })
                      }
                      placeholder="e.g. Habib Bank Limited"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Bank Account Title{" "}
                    <input
                      type="text"
                      value={teacher.bankAccountTitle}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          bankAccountTitle: e.target.value,
                        })
                      }
                      placeholder="e.g. Muhammad Rizwan Khan"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Bank Account Number{" "}
                    <input
                      type="text"
                      value={teacher.bankAccountNumber || ""}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          bankAccountNumber: e.target.value,
                        })
                      }
                      placeholder="e.g. 00123456789012"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700 md:col-span-2 lg:col-span-4">
                    IBAN Number (1Link Wire Transfer){" "}
                    <input
                      type="text"
                      value={teacher.bankIban}
                      onChange={(e) =>
                        setTeacher({ ...teacher, bankIban: e.target.value })
                      }
                      placeholder="PK36HABB0000123456789012"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono font-medium focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                    5
                  </span>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                    Document Uploads &amp; Verification Checks
                  </h4>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { key: "photograph", label: "Passport Photo" },
                    { key: "cnicFrontBack", label: "CNIC (Front/Back)" },
                    {
                      key: "degreeTranscripts",
                      label: "Degrees & Transcripts",
                    },
                    { key: "resumeCv", label: "Resume / CV" },
                    { key: "policeVerification", label: "Police Clearance" },
                    { key: "relievingLetter", label: "Relieving / NOC" },
                  ].map((doc) => {
                    const isChecked = teacher.docs?.[doc.key] ?? false;
                    return (
                      <label
                        key={doc.key}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${isChecked ? "bg-emerald-50/80 border-emerald-200 text-emerald-950" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"}`}
                      >
                        <span className="font-semibold text-[11px] pr-2">
                          {doc.label}
                        </span>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) =>
                            setTeacher({
                              ...teacher,
                              docs: {
                                ...teacher.docs,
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

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                    6
                  </span>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                    System Access, Login &amp; Role-Based Security
                  </h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <label className="font-semibold text-slate-700">
                    Official Portal Username / Login Identifier{" "}
                    <input
                      type="text"
                      value={teacher.systemUsername || teacher.email}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          systemUsername: e.target.value,
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono font-medium focus:border-teal-700 focus:outline-none"
                      required
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Assigned Access Role
                    <select
                      value={teacher.systemRole || "Academic Faculty (Teacher)"}
                      onChange={(e) =>
                        setTeacher({ ...teacher, systemRole: e.target.value })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Academic Faculty (Teacher)">
                        Academic Faculty (Teacher)
                      </option>
                      <option value="Subject Specialist & Class Incharge">
                        Subject Specialist &amp; Class Incharge
                      </option>
                      <option value="Head of Department (HoD)">
                        Head of Department (HoD)
                      </option>
                      <option value="Academic Coordinator">
                        Academic Coordinator
                      </option>
                    </select>
                  </label>
                  <label className="font-semibold text-slate-700">
                    Active Permissions / Module Scope{" "}
                    <input
                      type="text"
                      value={teacher.permissions || ""}
                      onChange={(e) =>
                        setTeacher({ ...teacher, permissions: e.target.value })
                      }
                      placeholder="e.g. Mark Attendance, Enter Exam Scores, View Timetable"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="font-semibold text-slate-700">
                    Restricted Controls Note{" "}
                    <input
                      type="text"
                      value={teacher.restrictedAccess || ""}
                      onChange={(e) =>
                        setTeacher({
                          ...teacher,
                          restrictedAccess: e.target.value,
                        })
                      }
                      placeholder="Restricted from fee collections & global master controls"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            </div>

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

      {/* TAB 7: DOCUMENT VAULT */}
      {activeTab === "docs" && (
        <Panel>
          <h3 className="font-bold text-slate-800 mb-3 pb-2 border-b border-slate-100 text-sm">
            Faculty Compliance &amp; Verification Vault
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-xs">
            {[
              {
                label: "CNIC Verification",
                submitted: teacher.docs?.cnicFrontBack,
              },
              {
                label: "Degree & Transcripts",
                submitted: teacher.docs?.degreeTranscripts,
              },
              { label: "Resume/CV", submitted: teacher.docs?.resumeCv },
              {
                label: "Police Clearance",
                submitted: teacher.docs?.policeVerification,
              },
              {
                label: "Relieving / NOC",
                submitted: teacher.docs?.relievingLetter,
              },
              { label: "Photograph", submitted: teacher.docs?.photograph },
            ].map((doc, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border flex flex-col justify-between gap-1.5 ${doc.submitted ? "bg-emerald-50/60 border-emerald-200 text-emerald-900" : "bg-slate-50 border-slate-200 text-slate-400"}`}
              >
                <span className="font-semibold">{doc.label}</span>
                <span
                  className={`inline-flex items-center gap-1 font-bold text-[11px] ${doc.submitted ? "text-emerald-700" : "text-slate-400"}`}
                >
                  {doc.submitted ? "✓ Verified" : "✕ Missing"}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* TIMETABLE EDIT / ASSIGN MODAL */}
      {/* TIMETABLE EDIT / ASSIGN MODAL */}
      {editingSlot &&
        (() => {
          const combinedTime =
            editingSlot.startTime === "—"
              ? ""
              : `${editingSlot.startTime} - ${editingSlot.endTime}`;
          const combinedClass = editingSlot.class
            ? `${String(editingSlot.class).replace(/\D/g, "")}-${editingSlot.section}`
            : "";

          // 1. Calculate unique classes from database
          const classMap = new Map();
          dayAllSlots.forEach((d) => {
            if (d.class_grade && d.section && d.class_grade > 0) {
              classMap.set(`${d.class_grade}-${d.section}`, {
                grade: d.class_grade,
                section: d.section,
              });
            }
          });
          const dbClasses = Array.from(classMap.values()).sort(
            (a, b) => a.grade - b.grade || a.section.localeCompare(b.section),
          );

          // 2. Calculate valid timings dynamically based on Class selection (Only limits to working hours!)
          let dbTimings: string[] = [];
          if (editingSlot.isBreak || editingSlot.isFree) {
            dbTimings = Array.from(
              new Set(
                dayAllSlots
                  .map((d) => d.time_range)
                  .filter(
                    (t): t is string =>
                      typeof t === "string" && t.trim() !== "",
                  ),
              ),
            ).sort();
          } else {
            const g =
              parseInt(String(editingSlot.class).replace(/\D/g, "")) || 0;
            const s = editingSlot.section?.trim().toUpperCase() || "";
            if (g && s) {
              dbTimings = Array.from(
                new Set(
                  dayAllSlots
                    .filter(
                      (d) =>
                        d.class_grade === g && d.section?.toUpperCase() === s,
                    )
                    .map((d) => d.time_range)
                    .filter(
                      (t): t is string =>
                        typeof t === "string" && t.trim() !== "",
                    ),
                ),
              ).sort();
            }
          }

          const fallbackTimes = [
            "08:00 AM - 08:45 AM",
            "08:45 AM - 09:30 AM",
            "09:30 AM - 10:15 AM",
            "10:15 AM - 11:00 AM",
          ];

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div
                onClick={() => {
                  setEditingSlot(null);
                  setSlotError("");
                  setLiveConflict({ type: "", msg: "" });
                }}
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity duration-300"
              />
              <div className="relative w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-200 z-10 animate-in fade-in zoom-in-95 duration-200 overflow-hidden flex flex-col">
                {/* Header */}
                <div className="bg-teal-700 px-6 py-5 flex items-center justify-between">
                  <div>
                    <h3 className="font-extrabold text-white text-lg">
                      Assign / Edit Class
                    </h3>
                    <p className="text-teal-100 text-xs font-medium mt-0.5">
                      {editingSlot.day} • Period #{editingSlot.periodNo}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setEditingSlot(null);
                      setSlotError("");
                      setLiveConflict({ type: "", msg: "" });
                    }}
                    className="text-white/70 hover:text-white bg-white/10 hover:bg-white/20 h-8 w-8 rounded-full flex items-center justify-center transition"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-6 overflow-y-auto max-h-[80vh]">
                  {slotError && (
                    <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-rose-700 text-xs font-bold shadow-sm">
                      <span>⚠️</span>
                      <span>{slotError}</span>
                    </div>
                  )}

                  <form onSubmit={handleSaveSlot} className="space-y-5 text-xs">
                    {/* Step 1: Slot Type Toggle */}
                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-2 text-[10px]">
                        What do you want to assign?
                      </label>
                      <div className="grid grid-cols-3 gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-100">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingSlot({
                              ...editingSlot,
                              isBreak: false,
                              isFree: false,
                              subject:
                                editingSlot.subject === "Free" ||
                                editingSlot.subject === "Break"
                                  ? ""
                                  : editingSlot.subject || "",
                            })
                          }
                          className={`py-2 rounded-lg text-xs font-bold transition ${!editingSlot.isBreak && !editingSlot.isFree ? "bg-teal-700 text-white shadow-sm" : "text-slate-500 hover:bg-slate-200/50"}`}
                        >
                          Active Class
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingSlot({
                              ...editingSlot,
                              isBreak: false,
                              isFree: true,
                              subject: "Free",
                            })
                          }
                          className={`py-2 rounded-lg text-xs font-bold transition ${editingSlot.isFree ? "bg-slate-700 text-white shadow-sm" : "text-slate-500 hover:bg-slate-200/50"}`}
                        >
                          Free Period
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingSlot({
                              ...editingSlot,
                              isBreak: true,
                              isFree: false,
                              subject: "Break",
                            })
                          }
                          className={`py-2 rounded-lg text-xs font-bold transition ${editingSlot.isBreak ? "bg-amber-500 text-white shadow-sm" : "text-slate-500 hover:bg-slate-200/50"}`}
                        >
                          Recess / Break
                        </button>
                      </div>
                    </div>

                    {/* Step 2: Class & Section Selection (Only for Active Class) */}
                    {!editingSlot.isBreak && !editingSlot.isFree && (
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-3">
                        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                          <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                            1
                          </span>
                          <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                            Select Class & Section
                          </h4>
                        </div>
                        <select
                          required
                          value={combinedClass}
                          onChange={(e) => {
                            const [gr, sec] = e.target.value.split("-");
                            // Reset time when class changes so they MUST pick a valid time for THIS class
                            setEditingSlot({
                              ...editingSlot,
                              class: `Class ${gr}`,
                              section: sec,
                              startTime: "—",
                              endTime: "—",
                            });
                          }}
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-bold text-slate-800 focus:border-teal-600 focus:outline-none cursor-pointer"
                        >
                          <option value="" disabled>
                            -- Choose Assigned Class from DB --
                          </option>
                          {dbClasses.map((c) => (
                            <option
                              key={`${c.grade}-${c.section}`}
                              value={`${c.grade}-${c.section}`}
                            >
                              Class {c.grade} - Section {c.section}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Step 3: Time Selection (Dropdown strictly filtered by DB) */}
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-3">
                      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                        <span className="flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white text-[11px] font-bold">
                          {!editingSlot.isBreak && !editingSlot.isFree
                            ? "2"
                            : "1"}
                        </span>
                        <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                          Select Valid Time Slot
                        </h4>
                      </div>
                      <select
                        required
                        disabled={
                          !editingSlot.isBreak &&
                          !editingSlot.isFree &&
                          !combinedClass
                        }
                        value={combinedTime}
                        onChange={(e) => {
                          const [st, et] = e.target.value.split(" - ");
                          setEditingSlot({
                            ...editingSlot,
                            startTime: st.trim(),
                            endTime: et.trim(),
                          });
                        }}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-bold text-teal-900 focus:border-teal-600 focus:outline-none disabled:bg-slate-200 disabled:text-slate-400 cursor-pointer"
                      >
                        <option value="" disabled>
                          {!editingSlot.isBreak &&
                          !editingSlot.isFree &&
                          !combinedClass
                            ? "Select Class First"
                            : "-- Choose a Database Time Slot --"}
                        </option>
                        {dbTimings.length > 0
                          ? dbTimings.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))
                          : fallbackTimes.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                        {combinedTime &&
                          !dbTimings.includes(combinedTime) &&
                          !fallbackTimes.includes(combinedTime) && (
                            <option value={combinedTime}>{combinedTime}</option>
                          )}
                      </select>
                      {!editingSlot.isBreak &&
                        !editingSlot.isFree &&
                        combinedClass &&
                        dbTimings.length > 0 && (
                          <p className="text-[10px] text-emerald-600 font-semibold mt-1">
                            ✓ Showing only working hours available for this
                            class.
                          </p>
                        )}
                    </div>

                    {/* Step 4: Subject Details */}
                    {!editingSlot.isBreak && !editingSlot.isFree && (
                      <div className="space-y-4 pt-2 border-t border-slate-100">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block font-bold text-slate-600 mb-1.5 text-[11px]">
                              Subject Name
                            </label>
                            <input
                              type="text"
                              value={editingSlot.subject || ""}
                              onChange={(e) =>
                                setEditingSlot({
                                  ...editingSlot,
                                  subject: e.target.value,
                                })
                              }
                              placeholder="e.g. Physics"
                              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-semibold text-slate-800 focus:border-teal-600 focus:outline-none"
                              required
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1.5 text-[11px]">
                              Room / Venue
                            </label>
                            <input
                              type="text"
                              value={editingSlot.room || ""}
                              onChange={(e) =>
                                setEditingSlot({
                                  ...editingSlot,
                                  room: e.target.value,
                                })
                              }
                              placeholder="e.g. Lab 1"
                              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-semibold text-slate-800 focus:border-teal-600 focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* LIVE AVAILABILITY CHECKER UI */}
                    <div className="pt-2">
                      {isCheckingConflict ? (
                        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-slate-100 text-slate-500 font-semibold animate-pulse border border-slate-200">
                          <div className="w-3.5 h-3.5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />{" "}
                          Checking availability...
                        </div>
                      ) : liveConflict.msg ? (
                        <div
                          className={`p-3.5 rounded-xl border font-semibold flex items-start gap-2.5 shadow-sm ${liveConflict.type === "error" ? "bg-rose-50 border-rose-200 text-rose-800" : liveConflict.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-slate-50 border-slate-200 text-slate-600"}`}
                        >
                          <span className="leading-relaxed">
                            {liveConflict.msg}
                          </span>
                        </div>
                      ) : null}
                    </div>

                    {/* Actions */}
                    <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSlot(null);
                          setSlotError("");
                          setLiveConflict({ type: "", msg: "" });
                        }}
                        className="px-5 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-100 transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={
                          liveConflict.type === "error" ||
                          liveConflict.type === "info" ||
                          isCheckingConflict
                        }
                        className="px-6 py-2.5 rounded-xl bg-teal-700 font-bold text-white hover:bg-teal-800 shadow-md transition disabled:bg-slate-300 disabled:cursor-not-allowed disabled:shadow-none"
                      >
                        Save & Assign
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          );
        })()}

      {/* PROMOTION / REALLOCATION MODAL */}
      {showPromoteModal && (
        <>
          <div
            onClick={() => setShowPromoteModal(false)}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 transition-opacity"
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-5 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-slate-800 text-lg">
                    Promote / Reallocate Faculty
                  </h3>
                  <p className="text-xs text-slate-500">
                    Adjust rank, department, and salary scale
                  </p>
                </div>
                <button
                  onClick={() => setShowPromoteModal(false)}
                  className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                >
                  ✕
                </button>
              </div>
              <div className="rounded-xl bg-teal-50 border border-teal-200 p-3 text-xs text-teal-800 font-medium">
                Current: <b>{teacher.name}</b> • {teacher.designation} (Basic:
                Rs. {teacher.basicSalary.toLocaleString()})
              </div>
              <form
                onSubmit={handlePromotionSubmit}
                className="space-y-3.5 text-xs"
              >
                <label className="block font-semibold text-slate-700">
                  Target Designation{" "}
                  <input
                    type="text"
                    value={promotionForm.nextDesignation}
                    onChange={(e) =>
                      setPromotionForm({
                        ...promotionForm,
                        nextDesignation: e.target.value,
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    required
                  />
                </label>
                <label className="block font-semibold text-slate-700">
                  Department{" "}
                  <input
                    type="text"
                    value={promotionForm.department}
                    onChange={(e) =>
                      setPromotionForm({
                        ...promotionForm,
                        department: e.target.value,
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block font-semibold text-slate-700">
                    Revised Basic Salary{" "}
                    <input
                      type="number"
                      value={promotionForm.newBasicSalary}
                      onChange={(e) =>
                        setPromotionForm({
                          ...promotionForm,
                          newBasicSalary: Number(e.target.value),
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                  <label className="block font-semibold text-slate-700">
                    Revised Allowances{" "}
                    <input
                      type="number"
                      value={promotionForm.newAllowances}
                      onChange={(e) =>
                        setPromotionForm({
                          ...promotionForm,
                          newAllowances: Number(e.target.value),
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 font-normal focus:border-teal-700 focus:outline-none"
                    />
                  </label>
                </div>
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
