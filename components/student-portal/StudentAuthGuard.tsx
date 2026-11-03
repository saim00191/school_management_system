"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, LogIn, ShieldAlert } from "lucide-react";
import { PortalShell } from "@/components/student-portal/shell";

interface StudentProfile {
  id?: string;
  roll_no?: string;
  rollNo?: string;
  name?: string;
  full_name?: string;
  [key: string]: unknown;
}

interface StudentAuthContextType {
  student: StudentProfile | null;
  logout: () => void;
}

const StudentAuthContext = createContext<StudentAuthContextType>({
  student: null,
  logout: () => {},
});

export const useStudentAuth = () => useContext(StudentAuthContext);

export default function StudentAuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const rawData = localStorage.getItem("current_student");
    if (rawData) {
      try {
        const parsed = JSON.parse(rawData) as StudentProfile;
        setStudent(parsed);
      } catch {
        setStudent(null);
      }
    } else {
      setStudent(null);
    }
    setChecking(false);
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/student-logout", { method: "POST" });
    } catch (e: unknown) {
      console.error(e);
    }
    localStorage.removeItem("current_student");
    setStudent(null);
    window.location.href = "/student/login";
  };

  // Login page par koi shell ya guard na lage
  if (pathname === "/student/login") {
    return <>{children}</>;
  }

  // Session check hone tak blank/loader screen
  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
        <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
          <span className="size-4 animate-spin rounded-full border-2 border-[#0f766e] border-t-transparent" />
          Verifying Student Session...
        </div>
      </div>
    );
  }

  // AGAR LOGIN NAHI HAI: PortalShell render nahi hoga, sirf standalone card aayega
  if (!student) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] px-4 text-center">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-8 ring-rose-50/50">
            <Lock size={28} />
          </div>

          <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
            <ShieldAlert size={14} /> Authentication Required
          </span>

          <h2 className="mt-3 text-xl font-bold text-slate-900">
            You are not logged in to the Student Portal
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            Please log in with your roll number and password to access the student portal. If you are having trouble logging in, contact your school accounts office for assistance.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href="/student/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f766e] py-2.5 text-xs font-bold text-white shadow-sm shadow-[#0f766e]/30 transition hover:bg-[#115e59] active:scale-95"
            >
              <LogIn size={15} />
              Login to Student Portal
            </Link>

            <Link
              href="/"
              className="rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Back to Main Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // AGAR LOGIN HAI: PortalShell render hoga
  return (
    <StudentAuthContext.Provider value={{ student, logout: handleLogout }}>
      <PortalShell>{children}</PortalShell>
    </StudentAuthContext.Provider>
  );
}