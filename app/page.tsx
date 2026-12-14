import Link from "next/link";
import { GraduationCap, Users, ShieldCheck, ArrowRight, School } from "lucide-react";
import InstallAppButton from "@/components/InstallAppButton";

export default function PortalGateway() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 p-6">
      {/* Background Decorative Blobs */}
      <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-100/50 blur-3xl w-[800px] h-[600px] opacity-60 pointer-events-none" />
      
      {/* Header Section */}
      <div className="relative z-10 text-center mb-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-700 to-teal-900 text-white shadow-lg shadow-teal-900/20">
          <School size={32} />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Welcome to the Campus Portal
        </h1>
        <p className="mt-3 text-sm text-slate-500 max-w-md mx-auto">
          Please select your authorized role below to securely access your personalized dashboard and tools.
        </p>
      </div>

      {/* Role Selection Grid */}
      <div className="relative z-10 grid w-full max-w-4xl grid-cols-1 gap-6 sm:grid-cols-3">
        
        {/* 1. Student Card */}
        <Link 
          href="/student" 
          className="group relative flex flex-col items-center justify-center gap-4 rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-teal-900/10 hover:ring-2 hover:ring-teal-600 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-100"
        >
          <div className="flex size-20 items-center justify-center rounded-full bg-teal-50 text-teal-600 transition-colors group-hover:bg-teal-600 group-hover:text-white">
            <GraduationCap size={36} className="stroke-[1.5]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">Student</h2>
            <p className="mt-2 text-xs text-slate-500 line-clamp-2">
              Access your timetable, attendance, fee challans, and report cards.
            </p>
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs font-bold text-teal-600 opacity-0 transition-all group-hover:opacity-100">
            Proceed to Login <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
          </div>
        </Link>

        {/* 2. Teacher Card */}
        <Link 
          href="/teacher" 
          className="group relative flex flex-col items-center justify-center gap-4 rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-amber-900/10 hover:ring-2 hover:ring-amber-500 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-200"
        >
          <div className="flex size-20 items-center justify-center rounded-full bg-amber-50 text-amber-600 transition-colors group-hover:bg-amber-500 group-hover:text-white">
            <Users size={36} className="stroke-[1.5]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">Teacher</h2>
            <p className="mt-2 text-xs text-slate-500 line-clamp-2">
              Manage class schedules, mark attendance, and grade assignments.
            </p>
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs font-bold text-amber-600 opacity-0 transition-all group-hover:opacity-100">
            Proceed to Login <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
          </div>
        </Link>

        {/* 3. Admin Card */}
        <Link 
          href="/admin" 
          className="group relative flex flex-col items-center justify-center gap-4 rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-indigo-900/10 hover:ring-2 hover:ring-indigo-600 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-300"
        >
          <div className="flex size-20 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
            <ShieldCheck size={36} className="stroke-[1.5]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">Administration</h2>
            <p className="mt-2 text-xs text-slate-500 line-clamp-2">
              System configuration, fee ledger, admissions, and staff management.
            </p>
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs font-bold text-indigo-600 opacity-0 transition-all group-hover:opacity-100">
            Proceed to Login <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
          </div>
        </Link>

      </div>

      {/* PWA Install Button */}
      <div className="relative z-10">
        <InstallAppButton />
      </div>

    </div>
  );
}