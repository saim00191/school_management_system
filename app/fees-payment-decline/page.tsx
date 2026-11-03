"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { AlertTriangle, RefreshCw, ArrowLeft } from "lucide-react";

function CancelContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [showInvalidModal, setShowInvalidModal] = useState(false);

  // Example optional validation: Agar aap cancel page par bhi invoice_id ya session parameters enforce karna chahein
  useEffect(() => {
    // Agar aap chahte hain ke cancel page bina kisi context ke direct open na ho, to yahan check laga sakte hain.
    // Filhal standard checkout cancellation ke liye ye page open rahega.
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      {showInvalidModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-2xl border border-slate-100">
            <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 shadow-sm">
              <AlertTriangle size={30} />
            </div>
            <h3 className="text-lg font-black text-slate-900">Restricted Access</h3>
            <p className="mt-2 text-xs text-slate-500 leading-relaxed">
              This cancellation page cannot be accessed directly without an active payment session.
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

      <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-xl border border-slate-100">
        <div className="mx-auto mb-6 flex size-20 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 shadow-sm">
          <AlertTriangle size={36} />
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 border border-rose-200">
          Transaction Cancelled
        </span>

        <h1 className="mt-4 text-2xl font-black text-slate-900">Payment Was Not Completed</h1>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
          Your payment session was cancelled or declined. No amount has been deducted from your bank account or card. You can try again whenever you are ready.
        </p>

        <div className="mt-8 space-y-3">
          <button
            onClick={() => router.push("/student/fees")}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f766e] py-3 text-xs font-bold text-white shadow-md hover:bg-[#115e59] transition cursor-pointer"
          >
            <RefreshCw size={15} />
            <span>Try Again / Back to Fees</span>
          </button>

       
        </div>
      </div>
    </div>
  );
}

export default function PaymentCancelPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 grid place-items-center text-xs text-slate-400">Loading cancellation info...</div>}>
      <CancelContent />
    </Suspense>
  );
}