"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, LogIn, ShieldAlert } from "lucide-react";
import { TeacherShell } from "@/components/teacher-portal/shell";


interface TeacherSession {
  id?: string;
  teacher_id?: string;
  emp_code?: string;
  empCode?: string;
  teacher_code?: string;
  full_name?: string;
  name?: string;
  teacher?: string;
  username?: string;
  [key: string]: unknown;
}

interface TeacherAuthContextType {
  teacher: TeacherSession | null;
  logout: () => void;
}

const TeacherAuthContext = createContext<TeacherAuthContextType>({
  teacher: null,
  logout: () => {},
});

export const useTeacherAuth = () => useContext(TeacherAuthContext);

export default function TeacherAuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [teacher, setTeacher] = useState<TeacherSession | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const rawData = localStorage.getItem("current_teacher");
    if (rawData) {
      try {
        setTeacher(JSON.parse(rawData));
      } catch {
        setTeacher(null);
      }
    } else {
      setTeacher(null);
    }
    setChecking(false);
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/teacher-logout", { method: "POST" });
    } catch (e) {
      console.error("[TeacherAuthGuard] Logout API error:", e);
    }
    localStorage.removeItem("current_teacher");
    setTeacher(null);
    window.location.href = "/teacher/login";
  };

  // 1. Bypass check on login page
  if (pathname === "/teacher/login") {
    return <>{children}</>;
  }

  // 2. Loading state while verifying
  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
        <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
          <span className="size-4 animate-spin rounded-full border-2 border-[#0f766e] border-t-transparent" />
          Verifying faculty session...
        </div>
      </div>
    );
  }

  // 3. Unauthenticated state
  if (!teacher) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] px-4 text-center">
        <div className="w-full max-w-md rounded-3xl border border-[#e2e8f0] bg-white p-8 shadow-sm">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-8 ring-rose-50/50">
            <Lock size={28} />
          </div>

          <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
            <ShieldAlert size={14} /> Authentication Required
          </span>

          <h2 className="mt-3 text-xl font-bold text-[#0f172a]">
            Access Restricted
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            Please sign in with your faculty credentials and two-factor authentication to access the portal workspace.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href="/teacher/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f766e] py-2.5 text-xs font-bold text-white shadow-sm shadow-[#0f766e]/30 transition hover:bg-[#115e59] active:scale-95"
            >
              <LogIn size={15} />
              Sign In to Faculty Portal
            </Link>

            <Link
              href="/"
              className="rounded-xl border border-[#e2e8f0] py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 4. Authenticated state
  return (
    <TeacherAuthContext.Provider value={{ teacher, logout: handleLogout }}>
      <TeacherShell>{children}</TeacherShell>
    </TeacherAuthContext.Provider>
  );
}