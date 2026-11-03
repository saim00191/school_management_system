"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Info,
  Receipt,
  ShieldAlert,
  Upload,
  X,
  Layers,
  Image as ImageIcon,
  Printer,
  Download,
} from "lucide-react";
import { Card, PageHeader, Pill } from "@/components/student-portal/shell";
import { supabase } from "@/lib/supabase";


interface ArrearMonthDetail {
  month: string;
  amount: number;
}

interface Invoice {
  id: string;
  challanNo: string;
  title: string;
  month: string;
  tuitionFee: number;
  fine: number;
  amount: number;
  dueDate: string;
  status: "Paid" | "Pending" | "Unpaid";
  paidDate?: string;
  verifiedBy?: string;
  remarks?: string;
  proofFileUrl?: string;
  studentName?: string;
  rollNo?: string;
  grade?: string;
  section?: string;
  isLinkedCleared?: boolean;
  linkedSettlementNote?: string;
  arrearMonthsDetails?: ArrearMonthDetail[];
  arrearsLabel?: string;
  paymentDetails?: {
    method: string;
    transactionId: string;
    accountHolder: string;
    proofFile: string;
    bankName?: string;
    submittedAt: string;
  };
}

export default function StudentFeesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<Invoice | null>(null);
  const [receiptModalInvoice, setReceiptModalInvoice] = useState<Invoice | null>(null);
  const [isConfirmationStep, setIsConfirmationStep] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewSlipUrl, setPreviewSlipUrl] = useState<string | null>(null);

  // Form State
  const [payMethod, setPayMethod] = useState("Direct Bank Transfer");
  const [accountHolder, setAccountHolder] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [formError, setFormError] = useState("");

  const todayStr = new Date().toISOString().split("T")[0];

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

  const fetchStudentInvoices = useCallback(async () => {
    try {
      setLoading(true);
      const studentRollNo = getLoggedInRollNo();

      if (!studentRollNo) {
        setInvoices([]);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("student_fees")
        .select("*")
        .eq("roll_no", studentRollNo)
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (data) {
        // 1. Chronological order
        const sortedData = [...data].sort(
          (a, b) => getMonthIndex(a.month) - getMonthIndex(b.month)
        );

        // 2. Identify genuine master paying vouchers
        // Ek voucher sirf tabhi bundle master ban sakta hai jab wo PAID ho AUR:
        // (a) Usne arrears jama kiye hon (fine > 0)
        // (b) Ya uska total_amount base tuition se zyada ho
        // (c) Ya uske remarks me arrears clearance ka record ho
        const masterPayingVouchers = sortedData.filter((item) => {
          const isPaid = item.status?.toUpperCase() === "PAID";
          const baseTuition = Number(item.tuition_fee || 8500);
          const totalAmt = Number(item.total_amount || 0);
          const fineAmt = Number(item.fine || 0);
          const remarks = item.remarks || "";

          return (
            isPaid &&
            (fineAmt > 0 ||
              totalAmt > baseTuition ||
              remarks.includes("RECEIPT SNAPSHOT") ||
              remarks.includes("Arrears Cleared"))
          );
        });

        const mapped: Invoice[] = sortedData.map((item, index) => {
          let uiStatus: "Paid" | "Pending" | "Unpaid" = "Unpaid";
          if (item.status?.toUpperCase() === "PAID") uiStatus = "Paid";
          else if (item.status === "Pending Approval") uiStatus = "Pending";

          const currentMonthIdx = getMonthIndex(item.month);
          const currentBaseTuition = Number(item.tuition_fee || 8500);

          let calculatedArrears = 0;
          const arrearsDetails: ArrearMonthDetail[] = [];
          let isLinkedCleared = false;
          let linkedSettlementNote = "";

          // Check whether this record was cleared as a bundle inside a LATER master voucher
          if (uiStatus === "Paid") {
            const candidateMasters = masterPayingVouchers.filter(
              (m) => getMonthIndex(m.month) > currentMonthIdx
            );

            if (candidateMasters.length > 0) {
              // Priority 1: Direct ID or Month match in remarks
              let matchedMaster = candidateMasters.find((m) => {
                const remarks = (item.remarks || "").toLowerCase();
                return (
                  remarks.includes(m.id.toLowerCase()) ||
                  remarks.includes(m.month.toLowerCase())
                );
              });

              // Priority 2: Shared transaction id and same payment date
              if (!matchedMaster && item.transaction_id) {
                matchedMaster = candidateMasters.find(
                  (m) =>
                    m.transaction_id === item.transaction_id &&
                    m.payment_date === item.payment_date
                );
              }

              // Priority 3: Check master voucher's own remarks for this month's name
              if (!matchedMaster) {
                matchedMaster = candidateMasters.find((m) => {
                  const masterRemarks = (m.remarks || "").toLowerCase();
                  return masterRemarks.includes(item.month.toLowerCase());
                });
              }

              // Priority 4: If item has no deposit proof and marked auto-cleared, assign the nearest matching master
              if (
                !matchedMaster &&
                ((item.remarks && item.remarks.includes("AUTO-CLEARED")) ||
                  (!item.proof_file_url && candidateMasters.length > 0))
              ) {
                matchedMaster = candidateMasters[0];
              }

              if (matchedMaster) {
                isLinkedCleared = true;
                linkedSettlementNote = `Fees Paid with ${matchedMaster.month} Voucher`;
              }
            }
          }

          // Case A: Unpaid Voucher (Calculate ongoing arrears)
          if (uiStatus === "Unpaid") {
            const pastUnpaidItems = sortedData
              .slice(0, index)
              .filter(
                (prev) =>
                  prev.id !== item.id &&
                  prev.status?.toUpperCase() !== "PAID" &&
                  getMonthIndex(prev.month) < currentMonthIdx
              );

            pastUnpaidItems.forEach((p) => {
              const baseFee = Number(p.tuition_fee || 8500);
              calculatedArrears += baseFee;
              arrearsDetails.push({
                month: p.month,
                amount: baseFee,
              });
            });
          }
          // Case B: Master Paid Voucher (Breakdown of past months that were actually cleared)
          else if (uiStatus === "Paid" && !isLinkedCleared) {
            const recordedFine = Number(item.fine || 0);
            const recordedTotal = Number(item.total_amount || 0);

            // Determine if this voucher cleared prior dues
            let pastDueAmount = recordedFine;
            if (pastDueAmount === 0 && recordedTotal > currentBaseTuition) {
              pastDueAmount = recordedTotal - currentBaseTuition;
            }

            if (pastDueAmount > 0) {
              calculatedArrears = pastDueAmount;
              const monthsCount = Math.max(1, Math.round(pastDueAmount / currentBaseTuition));

              // Find prior vouchers cleared together with this master
              const priorVouchers = sortedData
                .slice(0, index)
                .filter((p) => getMonthIndex(p.month) < currentMonthIdx);

              if (priorVouchers.length >= monthsCount) {
                const clearedSlice = priorVouchers.slice(-monthsCount);
                clearedSlice.forEach((p) => {
                  arrearsDetails.push({
                    month: p.month,
                    amount: Number(p.tuition_fee || currentBaseTuition),
                  });
                });
              } else {
                const fallbackMonths = getFallbackPastMonths(item.month, monthsCount);
                const splitAmount = Math.round(pastDueAmount / monthsCount);
                fallbackMonths.forEach((m) => {
                  arrearsDetails.push({
                    month: m,
                    amount: splitAmount,
                  });
                });
              }
            }
          }

          // Display amount calculation
          let finalDisplayAmount = 0;
          if (isLinkedCleared) {
            finalDisplayAmount = 0; // Linked child bill shows PKR 0
          } else if (uiStatus === "Unpaid") {
            finalDisplayAmount = currentBaseTuition + calculatedArrears;
          } else {
            finalDisplayAmount = Number(
              item.total_amount || currentBaseTuition + calculatedArrears
            );
          }

          let arrearsLabel = "";
          if (isLinkedCleared) {
            arrearsLabel = linkedSettlementNote;
          } else if (arrearsDetails.length > 0) {
            arrearsLabel = arrearsDetails
              .map((a) => `${a.month} Arrears - PKR ${a.amount.toLocaleString()}/=`)
              .join(", ");
          } else if (calculatedArrears > 0) {
            arrearsLabel = `Past Arrears - PKR ${calculatedArrears.toLocaleString()}/=`;
          }

          return {
            id: item.id,
            challanNo: item.challan_no || item.id,
            title: `Monthly Tuition & Academic Fee - ${item.grade}`,
            month: item.month,
            studentName: item.student_name,
            rollNo: item.roll_no,
            grade: item.grade,
            section: item.section || "A",
            tuitionFee: isLinkedCleared ? 0 : currentBaseTuition,
            fine: isLinkedCleared ? 0 : calculatedArrears,
            amount: finalDisplayAmount,
            dueDate: item.due_date,
            status: uiStatus,
            paidDate: item.payment_date || undefined,
            verifiedBy: item.verified_by || undefined,
            remarks: item.remarks || undefined,
            proofFileUrl: item.proof_file_url || undefined,
            isLinkedCleared: isLinkedCleared,
            linkedSettlementNote: linkedSettlementNote,
            arrearMonthsDetails: isLinkedCleared ? [] : arrearsDetails,
            arrearsLabel: arrearsLabel,
            paymentDetails:
              item.payment_method || item.transaction_id
                ? {
                    method: item.payment_method || "Online IBFT",
                    transactionId: item.transaction_id || "N/A",
                    accountHolder: item.account_holder || item.student_name,
                    bankName: item.bank_name || "School Bank Gateway",
                    proofFile: item.proof_file_url || "",
                    submittedAt:
                      item.payment_date ||
                      (item.updated_at
                        ? new Date(item.updated_at).toLocaleDateString("en-GB")
                        : "Recently"),
                  }
                : undefined,
          };
        });

        setInvoices(mapped.reverse());
      }
    } catch (err: unknown) {
      console.error("Error fetching student invoices:", (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStudentInvoices();

    const studentRollNo = getLoggedInRollNo();
    const channel = supabase
      .channel("student-fees-channel")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "student_fees",
          filter: studentRollNo ? `roll_no=eq.${studentRollNo}` : undefined,
        },
        () => {
          fetchStudentInvoices();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchStudentInvoices]);

  const isPastDue = (dueDate: string) => {
    return new Date(dueDate) < new Date(todayStr);
  };

  const handleOpenPayModal = (inv: Invoice) => {
    setPaymentModalInvoice(inv);
    setIsConfirmationStep(false);
    setPayMethod("Direct Bank Transfer");
    setAccountHolder("");
    setTransactionId("");
    setProofFile(null);
    setFormError("");
  };

  const handleCloseModal = () => {
    setPaymentModalInvoice(null);
    setIsConfirmationStep(false);
    setFormError("");
  };

  const handleProceedToConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountHolder.trim() || !transactionId.trim() || !proofFile) {
      setFormError("Please fill in all payment details and upload a valid proof receipt.");
      return;
    }
    setFormError("");
    setIsConfirmationStep(true);
  };

  const handleFinalSubmit = async () => {
    if (!paymentModalInvoice || !proofFile) return;

    try {
      setIsSubmitting(true);

      const fileExt = proofFile.name.split(".").pop();
      const fileName = `${paymentModalInvoice.id}-${Date.now()}.${fileExt}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("fee-receipts")
        .upload(fileName, proofFile);

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("fee-receipts")
        .getPublicUrl(uploadData.path);

      const publicUrl = publicUrlData.publicUrl;

      const { error: updateError } = await supabase
        .from("student_fees")
        .update({
          status: "Pending Approval",
          payment_method: payMethod,
          transaction_id: transactionId.trim(),
          account_holder: accountHolder.trim(),
          proof_file_url: publicUrl,
          total_amount: paymentModalInvoice.amount,
          fine: paymentModalInvoice.fine,
          payment_date: new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          updated_at: new Date().toISOString(),
        })
        .eq("id", paymentModalInvoice.id);

      if (updateError) throw updateError;

      setExpandedInvoiceId(paymentModalInvoice.id);
      handleCloseModal();
      await fetchStudentInvoices();
    } catch (err: unknown) {
      alert("Submission error: " + (err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleDetails = (invId: string) => {
    setExpandedInvoiceId(expandedInvoiceId === invId ? null : invId);
  };

  const printPdfReceipt = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <style>{`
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

        @media print {
          body * {
            visibility: hidden;
          }
          #official-receipt-print-area, #official-receipt-print-area * {
            visibility: visible;
          }
          #official-receipt-print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            padding: 20px;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <PageHeader
        eyebrow="Accounts & Billing"
        title="Student Fee Portal"
        description="View monthly fee invoices, examine arrears breakdowns, submit payment proofs, and verify transaction receipts."
      />

      {/* Summary Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="grid size-12 place-items-center rounded-xl bg-amber-50 text-amber-600">
            <Clock size={24} />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500">
              Unpaid / Pending Total
            </span>
            <h3 className="text-xl font-bold text-slate-900">
              PKR{" "}
              {invoices
                .filter((i) => i.status !== "Paid")
                .reduce((acc, curr) => acc + curr.amount, 0)
                .toLocaleString()}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="grid size-12 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <Receipt size={24} />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500">
              Total Settled (Paid)
            </span>
            <h3 className="text-xl font-bold text-slate-900">
              PKR{" "}
              {invoices
                .filter((i) => i.status === "Paid")
                .reduce((acc, curr) => acc + curr.amount, 0)
                .toLocaleString()}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="grid size-12 place-items-center rounded-xl bg-teal-50 text-[#0f766e]">
            <FileText size={24} />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500">
              Active Invoices
            </span>
            <h3 className="text-xl font-bold text-slate-900">
              {invoices.length} Challans
            </h3>
          </div>
        </div>
      </div>

      {/* Invoices Table Card */}
      <Card className="overflow-hidden border border-slate-200/80 p-0 shadow-sm">
        <div className="border-b border-slate-100 bg-white px-6 py-4">
          <h2 className="text-base font-bold text-slate-800">
            Fee Invoices & Challans
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Review base fees, past unpaid arrears, uploaded bank proof slips, and verified ledger details.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Challan / Title</th>
                <th className="px-6 py-3.5">Billing Month & Arrears</th>
                <th className="px-6 py-3.5">Total Amount</th>
                <th className="px-6 py-3.5">Due / Paid Date</th>
                <th className="px-6 py-3.5">Proof Slip</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    Loading fee invoices from database...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    No fee invoices issued yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const isOverdue = inv.status === "Unpaid" && isPastDue(inv.dueDate);
                  const isExpanded = expandedInvoiceId === inv.id;
                  const hasArrears = inv.fine > 0;
                  const isPaid = inv.status === "Paid";

                  return (
                    <React.Fragment key={inv.id}>
                      <tr
                        className={`transition-colors hover:bg-slate-50/80 ${
                          isExpanded ? "bg-slate-50/90" : ""
                        }`}
                      >
                        {/* Title & Challan */}
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-900">
                            {inv.title}
                          </div>
                          <div className="text-xs font-mono text-slate-400">
                            {inv.challanNo}
                          </div>
                        </td>

                        {/* Month & Arrears breakdown note */}
                        <td className="px-6 py-4">
                          <div className="font-medium text-slate-800">{inv.month}</div>
                          {inv.isLinkedCleared ? (
                            <span className="mt-1 inline-flex items-center gap-1 rounded bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 border border-teal-200">
                              <CheckCircle2 size={12} className="text-[#0f766e]" />
                              {inv.linkedSettlementNote}
                            </span>
                          ) : hasArrears ? (
                            isPaid ? (
                              <span className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                                <CheckCircle2 size={12} className="text-emerald-600" />
                                {inv.arrearsLabel} (Cleared)
                              </span>
                            ) : (
                              <span className="mt-1 inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200">
                                <AlertTriangle size={12} />
                                {inv.arrearsLabel}
                              </span>
                            )
                          ) : (
                            <span className="text-[11px] text-emerald-600 font-medium">
                              No Arrears (Regular Bill)
                            </span>
                          )}
                        </td>

                        {/* Amount */}
                        <td className="px-6 py-4 font-bold text-slate-900">
                          {inv.isLinkedCleared ? (
                            <div>
                              <span className="text-emerald-700 font-black">PKR 0</span>
                              <p className="text-[10px] text-slate-400 font-normal">Paid in Bundle</p>
                            </div>
                          ) : (
                            `PKR ${inv.amount.toLocaleString()}`
                          )}
                        </td>

                        {/* Due or Paid Date */}
                        <td className="px-6 py-4 text-xs font-medium">
                          {isPaid ? (
                            <div className="flex items-center gap-1.5 text-emerald-700">
                              <CheckCircle2 size={14} />
                              <span>Paid on {inv.paidDate}</span>
                            </div>
                          ) : isOverdue ? (
                            <div className="flex items-center gap-1.5 font-semibold text-rose-600">
                              <AlertTriangle size={14} />
                              <span>Overdue: {inv.dueDate}</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 font-medium text-amber-600">
                              <Clock size={14} />
                              <span>Due: {inv.dueDate}</span>
                            </div>
                          )}
                        </td>

                        {/* Proof Slip Preview Button */}
                        <td className="px-6 py-4">
                          {inv.proofFileUrl ? (
                            <button
                              type="button"
                              onClick={() => setPreviewSlipUrl(inv.proofFileUrl!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-semibold text-[#0f766e] transition hover:bg-teal-100 cursor-pointer"
                            >
                              <ImageIcon size={13} />
                              <span>Slip</span>
                            </button>
                          ) : isPaid ? (
                            <span className="text-xs italic text-slate-400">Receipt Verified</span>
                          ) : (
                            <span className="text-xs text-slate-400">No Slip</span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <Pill
                            tone={
                              isPaid
                                ? "green"
                                : inv.status === "Pending"
                                ? "amber"
                                : "rose"
                            }
                          >
                            {inv.status === "Pending"
                              ? "Pending Review"
                              : inv.status}
                          </Pill>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {inv.status === "Unpaid" && (
                              <>
                                <button
                                  onClick={() => toggleDetails(inv.id)}
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition cursor-pointer ${
                                    isExpanded
                                      ? "border-teal-500 bg-teal-50 text-[#0f766e]"
                                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                  }`}
                                >
                                  {isExpanded ? (
                                    <EyeOff size={14} />
                                  ) : (
                                    <Eye size={14} />
                                  )}
                                  <span>{isExpanded ? "Close" : "Details"}</span>
                                </button>

                                <button
                                  onClick={() => handleOpenPayModal(inv)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#115e59] active:scale-95 cursor-pointer"
                                >
                                  <CreditCard size={14} />
                                  Pay
                                </button>
                              </>
                            )}

                            {isPaid && (
                              <>
                                <button
                                  onClick={() => setReceiptModalInvoice(inv)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 cursor-pointer"
                                >
                                  <Download size={14} />
                                  Receipt
                                </button>

                                <button
                                  onClick={() => toggleDetails(inv.id)}
                                  title={isExpanded ? "Hide Details" : "View Details"}
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                                    isExpanded
                                      ? "border-teal-500 bg-teal-50 text-[#0f766e]"
                                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                  }`}
                                >
                                  {isExpanded ? (
                                    <EyeOff size={14} />
                                  ) : (
                                    <Eye size={14} />
                                  )}
                                  <span>{isExpanded ? "Close" : "Details"}</span>
                                </button>
                              </>
                            )}

                            {inv.status === "Pending" && (
                              <button
                                onClick={() => toggleDetails(inv.id)}
                                title={isExpanded ? "Hide Details" : "View Details"}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                                  isExpanded
                                    ? "border-teal-500 bg-teal-50 text-[#0f766e]"
                                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                {isExpanded ? (
                                  <EyeOff size={14} />
                                ) : (
                                  <Eye size={14} />
                                )}
                                <span>{isExpanded ? "Close" : "Details"}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* EXPANDED ACCORDION ROW */}
                      {isExpanded && (
                        <tr className="bg-slate-50/50">
                          <td colSpan={7} className="px-6 py-4">
                            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition duration-150">
                              {/* CASE 1: UNPAID CHALLAN PREVIEW */}
                              {inv.status === "Unpaid" && (
                                <div className="space-y-4">
                                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                    <div className="flex items-center gap-2 text-[#0f766e]">
                                      <FileText size={20} />
                                      <h4 className="font-bold text-slate-900">
                                        Official Fee Challan & Itemized Particulars
                                      </h4>
                                    </div>
                                    <span className="rounded-md bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 border border-rose-200">
                                      Unpaid Invoice
                                    </span>
                                  </div>

                                  <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Challan Number
                                      </span>
                                      <p className="mt-1 font-mono text-sm font-bold text-slate-800">
                                        {inv.challanNo}
                                      </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Billing Month
                                      </span>
                                      <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {inv.month}
                                      </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Net Payable Amount
                                      </span>
                                      <p className="mt-1 text-sm font-bold text-slate-900">
                                        PKR {inv.amount.toLocaleString()}
                                      </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Due Date
                                      </span>
                                      <p
                                        className={`mt-1 text-sm font-semibold ${
                                          isPastDue(inv.dueDate)
                                            ? "text-rose-600"
                                            : "text-amber-600"
                                        }`}
                                      >
                                        {inv.dueDate}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Itemized Table */}
                                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                                    <table className="w-full text-xs">
                                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                                        <tr>
                                          <th className="p-2.5 text-left">Fee Head Description</th>
                                          <th className="p-2.5 text-center">Applicable Period</th>
                                          <th className="p-2.5 text-right">Amount (PKR)</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        <tr>
                                          <td className="p-2.5 font-medium text-slate-800">Current Monthly Tuition Fee</td>
                                          <td className="p-2.5 text-center text-teal-800 font-bold">{inv.month}</td>
                                          <td className="p-2.5 text-right font-semibold text-slate-900">PKR {inv.tuitionFee.toLocaleString()}</td>
                                        </tr>
                                        {hasArrears && (
                                          inv.arrearMonthsDetails && inv.arrearMonthsDetails.length > 0 ? (
                                            inv.arrearMonthsDetails.map((arr, idx) => (
                                              <tr key={idx} className="bg-rose-50/50 text-rose-900">
                                                <td className="p-2.5 font-semibold flex items-center gap-1.5">
                                                  <AlertTriangle size={12} className="text-rose-600" />
                                                  {arr.month} Arrears
                                                </td>
                                                <td className="p-2.5 text-center font-bold text-rose-700">{arr.month}</td>
                                                <td className="p-2.5 text-right font-bold text-rose-700">PKR {arr.amount.toLocaleString()}</td>
                                              </tr>
                                            ))
                                          ) : (
                                            <tr className="bg-rose-50/50 text-rose-900">
                                              <td className="p-2.5 font-semibold flex items-center gap-1.5">
                                                <AlertTriangle size={12} className="text-rose-600" />
                                                Overdue Arrears
                                              </td>
                                              <td className="p-2.5 text-center font-bold text-rose-700">Prior Dues</td>
                                              <td className="p-2.5 text-right font-bold text-rose-700">PKR {inv.fine.toLocaleString()}</td>
                                            </tr>
                                          )
                                        )}
                                        <tr className="bg-slate-100 font-bold text-slate-900">
                                          <td className="p-2.5 uppercase">Total Challan Amount Payable</td>
                                          <td className="p-2.5 text-center">Net Total</td>
                                          <td className="p-2.5 text-right text-[#0f766e] text-sm">PKR {inv.amount.toLocaleString()}</td>
                                        </tr>
                                      </tbody>
                                    </table>
                                  </div>

                                  <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-600">
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      <div>
                                        <b>Designated Bank:</b> Meezan Bank Ltd (A/C: 0102-0104829102)
                                      </div>
                                      <div>
                                        <b>1Link Consumer ID:</b> 100829{inv.challanNo.replace(/\D/g, "")}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-teal-100 bg-teal-50/50 p-3">
                                    <div className="text-xs text-teal-800">
                                      Print this voucher to pay at any authorized bank branch, or pay online using &quot;Pay Now&quot;.
                                    </div>
                                    <button
                                      onClick={() => alert(`Downloading Challan PDF for ${inv.challanNo}`)}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0f766e] shadow-sm hover:bg-teal-50 cursor-pointer"
                                    >
                                      <ArrowDownToLine size={14} />
                                      Download Challan (PDF)
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* CASE 2: PAID RECEIPT WITH LINKED BUNDLE DETAILS */}
                              {isPaid && (
                                <div className="space-y-4">
                                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                    <div className="flex items-center gap-2 text-emerald-700">
                                      <FileCheck2 size={20} />
                                      <h4 className="font-bold text-slate-900">
                                        Official Verified Fee Receipt & Settlement Details
                                      </h4>
                                    </div>
                                    <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                                      {inv.isLinkedCleared ? "Cleared in Bundle" : "Verified & Settled"}
                                    </span>
                                  </div>

                                  <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Payer Name
                                      </span>
                                      <p className="mt-1 text-sm font-bold text-slate-800">
                                        {inv.paymentDetails?.accountHolder || "Authorized Depositor"}
                                      </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Payment Date
                                      </span>
                                      <p className="mt-1 text-sm font-semibold text-emerald-800">
                                        {inv.paidDate}
                                      </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Payment Channel
                                      </span>
                                      <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {inv.paymentDetails?.method} ({inv.paymentDetails?.bankName})
                                      </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Transaction Ref ID
                                      </span>
                                      <p className="mt-1 font-mono text-sm font-bold text-slate-800">
                                        {inv.paymentDetails?.transactionId}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Breakdown Table inside Eye View */}
                                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                                    <table className="w-full text-xs">
                                      <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                                        <tr>
                                          <th className="p-2.5 text-left">Fee Particulars</th>
                                          <th className="p-2.5 text-center">Settled Month</th>
                                          <th className="p-2.5 text-right">Cleared Amount</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {inv.isLinkedCleared ? (
                                          <tr className="bg-teal-50/40 text-teal-900">
                                            <td className="p-2.5 font-semibold flex items-center gap-1.5">
                                              <CheckCircle2 size={13} className="text-teal-700" />
                                              Tuition Fee Settled in Later Consolidated Voucher
                                            </td>
                                            <td className="p-2.5 text-center font-bold">{inv.month}</td>
                                            <td className="p-2.5 text-right font-bold text-teal-800">PKR 0 ({inv.linkedSettlementNote})</td>
                                          </tr>
                                        ) : (
                                          <>
                                            <tr>
                                              <td className="p-2.5 font-medium text-slate-800">Monthly Tuition Fee Settled</td>
                                              <td className="p-2.5 text-center text-teal-800 font-bold">{inv.month}</td>
                                              <td className="p-2.5 text-right font-semibold text-slate-900">PKR {inv.tuitionFee.toLocaleString()}</td>
                                            </tr>
                                            {hasArrears && (
                                              inv.arrearMonthsDetails && inv.arrearMonthsDetails.length > 0 ? (
                                                inv.arrearMonthsDetails.map((arr, idx) => (
                                                  <tr key={idx} className="bg-emerald-50/50 text-emerald-900">
                                                    <td className="p-2.5 font-semibold flex items-center gap-1.5">
                                                      <CheckCircle2 size={13} className="text-emerald-600" />
                                                      {arr.month} Fee Cleared Together in this Voucher
                                                    </td>
                                                    <td className="p-2.5 text-center font-bold text-emerald-800">{arr.month}</td>
                                                    <td className="p-2.5 text-right font-bold text-emerald-800">PKR {arr.amount.toLocaleString()}</td>
                                                  </tr>
                                                ))
                                              ) : (
                                                <tr className="bg-emerald-50/50 text-emerald-900">
                                                  <td className="p-2.5 font-semibold flex items-center gap-1.5">
                                                    <CheckCircle2 size={13} className="text-emerald-600" />
                                                    Arrears Settled with this Invoice
                                                  </td>
                                                  <td className="p-2.5 text-center font-bold text-emerald-800">Prior Settled Cycle</td>
                                                  <td className="p-2.5 text-right font-bold text-emerald-800">PKR {inv.fine.toLocaleString()}</td>
                                                </tr>
                                              )
                                            )}
                                          </>
                                        )}
                                        <tr className="bg-emerald-50/70 font-bold text-emerald-950">
                                          <td className="p-2.5 uppercase">Total Net Paid & Verified</td>
                                          <td className="p-2.5 text-center">PAID</td>
                                          <td className="p-2.5 text-right font-black text-sm text-emerald-800">
                                            {inv.isLinkedCleared
                                              ? `PKR 0 (${inv.linkedSettlementNote})`
                                              : `PKR ${inv.amount.toLocaleString()}`}
                                          </td>
                                        </tr>
                                      </tbody>
                                    </table>
                                  </div>

                                  {inv.remarks && (
                                    <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 border border-slate-200">
                                      <span className="font-bold text-slate-700">Accounts Audit Trail: </span>
                                      <span className="italic">{inv.remarks}</span>
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-100 bg-emerald-50/50 p-3">
                                    <div className="text-xs text-emerald-800">
                                      Settled through School Accounts Branch. Verified by: <b>{inv.verifiedBy || "Finance Accounts"}</b>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {inv.proofFileUrl && (
                                        <button
                                          onClick={() => setPreviewSlipUrl(inv.proofFileUrl!)}
                                          className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0f766e] shadow-sm hover:bg-teal-50 cursor-pointer"
                                        >
                                          <ImageIcon size={14} />
                                          View Deposit Slip
                                        </button>
                                      )}
                                      <button
                                        onClick={() => setReceiptModalInvoice(inv)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm hover:bg-emerald-50 cursor-pointer"
                                      >
                                        <ArrowDownToLine size={14} />
                                        Download Official Receipt (PDF)
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* CASE 3: PENDING REVIEW DETAILS */}
                              {inv.status === "Pending" && (
                                <div className="space-y-4">
                                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                    <div className="flex items-center gap-2 text-amber-700">
                                      <Clock size={20} />
                                      <h4 className="font-bold text-slate-900">
                                        Submitted Payment Details (Pending School Verification)
                                      </h4>
                                    </div>
                                    <span className="rounded-md bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 border border-amber-200">
                                      Under Review
                                    </span>
                                  </div>

                                  <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Payment Mode
                                      </span>
                                      <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {inv.paymentDetails?.method}
                                      </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Account Holder
                                      </span>
                                      <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {inv.paymentDetails?.accountHolder}
                                      </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Transaction ID (TID)
                                      </span>
                                      <p className="mt-1 font-mono text-sm font-semibold text-slate-800">
                                        {inv.paymentDetails?.transactionId}
                                      </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                                        Uploaded Receipt
                                      </span>
                                      {inv.proofFileUrl ? (
                                        <button
                                          type="button"
                                          onClick={() => setPreviewSlipUrl(inv.proofFileUrl!)}
                                          className="mt-1 block truncate text-xs font-medium text-teal-700 underline text-left cursor-pointer"
                                        >
                                          Preview Uploaded Slip
                                        </button>
                                      ) : (
                                        <p className="mt-1 text-xs text-slate-400">No Slip Available</p>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 rounded-lg bg-amber-50/60 p-3 text-xs text-amber-900 border border-amber-200">
                                    <Info size={16} className="shrink-0 text-amber-600" />
                                    <span>
                                      Your payment proof was submitted on <b>{inv.paymentDetails?.submittedAt}</b>. The administration typically verifies bank credits within 24 to 48 hours. Once approved, the status will automatically change to Paid.
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* OFFICIAL PRINTABLE PDF FEE RECEIPT MODAL */}
      {receiptModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs no-print">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-[#0f766e] px-6 py-3.5 text-white">
              <div className="flex items-center gap-2 text-xs font-medium">
                <Printer size={16} className="text-teal-200" />
                <span>Official Fee Receipt Voucher (PDF)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={printPdfReceipt}
                  className="rounded-lg bg-white/20 px-3 py-1 text-xs font-bold text-white transition hover:bg-white/30 cursor-pointer flex items-center gap-1.5"
                >
                  <Download size={13} />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptModalInvoice(null)}
                  className="rounded-lg p-1 text-teal-100 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div id="official-receipt-print-area" className="relative max-h-[82vh] overflow-y-auto bg-[#f8fafc] p-8 text-slate-900">
              {/* ANIMATED RUBBER STAMP */}
              <div className="absolute right-6 top-28 z-20 pointer-events-none select-none">
                <div className="animate-stamp transform -rotate-14 rounded-2xl border-4 border-[#0f766e] bg-white/90 px-5 py-2 text-center shadow-lg">
                  <div className="font-mono text-xl sm:text-2xl font-black uppercase leading-none tracking-widest text-[#0f766e]">
                    FEES PAID
                  </div>
                  <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[#115e59]">
                    DATE: {receiptModalInvoice.paidDate || new Date().toLocaleDateString("en-GB")}
                  </div>
                  <div className="text-[8px] font-semibold uppercase tracking-widest text-[#0f766e]">
                    AL-QALAM PUBLIC SCHOOL
                  </div>
                </div>
              </div>

              {/* School Header */}
              <div className="border-b-2 border-dashed border-slate-200 pb-4 text-center">
                <div className="mx-auto mb-1 flex size-10 items-center justify-center rounded-full bg-[#0f766e] font-black text-lg text-white shadow-sm">
                  S
                </div>
                <h2 className="font-bold text-lg tracking-tight text-slate-900">
                  AL-QALAM ACADEMY & SCHOOL SYSTEM
                </h2>
                <p className="text-[11px] text-slate-500">
                  Campus Main Boulevard • Ph: +92 (21) 3456-7890 • accounts@alqalam.edu.pk
                </p>
                <div className="mt-2 inline-block rounded-full border border-slate-200 bg-white px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0f766e]">
                  Official Student Fee Receipt
                </div>
              </div>

              {/* Comprehensive Metadata Section */}
              <div className="grid grid-cols-2 gap-4 border-b border-slate-200 py-4 text-xs">
                <div>
                  <span className="block text-[10px] uppercase text-slate-400">Receipt No:</span>
                  <span className="font-bold text-slate-900">{receiptModalInvoice.id}</span>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] uppercase text-slate-400">Payment Date:</span>
                  <span className="font-bold text-slate-900">{receiptModalInvoice.paidDate}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-slate-400">Student Name:</span>
                  <span className="font-bold text-slate-900 text-sm">{receiptModalInvoice.studentName}</span>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] uppercase text-slate-400">Class & Roll:</span>
                  <span className="font-bold text-slate-900">
                    {receiptModalInvoice.grade} ({receiptModalInvoice.rollNo})
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-slate-400">Payer / Depositor:</span>
                  <span className="font-bold text-slate-900">
                    {receiptModalInvoice.paymentDetails?.accountHolder || receiptModalInvoice.studentName}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] uppercase text-slate-400">Transaction ID (TID):</span>
                  <span className="font-mono font-bold text-teal-800">
                    {receiptModalInvoice.paymentDetails?.transactionId || "SYS-AUTO-CLEARED"}
                  </span>
                </div>
              </div>

              {/* Cleared Months Breakdown Table */}
              <div className="py-4">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-400">
                      <th className="py-1.5 text-left font-bold">Billing Head & Cleared Months</th>
                      <th className="py-1.5 text-right font-bold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {receiptModalInvoice.isLinkedCleared ? (
                      <tr className="text-teal-900">
                        <td className="py-2 font-semibold">
                          Tuition Fee ({receiptModalInvoice.month}) - {receiptModalInvoice.linkedSettlementNote}
                        </td>
                        <td className="py-2 text-right font-bold text-teal-800">
                          PKR 0 ({receiptModalInvoice.linkedSettlementNote})
                        </td>
                      </tr>
                    ) : (
                      <>
                        <tr>
                          <td className="py-2 text-slate-700 font-medium">
                            Monthly Tuition Fee (<b>{receiptModalInvoice.month}</b>)
                          </td>
                          <td className="py-2 text-right font-medium text-slate-900">
                            PKR {receiptModalInvoice.tuitionFee?.toLocaleString()}
                          </td>
                        </tr>

                        {receiptModalInvoice.arrearMonthsDetails && receiptModalInvoice.arrearMonthsDetails.length > 0 ? (
                          receiptModalInvoice.arrearMonthsDetails.map((arr, idx) => (
                            <tr key={idx} className="text-emerald-800">
                              <td className="py-1.5 font-semibold">
                                Tuition Fee Cleared Together (<b>{arr.month}</b>)
                              </td>
                              <td className="py-1.5 text-right font-semibold">
                                PKR {arr.amount.toLocaleString()}
                              </td>
                            </tr>
                          ))
                        ) : receiptModalInvoice.fine > 0 ? (
                          <tr className="text-emerald-800">
                            <td className="py-1.5 font-semibold">
                              Prior Arrears Cleared ({receiptModalInvoice.month})
                            </td>
                            <td className="py-1.5 text-right font-semibold">
                              PKR {receiptModalInvoice.fine.toLocaleString()}
                            </td>
                          </tr>
                        ) : null}
                      </>
                    )}

                    <tr className="border-t-2 border-slate-900 font-bold text-sm">
                      <td className="py-2.5 uppercase text-slate-900">Total Net Amount Cleared</td>
                      <td className="py-2.5 text-right font-black text-[#0f766e]">
                        {receiptModalInvoice.isLinkedCleared
                          ? `PKR 0 (${receiptModalInvoice.linkedSettlementNote})`
                          : `PKR ${receiptModalInvoice.amount.toLocaleString()}`}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Paid via Details */}
              <div className="mb-6 space-y-1 rounded-xl border border-slate-200 bg-white p-3 text-[11px]">
                <div>
                  <span className="text-slate-400">Payment Channel:</span>{" "}
                  <strong className="text-slate-900">
                    {receiptModalInvoice.paymentDetails?.method || "Direct Bank Transfer"}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Bank / Gateway:</span>{" "}
                  <strong className="text-slate-900">
                    {receiptModalInvoice.paymentDetails?.bankName || "Meezan Bank Ltd"}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Transaction Ref (TID):</span>{" "}
                  <strong className="font-mono text-slate-900">
                    {receiptModalInvoice.paymentDetails?.transactionId || "SYS-2026-AUTO"}
                  </strong>
                </div>
              </div>

              {/* Signature Footer */}
              <div className="flex items-end justify-between border-t border-dashed border-slate-200 pt-4 text-[10px] text-slate-500">
                <div>
                  <p>Computer generated payment receipt.</p>
                  <p>Verified and registered by School Accounts.</p>
                </div>
                <div className="text-center">
                  <div className="mb-1 w-28 border-b border-slate-400"></div>
                  <span className="font-semibold text-slate-700">Accounts Officer</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 p-4">
              <button
                type="button"
                onClick={() => setReceiptModalInvoice(null)}
                className="rounded-xl bg-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-300 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={printPdfReceipt}
                className="flex items-center gap-1.5 rounded-xl bg-[#0f766e] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#115e59] cursor-pointer"
              >
                <Download size={14} />
                Download PDF Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SLIP PREVIEW MODAL */}
      {previewSlipUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs no-print">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 bg-slate-50">
              <h4 className="font-bold text-slate-900 text-sm">Payment Proof Deposit Slip</h4>
              <button
                onClick={() => setPreviewSlipUrl(null)}
                className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 bg-slate-950 flex justify-center items-center">
              <img
                src={previewSlipUrl}
                alt="Deposit Slip Proof"
                className="max-h-[380px] w-auto rounded-lg object-contain"
              />
            </div>
            <div className="p-3 bg-white border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewSlipUrl(null)}
                className="rounded-xl bg-slate-100 hover:bg-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Close Slip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT SUBMISSION MODAL */}
      {paymentModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm no-print">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl transition-all">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {isConfirmationStep
                    ? "Review & Legal Acknowledgment"
                    : "Fee Payment Submission"}
                </h3>
                <p className="text-xs text-slate-500">
                  {paymentModalInvoice.challanNo} · {paymentModalInvoice.month}{" "}
                  (PKR {paymentModalInvoice.amount.toLocaleString()})
                  {paymentModalInvoice.fine > 0 && ` [${paymentModalInvoice.arrearsLabel}]`}
                </p>
              </div>
              <button
                onClick={handleCloseModal}
                className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {!isConfirmationStep ? (
              <form onSubmit={handleProceedToConfirm} className="space-y-4 p-6">
                {formError && (
                  <div className="rounded-lg bg-rose-50 p-3 text-xs font-medium text-rose-700">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                    Select Payment Method
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
                  >
                    <option value="Direct Bank Transfer">
                      Direct Bank Transfer (Meezan / HBL / UBL)
                    </option>
                    <option value="EasyPaisa">EasyPaisa Mobile Account</option>
                    <option value="JazzCash">JazzCash Mobile Account</option>
                    <option value="1Link ATM / Internet Banking">
                      1Link 1Bill / Internet Banking
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                    Payer / Account Holder Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Muhammad Tariq"
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                    Transaction ID / Reference Number
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. TXN-492049182 or Bank Auth Code"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                    Upload Payment Proof Receipt (Screenshot or PDF)
                  </label>
                  <div className="mt-1.5 flex justify-center rounded-xl border-2 border-dashed border-slate-200 p-4 hover:border-teal-500">
                    <label className="flex cursor-pointer flex-col items-center gap-1.5">
                      <Upload size={22} className="text-[#0f766e]" />
                      <span className="text-xs font-medium text-slate-600">
                        {proofFile
                          ? proofFile.name
                          : "Click to browse and upload receipt"}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        PNG, JPG, or PDF up to 5MB
                      </span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            setProofFile(e.target.files[0]);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0f766e] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#115e59] cursor-pointer"
                  >
                    Review & Verify
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-5 p-6">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Submitted Transaction Summary
                  </h4>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-400">Payment Mode:</span>
                      <p className="font-semibold text-slate-800">{payMethod}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Account Holder:</span>
                      <p className="font-semibold text-slate-800">{accountHolder}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Transaction ID:</span>
                      <p className="font-mono font-bold text-slate-800">{transactionId}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Attached File:</span>
                      <p className="truncate font-semibold text-teal-700">{proofFile?.name || "receipt.jpg"}</p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-rose-900">
                  <div className="flex items-start gap-3">
                    <ShieldAlert size={22} className="shrink-0 text-rose-600" />
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800">
                        Legal Declaration & Warning
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-rose-700">
                        Please review all submitted details carefully. By confirming, you certify that this payment information and receipt are authentic. If any falsified, fabricated, or forged transaction record is found, the school administration reserves the full right to take disciplinary and legal action, including cancellation of admission and blacklisting of student records.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setIsConfirmationStep(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    Back / Edit
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleFinalSubmit}
                    className="rounded-xl bg-rose-700 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? "Submitting Proof..." : "I Acknowledge & Confirm Submit"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}