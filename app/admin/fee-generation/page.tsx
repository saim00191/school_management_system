"use client";

import { useState, useEffect, useCallback } from "react";
import { Receipt, Loader2, CheckCircle2 } from "lucide-react";
import { Heading, Panel, Table } from "@/components/portal/ui";
import { supabase } from "@/lib/supabase";

interface BatchHistory {
  billingMonth: string;
  generatedOn: string;
  totalVouchers: number;
  expectedAmount: number;
  status: string;
}

interface StudentDatabaseRecord {
  id: string | number;
  name?: string;
  full_name?: string;
  roll_no?: string;
  father_name?: string;
  grade?: string;
  section?: string;
  monthly_fee?: number;
  status?: string;
}

interface StudentFeeRecord {
  id: string;
  roll_no?: string;
  month?: string;
  total_amount?: number;
  created_at?: string;
  status?: string;
}

export default function FeeGenerationPage() {
  const [generated, setGenerated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generationSummary, setGenerationSummary] = useState("");

  // Form Fields State
  const [billingMonth, setBillingMonth] = useState("2026-11");
  const [issueDate, setIssueDate] = useState("2026-11-01");
  const [dueDate, setDueDate] = useState("2026-11-10");
  const [targetAudience, setTargetAudience] = useState("All students");
  const [selectedClass, setSelectedClass] = useState("All");

  // Summary Batches Table Data
  const [batchHistory, setBatchHistory] = useState<BatchHistory[]>([]);

  // Convert "2026-11" to readable format e.g. "November 2026"
  const formatMonthName = (monthStr: string) => {
    try {
      const [year, month] = monthStr.split("-");
      const d = new Date(Number(year), Number(month) - 1, 1);
      return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    } catch {
      return monthStr;
    }
  };

  // Load existing batches summary directly from Supabase
  const loadBatchHistory = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from("student_fees")
        .select("month, created_at, total_amount");

      if (error) throw error;

      if (data && data.length > 0) {
        const typedData = data as StudentFeeRecord[];
        // Group by month
        const groups: Record<string, { count: number; total: number; date: string }> = {};

        typedData.forEach((item) => {
          const m = item.month || "Unknown";
          if (!groups[m]) {
            groups[m] = {
              count: 0,
              total: 0,
              date: item.created_at
                ? new Date(item.created_at).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "Recent",
            };
          }
          groups[m].count += 1;
          groups[m].total += Number(item.total_amount || 0);
        });

        const historyList: BatchHistory[] = Object.keys(groups).map((monthName) => ({
          billingMonth: monthName,
          generatedOn: groups[monthName].date,
          totalVouchers: groups[monthName].count,
          expectedAmount: groups[monthName].total,
          status: "Ready",
        }));

        setBatchHistory(historyList);
      }
    } catch (err) {
      console.error("Error loading batch history:", err);
    }
  }, []);

  useEffect(() => {
    loadBatchHistory();
  }, [loadBatchHistory]);

  // Bulk Invoice Generation for ALL Students in Database with Arrears & Fines logic
  const handleBulkGenerate = async () => {
    if (!supabase) {
      alert("Database client not configured.");
      return;
    }

    try {
      setLoading(true);
      setGenerated(false);

      // 1. Fetch ALL Students from database (Without status restriction)
      let studentQuery = supabase
        .from("students")
        .select("*");

      if (targetAudience === "Filter by class" && selectedClass !== "All") {
        studentQuery = studentQuery.eq("grade", selectedClass);
      }

      const { data: students, error: stdError } = await studentQuery;
      if (stdError) throw stdError;

      const typedStudents = (students || []) as StudentDatabaseRecord[];

      if (typedStudents.length === 0) {
        alert("Database me koi student nahi mila.");
        setLoading(false);
        return;
      }

      // 2. Fetch existing unpaid invoices to calculate pending arrears / late fees
      const { data: allUnpaidFees, error: feeErr } = await supabase
        .from("student_fees")
        .select("*")
        .eq("status", "UnPaid");

      if (feeErr) throw feeErr;

      const typedUnpaidFees = (allUnpaidFees || []) as StudentFeeRecord[];
      const readableMonth = formatMonthName(billingMonth);

      // 3. Prepare Bulk Invoices Payload for ALL fetched students
      const newInvoicesPayload = typedStudents.map((std) => {
        // Calculate previous pending unpaid balance for this student
        const studentArrears = typedUnpaidFees
          .filter((f) => f.roll_no === std.roll_no)
          .reduce((sum, curr) => sum + Number(curr.total_amount || 0), 0);

        const currentTuition = Number(std.monthly_fee || 8500);
        const lateArrearsFine = studentArrears; // Purani baqaya fees added as fine/arrears
        const grandTotal = currentTuition + lateArrearsFine;

        return {
          id: `INV-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
          challan_no: `CH-${Math.floor(10000 + Math.random() * 90000)}`,
          student_name: std.name || std.full_name || "Student",
          roll_no: std.roll_no || "",
          guardian_name: std.father_name || "Guardian",
          grade: std.grade || "",
          section: std.section || "A",
          month: readableMonth,
          tuition_fee: currentTuition,
          lab_exam_fee: 0,
          fine: lateArrearsFine, // Baqaya / Arrears added
          total_amount: grandTotal,
          due_date: dueDate,
          status: "UnPaid",
          created_at: new Date(issueDate).toISOString(),
        };
      });

      // 4. Batch Insert into student_fees table in Supabase
      const { error: insertError } = await supabase
        .from("student_fees")
        .insert(newInvoicesPayload);

      if (insertError) throw insertError;

      setGenerationSummary(
        `${newInvoicesPayload.length} invoices generated successfully for all database students for ${readableMonth}. Previous unpaid balances were added as arrears.`
      );
      setGenerated(true);

      // Reload table
      await loadBatchHistory();
    } catch (err: unknown) {
      const errorObj = err as Error;
      alert("Error generating bulk fees: " + errorObj.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Heading
        eyebrow="Finance automation"
        title="Bulk fee generation"
        subtitle="Create monthly invoices for all database students with arrears and late fine calculations."
      />
      <Panel>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="text-sm font-semibold text-slate-700">
            Billing month
            <input
              type="month"
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal"
            />
          </label>

          <label className="text-sm font-semibold text-slate-700">
            Issue date
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal"
            />
          </label>

          <label className="text-sm font-semibold text-slate-700">
            Due date
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal"
            />
          </label>

          <label className="text-sm font-semibold text-slate-700">
            Target audience
            <select
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal"
            >
              <option value="All students">All students in database</option>
              <option value="Filter by class">Filter by class</option>
            </select>
          </label>
        </div>

        {targetAudience === "Filter by class" && (
          <div className="mt-4 max-w-xs">
            <label className="text-sm font-semibold text-slate-700">
              Select Specific Class
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal"
              >
                <option value="All">All Classes</option>
                <option value="Class 1">Class 1</option>
                <option value="Class 2">Class 2</option>
                <option value="Class 3">Class 3</option>
                <option value="Class 4">Class 4</option>
                <option value="Class 5">Class 5</option>
                <option value="Class 6">Class 6</option>
                <option value="Class 7">Class 7</option>
                <option value="Class 8">Class 8</option>
                <option value="Class 9">Class 9</option>
                <option value="Class 10">Class 10</option>
              </select>
            </label>
          </div>
        )}

        <button
          onClick={handleBulkGenerate}
          disabled={loading}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
        >
          {loading ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Receipt size={17} />
          )}
          <span>{loading ? "Generating Invoices..." : "Generate monthly invoices for all students"}</span>
        </button>

        {generated && (
          <p className="mt-3 text-sm font-semibold text-teal-700 flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{generationSummary}</span>
          </p>
        )}
      </Panel>

      <Table
        headers={[
          "Billing Month",
          "Generated On",
          "Total Vouchers",
          "Expected Amount",
          "Status",
          "Actions",
        ]}
      >
        {batchHistory.length === 0 ? (
          <tr>
            <td colSpan={6} className="px-5 py-6 text-center text-xs text-slate-400">
              No previous invoice batches found. Generate your first batch above.
            </td>
          </tr>
        ) : (
          batchHistory.map((batch, idx) => (
            <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/70">
              <td className="px-5 py-4 font-semibold text-slate-800">{batch.billingMonth}</td>
              <td className="px-5 py-4 text-slate-500">{batch.generatedOn}</td>
              <td className="px-5 py-4 font-bold text-slate-800">{batch.totalVouchers}</td>
              <td className="px-5 py-4 font-bold text-teal-800">
                PKR {batch.expectedAmount.toLocaleString()}
              </td>
              <td className="px-5 py-4">
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  {batch.status}
                </span>
              </td>
              <td className="px-5 py-4 text-teal-700 font-semibold">
                <button
                  type="button"
                  onClick={() => alert(`Downloading consolidated zip for ${batch.billingMonth}`)}
                  className="hover:underline cursor-pointer"
                >
                  Download vouchers
                </button>
              </td>
            </tr>
          ))
        )}
      </Table>
    </div>
  );
}