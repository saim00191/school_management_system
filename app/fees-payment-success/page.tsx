"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { CheckCircle2, ArrowRight, ShieldCheck, AlertTriangle } from "lucide-react";

function SuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const invoiceId = searchParams.get("invoice_id");
  const [updating, setUpdating] = useState(true);
  const [showInvalidModal, setShowInvalidModal] = useState(false);

  useEffect(() => {
    // Agar invoice_id URL me nahi hai to modal show karo
    if (!invoiceId) {
      setShowInvalidModal(true);
      setUpdating(false);
      return;
    }

    const markAsPaid = async () => {
      try {
        await supabase
          .from("student_fees")
          .update({
            status: "Paid",
            payment_method: "Direct Online Payment (Stripe)",
            transaction_id: `STRIPE-TXN-${Date.now()}`,
            payment_date: new Date().toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            }),
            updated_at: new Date().toISOString(),
          })
          .eq("id", invoiceId);
      } catch (err) {
        console.error("Error updating invoice status:", err);
      } finally {
        setUpdating(false);
      }
    };

    markAsPaid();
  }, [invoiceId]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <style>{`
        @keyframes circleDraw {
          0% { stroke-dashoffset: 157; }
          100% { stroke-dashoffset: 0; }
        }
        .animate-circle {
          animation: circleDraw 0.8s ease-in-out forwards;
        }

        @keyframes tickPop {
          0% { opacity: 0; transform: scale(0.3); }
          70% { transform: scale(1.15); }
          100% { opacity: 1; transform: scale(1); }
        }
        .animate-tick {
          animation: tickPop 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) 0.6s forwards;
          opacity: 0;
        }
      `}</style>

      {/* INVALID ACCESS MODAL (AGAR INVOICE ID MISSING HO) */}
      {showInvalidModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-2xl border border-slate-100">
            <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 shadow-sm">
              <AlertTriangle size={30} />
            </div>
            <h3 className="text-lg font-black text-slate-900">Invalid Access</h3>
            <p className="mt-2 text-xs text-slate-500 leading-relaxed">
              No invoice reference was found in the URL. You cannot access this payment verification page directly.
            </p>
            <button
              onClick={() => router.push("/student/fees")}
              className="mt-6 w-full rounded-xl bg-[#0f766e] py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#115e59] transition cursor-pointer"
            >
              Back to Fee Portal
            </button>
          </div>
        </div>
      )}

      {/* NORMAL SUCCESS CONTENT */}
      <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-xl border border-slate-100">
        <div className="mx-auto mb-6 flex size-24 items-center justify-center">
          <svg className="size-24 text-emerald-600" viewBox="0 0 52 52">
            <circle
              className="animate-circle"
              cx="26"
              cy="26"
              r="24"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeDasharray="157"
              strokeDashoffset="157"
            />
            <path
              className="animate-tick"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              d="M14.1 27.2l7.1 7.2 16.7-16.8"
            />
          </svg>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
          <ShieldCheck size={14} /> Secure Transaction Verified
        </span>

        <h1 className="mt-4 text-2xl font-black text-slate-900">Payment Successful!</h1>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
          {updating
            ? "Updating your account ledger..."
            : "Your fee challan has been successfully paid and verified. Your updated receipt is now available in your portal."}
        </p>

        <button
          onClick={() => router.push("/student/fees")}
          disabled={updating}
          className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f766e] py-3 text-xs font-bold text-white shadow-md hover:bg-[#115e59] transition cursor-pointer disabled:opacity-50"
        >
          <span>Return to Fee Portal</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 grid place-items-center text-xs text-slate-400">Loading payment status...</div>}>
      <SuccessContent />
    </Suspense>
  );
}