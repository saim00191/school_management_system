"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Eye,
  Edit3,
  Download,
  FileText,
  X,
  Plus,
  ShieldCheck,
  Printer,
  Hash,
  Check,
  Layers,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

interface StudentFeeRecord {
  id: string;
  student_name: string;
  roll_no: string;
  guardian_name?: string;
  grade: string;
  section?: string;
  month: string;
  tuition_fee?: number;
  lab_exam_fee?: number;
  fine?: number;
  total_amount: number;
  due_date?: string;
  payment_date?: string;
  status: string;
  payment_method?: string;
  bank_name?: string;
  transaction_id?: string;
  verified_by?: string;
  remarks?: string;
  proof_file_url?: string;
  created_at?: string;
}

interface MappedFeeRecord {
  id: string;
  studentName: string;
  rollNo: string;
  guardianName: string;
  grade: string;
  section: string;
  month: string;
  tuitionFee: number;
  labExamFee: number;
  fine: number;
  totalAmount: number;
  dueDate: string;
  paymentDate: string;
  status: string;
  paymentMethod: string;
  bankName: string;
  transactionId: string;
  verifiedBy: string;
  remarks: string;
  challanUrl: string;
  createdAt: string;
  isLinkedCleared: boolean;
  linkedSettlementNote: string;
  arrearsLabel: string;
}

interface GroupedBatch {
  count: number;
  total: number;
  date: string;
}

interface ArrearItem {
  id: string;
  month: string;
  amount: number;
}

export default function FeesPage() {
const [records, setRecords] = useState<MappedFeeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterGrade, setFilterGrade] = useState("ALL");

  // Modals state
const [selectedRecord, setSelectedRecord] = useState<MappedFeeRecord | null>(null);
  const [editRecordModal, setEditRecordModal] = useState(false);
  const [viewDetailsModal, setViewDetailsModal] = useState(false);
  const [approveModal, setApproveModal] = useState(false);
  const [receiptModal, setReceiptModal] = useState(false);
  const [viewChallanModal, setViewChallanModal] = useState(false);
  const [newPaymentModal, setNewPaymentModal] = useState(false);

  // Arrears Itemized Breakdown State
  const [detailedArrears, setDetailedArrears] = useState<ArrearItem[]>([]);
  const [loadingArrears, setLoadingArrears] = useState(false);

  // Approval Form State
  const [approvalData, setApprovalData] = useState({
    paymentMethod: "Bank Transfer",
    bankName: "Meezan Bank Ltd",
    transactionId: "",
    paidBy: "",
    approvalDate: new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    remarks: "Challan verified and confirmed with bank statement.",
  });

  // Edit Form State
const [editFormData, setEditFormData] = useState<Partial<MappedFeeRecord>>({});
  const [recentlyApprovedId, setRecentlyApprovedId] = useState<string | null>(null);

  // Helper: Month ordering parser
  const getMonthIndex = (monthStr: string) => {
    const monthNames = [
      "january", "february", "march", "april", "may", "june",
      "july", "august", "september", "october", "november", "december"
    ];
    if (!monthStr) return 0;
    const parts = monthStr.toLowerCase().split(" ");
    const mIdx = monthNames.findIndex((m) => m.startsWith(parts[0].slice(0, 3)));
    const yr = parseInt(parts[1] || "2026", 10);
    return yr * 12 + (mIdx !== -1 ? mIdx : 0);
  };

  // Helper: Fallback past months generator
  const getFallbackPastMonths = (currentMonthStr: string, count: number) => {
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const parts = (currentMonthStr || "").split(" ");
    const mName = parts[0];
    const year = parseInt(parts[1] || "2026", 10);
    const mIdx = monthNames.findIndex((m) => m.toLowerCase().startsWith(mName.toLowerCase().slice(0, 3)));

    const result: string[] = [];
    if (mIdx !== -1) {
      for (let i = 1; i <= count; i++) {
        let prevM = mIdx - i;
        let prevY = year;
        while (prevM < 0) {
          prevM += 12;
          prevY -= 1;
        }
        result.push(`${monthNames[prevM]} ${prevY}`);
      }
    }
    return result.reverse();
  };

  // Helper: Next month name calculation
  const getNextMonthName = (currentMonthStr: string) => {
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const parts = (currentMonthStr || "").split(" ");
    const mName = parts[0];
    const year = parseInt(parts[1] || "2026", 10);
    const mIdx = monthNames.findIndex((m) => m.toLowerCase().startsWith(mName.toLowerCase().slice(0, 3)));
    if (mIdx !== -1) {
      const nextM = (mIdx + 1) % 12;
      const nextY = mIdx === 11 ? year + 1 : year;
      return `${monthNames[nextM]} ${nextY}`;
    }
    return "Next Month";
  };

// Fetch from Supabase with Diagnostic Console Logs
  const fetchAllRecords = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("student_fees")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;


      if (data) {
        const typedData = data as StudentFeeRecord[];
        const studentsGroup: Record<string, StudentFeeRecord[]> = {};
        
        typedData.forEach((item) => {
          if (!item.roll_no) return;
          if (!studentsGroup[item.roll_no]) studentsGroup[item.roll_no] = [];
          studentsGroup[item.roll_no].push(item);
        });

        const mapped: MappedFeeRecord[] = typedData.map((item) => {
          const currentMonthIdx = getMonthIndex(item.month || "");
          const studentHistory = studentsGroup[item.roll_no || ""] || [];

          const masterPayingVouchers = studentHistory.filter((v) => {
            const isPaid = v.status?.toUpperCase() === "PAID";
            const baseTuition = Number(8500);
            const totalAmt = Number(v.total_amount || 0);
            const remarks = "";

            return (
              isPaid &&
              (totalAmt > baseTuition || remarks.includes("RECEIPT SNAPSHOT") || remarks.includes("Arrears Cleared"))
            );
          });

          let isLinkedCleared = false;
          let linkedSettlementNote = "";

          if (item.status?.toUpperCase() === "PAID") {
            const candidateMasters = masterPayingVouchers.filter(
              (m) => getMonthIndex(m.month || "") > currentMonthIdx
            );

            if (candidateMasters.length > 0) {
              let matchedMaster: StudentFeeRecord | undefined = candidateMasters.find((m) => {
                const remarks = "";
                return (
                  remarks.includes(m.id.toLowerCase()) ||
                  remarks.includes((m.month || "").toLowerCase())
                );
              });

              if (!matchedMaster) {
                matchedMaster = candidateMasters.find((m) => {
                  const masterRemarks = "";
                  return masterRemarks.includes((item.month || "").toLowerCase());
                });
              }

              if (!matchedMaster && candidateMasters.length > 0) {
                matchedMaster = candidateMasters[0];
              }

              if (matchedMaster) {
                isLinkedCleared = true;
                linkedSettlementNote = `Fees Paid with ${matchedMaster.month} Voucher`;
              }
            }
          }

          let arrearsLabel = "";
          const fineAmount = Number(0);

          if (isLinkedCleared) {
            arrearsLabel = linkedSettlementNote;
          } else if (fineAmount > 0) {
            const studentItems = studentHistory.filter(
              (other) =>
                other.id !== item.id &&
                getMonthIndex(other.month || "") < currentMonthIdx
            );

            const priorUnpaid = studentItems.filter((p) => p.status?.toUpperCase() === "UNPAID");
            if (priorUnpaid.length > 0) {
              arrearsLabel = priorUnpaid
                .map((p) => `${p.month} Arrears - PKR ${Number(8500).toLocaleString()}/=`)
                .join(", ");
            } else {
              const unitFee = Number(8500);
              const monthsCount = Math.max(1, Math.round(fineAmount / unitFee));
              const unpackedMonths = getFallbackPastMonths(item.month || "", monthsCount);
              arrearsLabel = unpackedMonths
                .map((m) => `${m} Arrears - PKR ${unitFee.toLocaleString()}/=`)
                .join(", ");
            }
          }

          const displayTotalAmount = isLinkedCleared ? 0 : Number(item.total_amount || 0);

          return {
            id: item.id,
            studentName: item.student_name,
            rollNo: item.roll_no || "",
            guardianName: item.guardian_name || "",
            grade: item.grade,
            section: item.section || "A",
            month: item.month || "",
            tuitionFee: isLinkedCleared ? 0 : Number(item.tuition_fee || 0),
            labExamFee: isLinkedCleared ? 0 : Number(item.lab_exam_fee || 0),
            fine: isLinkedCleared ? 0 : fineAmount,
            totalAmount: displayTotalAmount,
            dueDate: item.due_date || "",
            paymentDate: item.payment_date || "",
            status: item.status,
            paymentMethod: item.payment_method || "",
            bankName: item.bank_name || "",
            transactionId: item.transaction_id || "",
            verifiedBy: item.verified_by || "",
            remarks: item.remarks || "",
            challanUrl: item.proof_file_url || "",
            createdAt: item.created_at || "",
            isLinkedCleared: isLinkedCleared,
            linkedSettlementNote: linkedSettlementNote,
            arrearsLabel: arrearsLabel,
          };
        });

        setRecords(mapped);
      }
    } catch (err: unknown) {
      const errObj = err as Error;
      console.error("Admin fetch records error:", errObj.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllRecords();

    const channel = supabase
      .channel("admin-fees-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "student_fees" },
        () => {
          fetchAllRecords();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAllRecords]);

  // Fetch fully itemized arrears breakdown
// Fetch fully itemized arrears breakdown
  const fetchArrearsBreakdown = async (record: MappedFeeRecord) => {
    setLoadingArrears(true);
    setDetailedArrears([]);
    try {
      if (record.isLinkedCleared) {
        setDetailedArrears([]);
        setLoadingArrears(false);
        return;
      }

      const { data, error } = await supabase
        .from("student_fees")
        .select("id, month, tuition_fee, total_amount, status, created_at")
        .eq("roll_no", record.rollNo)
        .neq("id", record.id)
        .order("created_at", { ascending: true });

      const targetMonthIdx = getMonthIndex(record.month);
      const fineToResolve = Number(record.fine || 0);
      const unitFee = Number(record.tuitionFee || 8500);

      if (!error && data && data.length > 0) {
        const typedDataRecords = data as StudentFeeRecord[];
        const pastRelevant = typedDataRecords
          .filter((item) => getMonthIndex(item.month || "") < targetMonthIdx)
          .sort((a, b) => getMonthIndex(a.month || "") - getMonthIndex(b.month || ""));

        const pastUnpaid = pastRelevant.filter((item) => item.status?.toUpperCase() === "UNPAID");
        if (pastUnpaid.length > 0) {
          const arrearsList: ArrearItem[] = pastUnpaid.map((item) => ({
            id: item.id,
            month: item.month || "",
            amount: Number(item.tuition_fee || unitFee),
          }));
          setDetailedArrears(arrearsList);
          setLoadingArrears(false);
          return;
        }

        if (fineToResolve > 0) {
          const monthsCount = Math.max(1, Math.round(fineToResolve / unitFee));
          const priorSlice = pastRelevant.slice(-monthsCount);

          if (priorSlice.length === monthsCount) {
            setDetailedArrears(
              priorSlice.map((p) => ({
                id: p.id,
                month: p.month || "",
                amount: Number(p.tuition_fee || unitFee),
              }))
            );
            setLoadingArrears(false);
            return;
          }
        }
      }

      if (fineToResolve > 0) {
        const count = Math.max(1, Math.round(fineToResolve / unitFee));
        const estimatedMonths = getFallbackPastMonths(record.month, count);
        const splitAmount = Math.round(fineToResolve / count);

        const list: ArrearItem[] = estimatedMonths.map((m, i) => ({
          id: `arr-${i}`,
          month: m,
          amount: splitAmount,
        }));
        setDetailedArrears(list);
      }
    } catch (e: unknown) {
      const errObj = e as Error;
      console.error("Error calculating itemized arrears:", errObj.message);
    } finally {
      setLoadingArrears(false);
    }
  };
  // Summary Metrics
  const stats = useMemo(() => {
    const totalAmount = records.reduce((acc, curr) => acc + curr.totalAmount, 0);
    const paidAmount = records
      .filter((r) => r.status?.toUpperCase() === "PAID")
      .reduce((acc, curr) => acc + curr.totalAmount, 0);
    const pendingCount = records.filter((r) => r.status?.toLowerCase() === "pending approval").length;
    const unpaidAmount = records
      .filter((r) => r.status?.toUpperCase() === "UNPAID")
      .reduce((acc, curr) => acc + curr.totalAmount, 0);

    return { totalAmount, paidAmount, pendingCount, unpaidAmount };
  }, [records]);

  // Tab Filtering & Search
  const filteredRecords = useMemo(() => {
    return records.filter((item) => {
      const itemStatus = item.status?.toUpperCase() || "";
      const tabKey = activeTab.toUpperCase();

      const matchTab =
        activeTab === "ALL"
          ? true
          : tabKey === "PAID"
          ? itemStatus === "PAID"
          : tabKey === "PENDING APPROVAL"
          ? itemStatus.includes("PENDING")
          : itemStatus === "UNPAID";

      const matchSearch =
        item.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.rollNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.grade.toLowerCase().includes(searchQuery.toLowerCase());
      const matchGrade = filterGrade === "ALL" ? true : item.grade.includes(filterGrade);
      return matchTab && matchSearch && matchGrade;
    });
  }, [records, activeTab, searchQuery, filterGrade]);

 const handleOpenApproval = (record: MappedFeeRecord) => {
    setSelectedRecord(record);
    fetchArrearsBreakdown(record);
    setApprovalData({
      paymentMethod: record.paymentMethod || "Bank Transfer",
      bankName: record.bankName || "Meezan Bank Ltd",
      transactionId: record.transactionId || `TXN-${Math.floor(100000 + Math.random() * 900000)}`,
      paidBy: record.guardianName || record.studentName,
      approvalDate: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      remarks: "Challan verified against school bank ledger.",
    });
    setApproveModal(true);
  };

  
  const handleConfirmApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;

    try {
      const activePayDate = approvalData.approvalDate;

      const arrMonthsText = detailedArrears.length > 0
        ? detailedArrears.map((a) => `${a.month} (PKR ${a.amount})`).join(", ")
        : (selectedRecord.fine > 0 ? `Past Arrears (PKR ${selectedRecord.fine})` : "None");

      const auditChallanReceiptSnapshot = `[RECEIPT SNAPSHOT - ${selectedRecord.id}] ` +
        `Paid For: ${selectedRecord.month} (Tuition: PKR ${selectedRecord.tuitionFee}) | ` +
        `Arrears Cleared: [${arrMonthsText}] | ` +
        `Total Net Paid: PKR ${selectedRecord.totalAmount} | ` +
        `Depositor / Paid By: ${approvalData.paidBy || selectedRecord.guardianName || selectedRecord.studentName} | ` +
        `Channel: ${approvalData.paymentMethod} (${approvalData.bankName}) | ` +
        `TxnID: ${approvalData.transactionId} | ` +
        `Date: ${activePayDate} | ` +
        `Verified By: Admin (Accounts Officer). Notes: ${approvalData.remarks}`;

      // 1. UPDATE EXISTING RECORD (Ensures no duplicate row is created)
      const { error: currentChallanError } = await supabase
        .from("student_fees")
        .update({
          status: "PAID",
          payment_date: activePayDate,
          payment_method: approvalData.paymentMethod,
          bank_name: approvalData.bankName,
          transaction_id: approvalData.transactionId,
          verified_by: "Admin (Accounts Officer)",
          remarks: auditChallanReceiptSnapshot,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedRecord.id);

      if (currentChallanError) throw currentChallanError;

      // 2. Mark past unpaid arrears as PAID linked with this voucher
      if (selectedRecord.fine > 0) {
        const { data: previousUnpaid } = await supabase
          .from("student_fees")
          .select("*")
          .eq("roll_no", selectedRecord.rollNo)
          .eq("status", "UnPaid")
          .neq("id", selectedRecord.id);

        if (previousUnpaid && previousUnpaid.length > 0) {
          const selectedMonthIdx = getMonthIndex(selectedRecord.month);
          const pastIds = previousUnpaid
            .filter((p) => getMonthIndex(p.month) < selectedMonthIdx)
            .map((p) => p.id);

          if (pastIds.length > 0) {
            await supabase
              .from("student_fees")
              .update({
                status: "PAID",
                payment_date: activePayDate,
                payment_method: approvalData.paymentMethod,
                bank_name: approvalData.bankName,
                transaction_id: approvalData.transactionId,
                verified_by: "Admin (Accounts Officer)",
                remarks: `[AUTO-CLEARED ARREAR] Cleared together with voucher ${selectedRecord.id} on ${activePayDate}. TxnID: ${approvalData.transactionId}. Paid By: ${approvalData.paidBy}`,
                updated_at: new Date().toISOString(),
              })
              .in("id", pastIds);
          }
        }
      }

      setRecentlyApprovedId(selectedRecord.id);
      setApproveModal(false);

      const updated = {
        ...selectedRecord,
        status: "PAID",
        paymentDate: activePayDate,
        paymentMethod: approvalData.paymentMethod,
        bankName: approvalData.bankName,
        transactionId: approvalData.transactionId,
        verifiedBy: "Admin (Accounts Officer)",
        remarks: auditChallanReceiptSnapshot,
        guardianName: approvalData.paidBy || selectedRecord.guardianName,
      };

      setSelectedRecord(updated);
      setReceiptModal(true);

      setTimeout(() => {
        setRecentlyApprovedId(null);
      }, 4000);

      await fetchAllRecords();
    } catch (err: unknown) {
      const errObj = err as Error;
      alert("Error approving payment: " + errObj.message);
    }
  };

  const handleOpenEdit = (record: MappedFeeRecord) => {
    setSelectedRecord(record);
    setEditFormData({ ...record });
    setEditRecordModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase
        .from("student_fees")
        .update({
          student_name: editFormData.studentName,
          roll_no: editFormData.rollNo,
          grade: editFormData.grade,
          tuition_fee: editFormData.tuitionFee,
          fine: editFormData.fine,
          total_amount: editFormData.totalAmount,
          status: editFormData.status,
          payment_date: editFormData.paymentDate,
          bank_name: editFormData.bankName,
          transaction_id: editFormData.transactionId,
          remarks: editFormData.remarks,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editFormData.id);

      if (error) throw error;

      setEditRecordModal(false);
      await fetchAllRecords();
    } catch (err: unknown) {
      const errObj = err as Error;
      alert("Error updating record: " + errObj.message);
    }
  };

  const isLinkedBundleRecord = Boolean(selectedRecord?.isLinkedCleared);
  const unitFee = Number(selectedRecord?.tuitionFee || 8500);
  const totalArrearsAmount = isLinkedBundleRecord ? 0 : Number(selectedRecord?.fine || 0);
  const arrearMonthsCount = isLinkedBundleRecord
    ? 0
    : detailedArrears.length > 0
    ? detailedArrears.length
    : (totalArrearsAmount > 0 ? Math.max(1, Math.round(totalArrearsAmount / unitFee)) : 0);

  const totalLatePenalty = isLinkedBundleRecord ? 0 : arrearMonthsCount * 50;
  const computedGrandTotal = isLinkedBundleRecord
    ? 0
    : (selectedRecord?.tuitionFee || 0) + (selectedRecord?.labExamFee || 0) + totalArrearsAmount + totalLatePenalty;

  return (
    <div
      className="min-h-screen text-[#0f172a] bg-[#f8fafc] selection:bg-[#0f766e]/15 selection:text-[#0f766e]"
      style={{ fontFamily: "'Poppins', sans-serif" }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400&display=swap');

        :root {
          color-scheme: light;
          --background: #f8fafc;
          --foreground: #0f172a;
          --border: #e2e8f0;
          --primary: #0f766e;
        }

        @keyframes stampPop {
          0% {
            opacity: 0;
            transform: scale(3.5) rotate(-35deg);
          }
          70% {
            opacity: 0.95;
            transform: scale(0.92) rotate(-13deg);
          }
          100% {
            opacity: 1;
            transform: scale(1) rotate(-15deg);
          }
        }

        .animate-stamp {
          animation: stampPop 0.42s cubic-bezier(0.25, 1, 0.5, 1) forwards;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .fade-in {
          animation: fadeIn 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
        {/* Top Header Section */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-3 border-b border-[#e2e8f0]">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] uppercase tracking-wider font-semibold px-2.5 py-0.5 bg-[#0f766e]/10 text-[#0f766e] rounded-full border border-[#0f766e]/20">
                Finance & Ledger
              </span>
              <span className="text-xs text-slate-400 font-medium">Academic Session 2026–2027</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0f172a] mt-1 tracking-tight">
              Fee Ledger & Verification
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Track student fee collection, verify bank challans, and maintain audit records.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setNewPaymentModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0f766e] hover:bg-[#115e59] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm shadow-[#0f766e]/25 transition active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Record Payment</span>
            </button>
          </div>
        </div>

        {/* Metric Overview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 bg-white rounded-2xl border border-[#e2e8f0] shadow-xs hover:border-[#0f766e]/30 transition">
            <div className="flex justify-between items-start">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Billed</p>
              <span className="p-2 rounded-xl bg-slate-100 text-slate-600">
                <Hash className="w-4 h-4" />
              </span>
            </div>
            <h3 className="text-2xl font-bold text-[#0f172a] mt-2">
              PKR {stats.totalAmount.toLocaleString()}
            </h3>
            <p className="text-xs text-slate-400 mt-1">{records.length} Total Invoices Issued</p>
          </div>

          <div className="p-5 bg-white rounded-2xl border border-[#e2e8f0] shadow-xs hover:border-[#0f766e]/30 transition">
            <div className="flex justify-between items-start">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0f766e]">Total Collected</p>
              <span className="p-2 rounded-xl bg-[#0f766e]/10 text-[#0f766e]">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <h3 className="text-2xl font-bold text-[#0f766e] mt-2">
              PKR {stats.paidAmount.toLocaleString()}
            </h3>
            <p className="text-xs text-slate-400 mt-1">Verified & Deposited to Bank</p>
          </div>

          <div className="p-5 bg-white rounded-2xl border border-[#e2e8f0] shadow-xs hover:border-amber-300 transition">
            <div className="flex justify-between items-start">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">Pending Approval</p>
              <span className="p-2 rounded-xl bg-amber-50 text-amber-600">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <h3 className="text-2xl font-bold text-amber-600 mt-2">
              {stats.pendingCount} <span className="text-xs font-normal text-slate-500">Challans</span>
            </h3>
            <p className="text-xs text-amber-700/80 mt-1 font-medium">Awaiting Admin Verification</p>
          </div>

          <div className="p-5 bg-white rounded-2xl border border-[#e2e8f0] shadow-xs hover:border-rose-300 transition">
            <div className="flex justify-between items-start">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">Unpaid Arrears</p>
              <span className="p-2 rounded-xl bg-rose-50 text-rose-600">
                <AlertCircle className="w-4 h-4" />
              </span>
            </div>
            <h3 className="text-2xl font-bold text-rose-600 mt-2">
              PKR {stats.unpaidAmount.toLocaleString()}
            </h3>
            <p className="text-xs text-slate-400 mt-1">Due for Recovery</p>
          </div>
        </div>

        {/* Tab Navigation & Search Filters */}
        <div className="bg-white rounded-2xl border border-[#e2e8f0] p-3.5 shadow-xs space-y-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
              {[
                { key: "ALL", label: "ALL", count: records.length },
                {
                  key: "PAID",
                  label: "PAID",
                  count: records.filter((r) => r.status?.toUpperCase() === "PAID").length,
                },
                {
                  key: "Pending Approval",
                  label: "Pending Approval",
                  count: records.filter((r) => r.status?.toLowerCase() === "pending approval").length,
                  highlight: true,
                },
                {
                  key: "UnPaid",
                  label: "UnPaid",
                  count: records.filter((r) => r.status?.toUpperCase() === "UNPAID").length,
                },
              ].map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`relative px-4 py-2 text-xs sm:text-sm rounded-lg transition flex items-center gap-2 cursor-pointer font-medium ${
                      isActive
                        ? "bg-white text-[#0f766e] shadow-xs font-semibold"
                        : "text-slate-600 hover:text-[#0f172a] hover:bg-slate-200/50"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                        isActive
                          ? "bg-[#0f766e]/10 text-[#0f766e]"
                          : tab.highlight && tab.count > 0
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search invoice, student..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e] transition text-[#0f172a]"
                />
              </div>

              <select
                value={filterGrade}
                onChange={(e) => setFilterGrade(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm bg-[#f8fafc] border border-[#e2e8f0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 text-slate-700 font-medium cursor-pointer"
              >
                <option value="ALL">All Classes</option>
                <option value="KG">KG</option>
                <option value="Class 4">Class 4</option>
                <option value="Class 6">Class 6</option>
                <option value="Class 7">Class 7</option>
                <option value="Class 9">Class 9</option>
                <option value="Class 10">Class 10</option>
              </select>
            </div>
          </div>
        </div>

        {/* Fees Records Table */}
        <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-[#e2e8f0] text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Invoice #</th>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Class</th>
                  <th className="py-3.5 px-4">Billing Month & Arrears</th>
                  <th className="py-3.5 px-4">Total Amount</th>
                  <th className="py-3.5 px-4">Payment Date / Due</th>
                  <th className="py-3.5 px-4">Paid Challan Proof</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      Loading fee records from Supabase...
                    </td>
                  </tr>
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      <FileText className="w-10 h-10 mx-auto stroke-[1.2] mb-2 text-slate-300" />
                      <p className="font-medium text-slate-600 text-sm">No fee records found</p>
                      <p className="text-xs text-slate-400 mt-0.5">Try searching with another keyword or change tab.</p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((item) => {
                    const isJustApproved = recentlyApprovedId === item.id;
                    const hasArrears = item.fine > 0;

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-slate-50/70 transition-colors ${
                          isJustApproved ? "bg-[#0f766e]/10" : ""
                        }`}
                      >
                        <td className="py-4 px-4 font-semibold text-[#0f172a] whitespace-nowrap">
                          {item.id}
                          <div className="text-[11px] font-normal text-slate-400">{item.rollNo}</div>
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="font-semibold text-[#0f172a]">{item.studentName}</div>
                          <div className="text-[11px] text-slate-400">
                            Parent: {item.guardianName}
                          </div>
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-xs">
                            {item.grade} ({item.section})
                          </span>
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="font-medium text-slate-800">{item.month}</div>
                          {item.isLinkedCleared ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md mt-0.5 border border-teal-200">
                              <CheckCircle2 size={12} className="text-[#0f766e]" />
                              {item.linkedSettlementNote}
                            </span>
                          ) : hasArrears ? (
                            item.status?.toUpperCase() === "PAID" ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md mt-0.5 border border-emerald-200">
                                <CheckCircle2 size={11} className="text-emerald-600" />
                                {item.arrearsLabel} (Cleared)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md mt-0.5 border border-rose-200">
                                <AlertCircle size={11} /> {item.arrearsLabel || `Overdue Arrears (PKR ${item.fine.toLocaleString()})`}
                              </span>
                            )
                          ) : (
                            <span className="text-[11px] text-emerald-600 font-medium">No Arrears</span>
                          )}
                        </td>

                        <td className="py-4 px-4 font-bold text-[#0f172a] whitespace-nowrap">
                          {item.isLinkedCleared ? (
                            <div>
                              <span className="text-emerald-700 font-black">PKR 0</span>
                              <p className="text-[10px] text-slate-400 font-normal">Paid in Bundle</p>
                            </div>
                          ) : (
                            `PKR ${item.totalAmount.toLocaleString()}`
                          )}
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap text-xs">
                          {item.status?.toUpperCase() === "PAID" ? (
                            <div>
                              <span className="text-[#0f766e] font-semibold">{item.paymentDate}</span>
                              <p className="text-[11px] text-slate-400">Deposited</p>
                            </div>
                          ) : (
                            <div>
                              <span className="text-slate-700 font-medium">{item.dueDate}</span>
                              <p className="text-[11px] text-rose-500 font-medium">Due Date</p>
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          {item.challanUrl ? (
                            <button
                              onClick={() => {
                                setSelectedRecord(item);
                                setViewChallanModal(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#0f766e] bg-[#0f766e]/10 hover:bg-[#0f766e]/15 rounded-lg border border-[#0f766e]/20 transition cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>View Slip</span>
                            </button>
                          ) : item.status?.toUpperCase() === "PAID" ? (
                            <span className="text-xs text-slate-400 italic">E-Receipt Verified</span>
                          ) : (
                            <span className="text-xs text-slate-400">No Slip</span>
                          )}
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          {item.status?.toUpperCase() === "PAID" && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#0f766e]/10 text-[#0f766e] border border-[#0f766e]/25">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              PAID
                            </span>
                          )}
                          {item.status?.toLowerCase() === "pending approval" && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300">
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              Pending Approval
                            </span>
                          )}
                          {item.status?.toUpperCase() === "UNPAID" && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                              <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                              UnPaid
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {item.status?.toLowerCase() === "pending approval" && (
                              <button
                                onClick={() => handleOpenApproval(item)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold rounded-lg shadow-xs transition active:scale-95 cursor-pointer"
                                title="Approve & Stamp Fee as Paid"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve Fee</span>
                              </button>
                            )}

                            {item.status?.toUpperCase() === "PAID" && (
                              <button
                                onClick={() => {
                                  setSelectedRecord(item);
                                  fetchArrearsBreakdown(item);
                                  setReceiptModal(true);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#f8fafc] hover:bg-[#0f766e]/10 hover:text-[#0f766e] text-slate-700 text-xs font-medium rounded-lg border border-[#e2e8f0] transition cursor-pointer"
                                title="Download Official Receipt"
                              >
                                <Download className="w-3.5 h-3.5 text-[#0f766e]" />
                                <span>Receipt</span>
                              </button>
                            )}

                            <button
                              onClick={() => {
                                setSelectedRecord(item);
                                fetchArrearsBreakdown(item);
                                setViewDetailsModal(true);
                              }}
                              className="p-1.5 text-slate-500 hover:text-[#0f766e] hover:bg-[#0f766e]/10 rounded-lg border border-transparent hover:border-[#0f766e]/20 transition cursor-pointer"
                              title="View Full Ledger Breakdown & Arrears"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => handleOpenEdit(item)}
                              className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg border border-transparent hover:border-amber-200 transition cursor-pointer"
                              title="Edit Record"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-[#e2e8f0] bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
            <div>
              Showing <span className="font-bold text-[#0f172a]">{filteredRecords.length}</span> of{" "}
              <span className="font-bold text-[#0f172a]">{records.length}</span> invoices
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-[#0f766e]"></span> Verified against School Accounts Ledger
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: APPROVE PENDING FEE */}
      {approveModal && selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f172a]/60 backdrop-blur-xs fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-[#e2e8f0] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#0f766e] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Approve & Stamp Fee Payment</h3>
                <p className="text-xs text-teal-100 mt-0.5">
                  Confirm transaction details before applying official PAID stamp
                </p>
              </div>
              <button
                onClick={() => setApproveModal(false)}
                className="text-teal-100 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmApproval} className="p-6 space-y-4">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-[#e2e8f0] flex justify-between items-center text-xs sm:text-sm">
                <div>
                  <div className="font-bold text-[#0f172a]">{selectedRecord.studentName}</div>
                  <div className="text-xs text-slate-500">
                    {selectedRecord.id} • {selectedRecord.grade}
                  </div>
                  <div className="text-[11px] text-teal-700 font-semibold mt-0.5">
                    Month: {selectedRecord.month}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400 uppercase font-medium">Payable Amount</div>
                  <div className="text-base font-extrabold text-[#0f766e]">
                    PKR {selectedRecord.totalAmount.toLocaleString()}
                  </div>
                </div>
              </div>

              {selectedRecord.challanUrl && (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex items-center justify-between text-xs text-amber-800">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-amber-600" />
                    <span>Parent uploaded deposit slip / challan</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewChallanModal(true)}
                    className="font-bold underline hover:text-amber-950 cursor-pointer"
                  >
                    View Challan
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method *
                  </label>
                  <select
                    value={approvalData.paymentMethod}
                    onChange={(e) =>
                      setApprovalData({ ...approvalData, paymentMethod: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#f8fafc] border border-[#e2e8f0] rounded-lg focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
                    required
                  >
                    <option value="Bank Transfer">Bank Transfer (IBFT)</option>
                    <option value="Bank Challan (Counter)">Bank Challan (Branch Counter)</option>
                    <option value="Cash at Counter">Direct Cash to Accounts</option>
                    <option value="Easypaisa / JazzCash">Easypaisa / JazzCash</option>
                    <option value="Debit/Credit Card">POS / Credit Card</option>
                    <option value="Cheque / Pay Order">Bank Cheque / Pay Order</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bank / Channel Name *
                  </label>
                  <input
                    type="text"
                    value={approvalData.bankName}
                    onChange={(e) =>
                      setApprovalData({ ...approvalData, bankName: e.target.value })
                    }
                    placeholder="e.g. Meezan Bank, HBL, Allied Bank"
                    className="w-full px-3 py-2 text-xs bg-[#f8fafc] border border-[#e2e8f0] rounded-lg focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Transaction ID / Reference # *
                  </label>
                  <input
                    type="text"
                    value={approvalData.transactionId}
                    onChange={(e) =>
                      setApprovalData({ ...approvalData, transactionId: e.target.value })
                    }
                    placeholder="e.g. TXN-8812903"
                    className="w-full px-3 py-2 text-xs bg-[#f8fafc] border border-[#e2e8f0] rounded-lg focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e] font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Depositor / Paid By
                  </label>
                  <input
                    type="text"
                    value={approvalData.paidBy}
                    onChange={(e) => setApprovalData({ ...approvalData, paidBy: e.target.value })}
                    placeholder="Father / Guardian Name"
                    className="w-full px-3 py-2 text-xs bg-[#f8fafc] border border-[#e2e8f0] rounded-lg focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Approval Stamp Date
                </label>
                <input
                  type="text"
                  value={approvalData.approvalDate}
                  onChange={(e) =>
                    setApprovalData({ ...approvalData, approvalDate: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-100 border border-[#e2e8f0] rounded-lg text-slate-600 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Verification Notes / Remarks
                </label>
                <textarea
                  rows={2}
                  value={approvalData.remarks}
                  onChange={(e) =>
                    setApprovalData({ ...approvalData, remarks: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#f8fafc] border border-[#e2e8f0] rounded-lg focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
                ></textarea>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#e2e8f0]">
                <button
                  type="button"
                  onClick={() => setApproveModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Confirm Approval & Apply PAID Stamp</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EYE DETAIL VIEW */}
      {viewDetailsModal && selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f172a]/60 backdrop-blur-xs fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-[#e2e8f0] shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-[#e2e8f0] flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#0f766e]/10 text-[#0f766e] rounded-xl">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-[#0f172a] text-base">
                    Fee Voucher Breakdown: {selectedRecord.id}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Monthly billing particulars, overdue arrears, late penalties, and grand total
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewDetailsModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm max-h-[78vh] overflow-y-auto">
              {/* Summary Pill Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
                <div>
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">Student</div>
                  <div className="font-bold text-[#0f172a]">{selectedRecord.studentName}</div>
                  <div className="text-xs text-slate-500">Roll: {selectedRecord.rollNo}</div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">Class/Section</div>
                  <div className="font-bold text-[#0f172a]">{selectedRecord.grade}</div>
                  <div className="text-xs text-slate-500">Sec {selectedRecord.section}</div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">Active Billing Month</div>
                  <div className="font-bold text-teal-800">{selectedRecord.month}</div>
                  <div className="text-xs text-slate-500">Current Period</div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">Status</div>
                  <div className="mt-0.5">
                    {selectedRecord.status?.toUpperCase() === "PAID" ? (
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#0f766e]/10 text-[#0f766e] font-bold">
                        PAID
                      </span>
                    ) : selectedRecord.status?.toLowerCase() === "pending approval" ? (
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                        Pending Approval
                      </span>
                    ) : (
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                        UnPaid
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Itemized Fee Breakdown Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Layers size={14} className="text-[#0f766e]" />
                    Challan Month & Past Arrears Breakdown
                  </h4>
                  <span className="text-[11px] text-slate-400 font-medium">All figures in PKR</span>
                </div>

                <div className="border border-[#e2e8f0] rounded-xl overflow-hidden shadow-2xs">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-100/80 border-b border-[#e2e8f0] text-slate-600 font-semibold">
                      <tr>
                        <th className="py-2.5 px-4 text-left">Fee Head / Description</th>
                        <th className="py-2.5 px-4 text-center">Month Applicable</th>
                        <th className="py-2.5 px-4 text-right">Amount (PKR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2e8f0]">
                      {isLinkedBundleRecord ? (
                        <tr className="bg-teal-50/40 text-teal-900">
                          <td className="py-2.5 px-4 font-semibold flex items-center gap-1.5">
                            <CheckCircle2 size={13} className="text-[#0f766e]" />
                            Tuition Fee Settled in Later Consolidated Voucher
                          </td>
                          <td className="py-2.5 px-4 text-center font-bold text-teal-800">
                            {selectedRecord.month}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-teal-800">
                            PKR 0 ({selectedRecord.linkedSettlementNote})
                          </td>
                        </tr>
                      ) : (
                        <>
                          <tr className="bg-white">
                            <td className="py-2.5 px-4 font-semibold text-[#0f172a]">
                              Current Monthly Tuition Fee
                            </td>
                            <td className="py-2.5 px-4 text-center font-bold text-teal-800">
                              {selectedRecord.month}
                            </td>
                            <td className="py-2.5 px-4 text-right font-medium text-[#0f172a]">
                              {selectedRecord.tuitionFee?.toLocaleString()}
                            </td>
                          </tr>

                          {loadingArrears ? (
                            <tr>
                              <td colSpan={3} className="py-3 px-4 text-center text-slate-400">
                                Calculating previous months unpaid records...
                              </td>
                            </tr>
                          ) : detailedArrears.length > 0 ? (
                            detailedArrears.map((arr, idx) => (
                              <tr key={idx} className="bg-rose-50/40 text-rose-900">
                                <td className="py-2.5 px-4 font-semibold flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                  Tuition Fee Cleared Together ({arr.month})
                                </td>
                                <td className="py-2.5 px-4 text-center font-bold font-mono text-rose-700">
                                  {arr.month}
                                </td>
                                <td className="py-2.5 px-4 text-right font-bold text-rose-700">
                                  {arr.amount.toLocaleString()}
                                </td>
                              </tr>
                            ))
                          ) : selectedRecord.fine > 0 ? (
                            <tr className="bg-rose-50/40 text-rose-900">
                              <td className="py-2.5 px-4 font-semibold flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                Overdue Arrears
                              </td>
                              <td className="py-2.5 px-4 text-center font-bold font-mono text-rose-700">
                                {selectedRecord.month}
                              </td>
                              <td className="py-2.5 px-4 text-right font-bold text-rose-700">
                                {selectedRecord.fine.toLocaleString()}
                              </td>
                            </tr>
                          ) : null}

                          {arrearMonthsCount > 0 && (
                            <tr className="bg-amber-50/50 text-amber-900">
                              <td className="py-2.5 px-4 font-semibold">
                                Arrears Late Payment Fine / Penalty (Rs. 50 × {arrearMonthsCount} {arrearMonthsCount === 1 ? "Month" : "Months"})
                              </td>
                              <td className="py-2.5 px-4 text-center font-bold text-amber-700">
                                Rs. 50/= Per Month
                              </td>
                              <td className="py-2.5 px-4 text-right font-bold text-amber-800">
                                {totalLatePenalty.toLocaleString()}
                              </td>
                            </tr>
                          )}

                          {selectedRecord.labExamFee > 0 && (
                            <tr>
                              <td className="py-2.5 px-4 text-slate-600">Lab, Library & Exam Utility Charges</td>
                              <td className="py-2.5 px-4 text-center text-slate-500">{selectedRecord.month}</td>
                              <td className="py-2.5 px-4 text-right font-medium text-[#0f172a]">
                                {selectedRecord.labExamFee?.toLocaleString()}
                              </td>
                            </tr>
                          )}
                        </>
                      )}

                      <tr className="bg-slate-100/90 font-bold text-sm border-t-2 border-slate-300">
                        <td className="py-3.5 px-4 text-[#0f172a] uppercase tracking-wide">
                          Final Grand Total (Tuition + Arrears + Penalties)
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs text-slate-500">
                          Grand Total
                        </td>
                        <td className="py-3.5 px-4 text-right text-[#0f766e] font-black text-base">
                          {isLinkedBundleRecord
                            ? `PKR 0 (${selectedRecord.linkedSettlementNote})`
                            : `PKR ${computedGrandTotal.toLocaleString()}`}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Payment Verification & Transaction Trail */}
              {selectedRecord.status?.toUpperCase() !== "UNPAID" && (
                <div className="p-4 rounded-xl border border-[#0f766e]/20 bg-[#0f766e]/5 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0f766e]">
                    Payment Verification & Transaction Trail
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-400">Payer / Paid By:</span>{" "}
                      <span className="font-semibold text-[#0f172a]">
                        {selectedRecord.guardianName || selectedRecord.studentName}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Payment Channel:</span>{" "}
                      <span className="font-semibold text-[#0f172a]">
                        {selectedRecord.paymentMethod || "Bank"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Bank / Gateway:</span>{" "}
                      <span className="font-semibold text-[#0f172a]">
                        {selectedRecord.bankName || "Authorized Bank"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Transaction Ref / Slip #:</span>{" "}
                      <span className="font-mono font-semibold text-[#0f172a]">
                        {selectedRecord.transactionId || "N/A"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Payment Date:</span>{" "}
                      <span className="font-semibold text-[#0f172a]">
                        {selectedRecord.paymentDate || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Verified By Officer:</span>{" "}
                      <span className="font-semibold text-[#0f172a]">
                        {selectedRecord.verifiedBy || "Pending Verification"}
                      </span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-400">Remarks & Audit Snapshot:</span>{" "}
                      <span className="text-slate-700 italic break-words block mt-0.5">
                        {selectedRecord.remarks || "No remarks noted"}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Attached Challan preview */}
              {selectedRecord.challanUrl && (
                <div className="flex items-center justify-between p-3 bg-slate-100 rounded-xl text-xs">
                  <span className="font-medium text-slate-700">Student Proof of Payment Attached</span>
                  <button
                    onClick={() => setViewChallanModal(true)}
                    className="font-bold text-[#0f766e] hover:underline cursor-pointer"
                  >
                    Open Uploaded Challan Photo
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[#e2e8f0] bg-slate-50 flex items-center justify-between">
              <div>
                {selectedRecord.status?.toLowerCase() === "pending approval" && (
                  <button
                    onClick={() => {
                      setViewDetailsModal(false);
                      handleOpenApproval(selectedRecord);
                    }}
                    className="px-4 py-2 bg-[#0f766e] text-white rounded-xl text-xs font-bold hover:bg-[#115e59] cursor-pointer"
                  >
                    Approve Payment Now
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setViewDetailsModal(false)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Close
                </button>
                {selectedRecord.status?.toUpperCase() === "PAID" && (
                  <button
                    onClick={() => {
                      setViewDetailsModal(false);
                      setReceiptModal(true);
                    }}
                    className="px-4 py-2 bg-[#0f766e] hover:bg-[#115e59] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Print Receipt
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT RECORD */}
      {editRecordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f172a]/60 backdrop-blur-xs fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-[#e2e8f0] shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-[#e2e8f0] flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-[#0f172a] text-base">Edit Fee Record ({editFormData.id})</h3>
              <button
                onClick={() => setEditRecordModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Student Name</label>
                  <input
                    type="text"
                    value={editFormData.studentName || ""}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, studentName: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Roll Number</label>
                  <input
                    type="text"
                    value={editFormData.rollNo || ""}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, rollNo: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Billing Month</label>
                  <input
                    type="text"
                    value={editFormData.month || ""}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, month: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Past Arrears (PKR)</label>
                  <input
                    type="number"
                    value={editFormData.fine || 0}
                    onChange={(e) => {
                      const newFine = Number(e.target.value);
                      const tuition = Number(editFormData.tuitionFee || 0);
                      setEditFormData({
                        ...editFormData,
                        fine: newFine,
                        totalAmount: tuition + newFine,
                      });
                    }}
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs font-semibold text-rose-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Current Tuition Fee</label>
                  <input
                    type="number"
                    value={editFormData.tuitionFee || 0}
                    onChange={(e) => {
                      const newTuition = Number(e.target.value);
                      const arrears = Number(editFormData.fine || 0);
                      setEditFormData({
                        ...editFormData,
                        tuitionFee: newTuition,
                        totalAmount: newTuition + arrears,
                      });
                    }}
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Final Total (Tuition + Arrears)</label>
                  <input
                    type="number"
                    readOnly
                    value={editFormData.totalAmount || 0}
                    className="w-full px-3 py-2 bg-slate-100 border border-[#e2e8f0] rounded-lg text-xs font-bold text-[#0f766e]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Payment Status</label>
                  <select
                    value={editFormData.status || "UnPaid"}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, status: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs font-semibold"
                  >
                    <option value="PAID">PAID</option>
                    <option value="Pending Approval">Pending Approval</option>
                    <option value="UnPaid">UnPaid</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Payment Date</label>
                  <input
                    type="text"
                    value={editFormData.paymentDate || ""}
                    placeholder="e.g. 06 Oct 2026"
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, paymentDate: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Payment Channel / Bank</label>
                  <input
                    type="text"
                    value={editFormData.bankName || ""}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, bankName: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Transaction Ref ID</label>
                  <input
                    type="text"
                    value={editFormData.transactionId || ""}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, transactionId: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Remarks</label>
                <input
                  type="text"
                  value={editFormData.remarks || ""}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, remarks: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs"
                />
              </div>

              <div className="pt-3 border-t border-[#e2e8f0] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditRecordModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0f766e] hover:bg-[#115e59] text-white rounded-xl font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VIEW STUDENT UPLOADED CHALLAN */}
      {viewChallanModal && selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f172a]/70 backdrop-blur-xs fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-[#e2e8f0] shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-[#e2e8f0] flex items-center justify-between bg-slate-50">
              <div>
                <h4 className="font-bold text-[#0f172a] text-sm">
                  Student Paid Challan Proof ({selectedRecord.id})
                </h4>
                <p className="text-xs text-slate-500">
                  Uploaded by: {selectedRecord.studentName} ({selectedRecord.rollNo})
                </p>
              </div>
              <button
                onClick={() => setViewChallanModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-900 flex flex-col items-center justify-center">
              {selectedRecord.challanUrl ? (
                <img
                  src={selectedRecord.challanUrl}
                  alt="Student Paid Challan Proof"
                  className="max-h-[380px] w-auto rounded-lg object-contain shadow-md"
                />
              ) : (
                <div className="py-16 text-slate-400 text-xs">No image attached.</div>
              )}
            </div>
            <div className="p-4 bg-white border-t border-[#e2e8f0] flex justify-between items-center text-xs">
              <span className="text-slate-500">
                Amount: <strong className="text-[#0f172a]">PKR {selectedRecord.totalAmount.toLocaleString()}</strong>
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setViewChallanModal(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg cursor-pointer"
                >
                  Close
                </button>
                {selectedRecord.status?.toLowerCase() === "pending approval" && (
                  <button
                    onClick={() => {
                      setViewChallanModal(false);
                      handleOpenApproval(selectedRecord);
                    }}
                    className="px-3 py-1.5 bg-[#0f766e] hover:bg-[#115e59] text-white rounded-lg font-bold cursor-pointer"
                  >
                    Proceed to Approve
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: OFFICIAL RECEIPT */}
      {receiptModal && selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f172a]/70 backdrop-blur-xs fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-[#e2e8f0] shadow-2xl overflow-hidden relative">
            <div className="px-6 py-3.5 bg-[#0f766e] text-white flex items-center justify-between text-xs font-medium">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-teal-200" />
                <span>Official Fee Receipt Voucher</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-2.5 py-1 bg-white/15 hover:bg-white/25 rounded-lg text-white font-semibold transition cursor-pointer"
                >
                  Print / Save PDF
                </button>
                <button
                  onClick={() => setReceiptModal(false)}
                  className="text-teal-100 hover:text-white p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 bg-[#f8fafc] relative overflow-hidden text-[#0f172a] max-h-[82vh] overflow-y-auto">
              {/* ANIMATED RUBBER STAMP */}
              <div className="absolute right-6 top-32 z-20 pointer-events-none select-none">
                <div className="animate-stamp border-4 border-[#0f766e] rounded-2xl px-5 py-2 text-center transform -rotate-14 bg-white/90 shadow-lg">
                  <div className="text-xl sm:text-2xl font-black tracking-widest text-[#0f766e] uppercase leading-none font-mono">
                    FEES PAID
                  </div>
                  <div className="text-[10px] font-bold tracking-wider text-[#115e59] mt-1 uppercase">
                    DATE: {selectedRecord.paymentDate || new Date().toLocaleDateString("en-GB")}
                  </div>
                  <div className="text-[8px] font-semibold text-[#0f766e] uppercase tracking-widest">
                    AL-QALAM PUBLIC SCHOOL
                  </div>
                </div>
              </div>

              {/* School Header */}
              <div className="text-center pb-4 border-b-2 border-dashed border-[#e2e8f0]">
                <div className="w-10 h-10 mx-auto rounded-full bg-[#0f766e] text-white flex items-center justify-center font-black text-lg mb-1 shadow-sm">
                  S
                </div>
                <h2 className="text-lg font-bold tracking-tight text-[#0f172a]">
                  AL-QALAM ACADEMY & SCHOOL SYSTEM
                </h2>
                <p className="text-[11px] text-slate-500">
                  Campus Main Boulevard • Ph: +92 (21) 3456-7890 • accounts@alqalam.edu.pk
                </p>
                <div className="inline-block mt-2 px-3 py-0.5 bg-white border border-[#e2e8f0] rounded-full text-[10px] font-bold text-[#0f766e] uppercase tracking-wider">
                  Official Student Fee Receipt
                </div>
              </div>

              {/* Comprehensive Metadata Section */}
              <div className="grid grid-cols-2 gap-4 py-4 text-xs border-b border-[#e2e8f0]">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase">Receipt No:</span>
                  <span className="font-bold text-[#0f172a]">{selectedRecord.id}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-[10px] uppercase">Payment Date:</span>
                  <span className="font-bold text-[#0f172a]">{selectedRecord.paymentDate}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase">Student Name:</span>
                  <span className="font-bold text-[#0f172a] text-sm">{selectedRecord.studentName}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-[10px] uppercase">Class & Roll:</span>
                  <span className="font-bold text-[#0f172a]">
                    {selectedRecord.grade} ({selectedRecord.rollNo})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase">Depositor / Paid By:</span>
                  <span className="font-bold text-[#0f172a]">{selectedRecord.guardianName || selectedRecord.studentName}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-[10px] uppercase">Transaction Ref (TID):</span>
                  <span className="font-mono font-bold text-teal-800">{selectedRecord.transactionId || "N/A"}</span>
                </div>
              </div>

              {/* Cleared Months Breakdown Table */}
              <div className="py-4">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] text-slate-400 uppercase text-[10px]">
                      <th className="text-left py-1.5 font-bold">Billing Particulars & Cleared Months</th>
                      <th className="text-right py-1.5 font-bold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {isLinkedBundleRecord ? (
                      <tr className="text-teal-900">
                        <td className="py-2 font-semibold">
                          Tuition Fee ({selectedRecord.month}) - {selectedRecord.linkedSettlementNote}
                        </td>
                        <td className="py-2 text-right font-bold text-teal-800">
                          PKR 0 ({selectedRecord.linkedSettlementNote})
                        </td>
                      </tr>
                    ) : (
                      <>
                        <tr>
                          <td className="py-2 text-slate-700 font-medium">
                            Monthly Tuition Fee (<b>{selectedRecord.month}</b>)
                          </td>
                          <td className="py-2 text-right font-medium text-[#0f172a]">
                            PKR {selectedRecord.tuitionFee?.toLocaleString()}
                          </td>
                        </tr>

                        {detailedArrears.length > 0 ? (
                          detailedArrears.map((arr, idx) => (
                            <tr key={idx} className="text-emerald-800">
                              <td className="py-1.5 font-semibold">
                                Tuition Fee Cleared Together (<b>{arr.month}</b>)
                              </td>
                              <td className="py-1.5 text-right font-semibold">
                                PKR {arr.amount.toLocaleString()}
                              </td>
                            </tr>
                          ))
                        ) : selectedRecord.fine > 0 ? (
                          <tr className="text-emerald-800">
                            <td className="py-1.5 font-semibold">
                              Overdue Arrears Cleared ({selectedRecord.month})
                            </td>
                            <td className="py-1.5 text-right font-semibold">
                              PKR {selectedRecord.fine.toLocaleString()}
                            </td>
                          </tr>
                        ) : null}

                        {arrearMonthsCount > 0 && (
                          <tr className="text-amber-800">
                            <td className="py-1.5 font-semibold">
                              Arrears Late Penalty (Rs. 50 × {arrearMonthsCount} {arrearMonthsCount === 1 ? "Month" : "Months"})
                            </td>
                            <td className="py-1.5 text-right font-bold">
                              PKR {totalLatePenalty.toLocaleString()}
                            </td>
                          </tr>
                        )}

                        {selectedRecord.labExamFee > 0 && (
                          <tr>
                            <td className="py-2 text-slate-700">Lab, Library & Exam Utility</td>
                            <td className="py-2 text-right font-medium text-[#0f172a]">
                              PKR {selectedRecord.labExamFee?.toLocaleString()}
                            </td>
                          </tr>
                        )}
                      </>
                    )}

                    <tr className="border-t-2 border-[#0f172a] font-bold text-sm">
                      <td className="py-2.5 text-[#0f172a] uppercase">Total Net Amount Cleared</td>
                      <td className="py-2.5 text-right text-[#0f766e] font-black">
                        {isLinkedBundleRecord
                          ? `PKR 0 (${selectedRecord.linkedSettlementNote})`
                          : `PKR ${computedGrandTotal.toLocaleString()}`}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Paid via Details */}
              <div className="p-3 bg-white rounded-xl border border-[#e2e8f0] text-[11px] space-y-1 mb-6">
                <div>
                  <span className="text-slate-400">Payment Channel:</span>{" "}
                  <strong className="text-[#0f172a]">{selectedRecord.paymentMethod || "Bank Transfer"}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Bank / Channel Name:</span>{" "}
                  <strong className="text-[#0f172a]">{selectedRecord.bankName || "Authorized Bank"}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Transaction Ref (TID):</span>{" "}
                  <strong className="text-[#0f172a] font-mono">
                    {selectedRecord.transactionId || "SYS-2026-AUTO"}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Payer Name:</span>{" "}
                  <strong className="text-[#0f172a]">{selectedRecord.guardianName || selectedRecord.studentName}</strong>
                </div>
              </div>

              {/* Signature footer */}
              <div className="pt-4 border-t border-dashed border-[#e2e8f0] flex justify-between items-end text-[10px] text-slate-500">
                <div>
                  <p>Computer generated payment slip.</p>
                  <p>System verified by Finance Dept.</p>
                </div>
                <div className="text-center">
                  <div className="w-28 border-b border-slate-400 mb-1"></div>
                  <span className="font-semibold text-slate-700">Accounts Officer</span>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-slate-50 border-t border-[#e2e8f0] flex justify-end gap-2">
              <button
                onClick={() => setReceiptModal(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => {
                  alert("Receipt PDF download started for " + selectedRecord.studentName);
                }}
                className="px-5 py-2 bg-[#0f766e] hover:bg-[#115e59] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-[#0f766e]/30 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF Slip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RECORD NEW MANUAL PAYMENT */}
      {newPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f172a]/60 backdrop-blur-xs fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-[#e2e8f0] shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-[#e2e8f0] flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-[#0f172a] text-base">Record Direct Fee Collection</h3>
              <button
                onClick={() => setNewPaymentModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const invId = `INV-2026-${Math.floor(1050 + Math.random() * 900)}`;
                const amount = Number(formData.get("amount"));

                const newRec = {
                  id: invId,
                  challan_no: `CH-${Math.floor(80000 + Math.random() * 19000)}`,
                  student_name: formData.get("studentName"),
                  roll_no: formData.get("rollNo") || "R-NEW",
                  guardian_name: formData.get("guardianName") || "Guardian",
                  grade: formData.get("grade"),
                  section: "A",
                  month: formData.get("month") || "November 2026",
                  tuition_fee: amount,
                  lab_exam_fee: 0,
                  fine: 0,
                  total_amount: amount,
                  due_date: new Date().toISOString().split("T")[0],
                  payment_date: new Date().toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  }),
                  status: "PAID",
                  payment_method: formData.get("paymentMethod"),
                  bank_name: formData.get("bankName"),
                  transaction_id: `TXN-${Math.floor(100000 + Math.random() * 900000)}`,
                  verified_by: "Accounts Officer",
                  remarks: "Direct on-counter payment entered.",
                  proof_file_url: null,
                };

                const { error } = await supabase.from("student_fees").insert([newRec]);
                if (error) {
                  alert("Insert error: " + error.message);
                  return;
                }

                setNewPaymentModal(false);
                await fetchAllRecords();
              }}
              className="p-6 space-y-4 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Student Name *</label>
                  <input
                    name="studentName"
                    required
                    placeholder="e.g. Daniyal Raza"
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Roll Number</label>
                  <input
                    name="rollNo"
                    placeholder="e.g. R-5011"
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Class / Grade *</label>
                  <select
                    name="grade"
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs"
                  >
                    <option value="KG">KG</option>
                    <option value="Class 4">Class 4</option>
                    <option value="Class 6">Class 6</option>
                    <option value="Class 7">Class 7</option>
                    <option value="Class 9">Class 9</option>
                    <option value="Class 10">Class 10</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Paid Amount (PKR) *</label>
                  <input
                    name="amount"
                    type="number"
                    required
                    placeholder="25000"
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Billing Month</label>
                  <input
                    name="month"
                    defaultValue="November 2026"
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Payment Method</label>
                  <select
                    name="paymentMethod"
                    className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-xs"
                  >
                    <option value="Cash at Counter">Cash at Counter</option>
                    <option value="Bank Transfer">Bank Transfer (IBFT)</option>
                    <option value="Bank Challan">Bank Challan</option>
                    <option value="Easypaisa / JazzCash">Easypaisa / JazzCash</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-[#e2e8f0] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewPaymentModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0f766e] hover:bg-[#115e59] text-white rounded-xl font-bold cursor-pointer"
                >
                  Save & Issue Stamped Slip
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}