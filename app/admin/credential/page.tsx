"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Check,
  Lock,
  Search,
  AlertCircle,
  Loader2,
  GraduationCap,
  Users,
} from "lucide-react";

interface TeacherCred {
  id: string;
  username: string;
  fullName: string;
  empCode: string;
  phone: string;
  department: string;
  realPassword: string;
  twoFactorStatus: string;
}

interface StudentCred {
  id: string;
  studentId: string;
  username: string;
  password: string;
  isActive: boolean;
  twoFactorEnabled: boolean;
  createdAt: string;
}

export default function CredentialsManager() {
  const [adminKey, setAdminKey] = useState("");
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  const [teachers, setTeachers] = useState<TeacherCred[]>([]);
  const [students, setStudents] = useState<StudentCred[]>([]);
  
  const [activeTab, setActiveTab] = useState<"teachers" | "students">("teachers");
  const [teacherSearch, setTeacherSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 1. Master Key Submit karke dono lists fetch karna
  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminKey.trim()) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/admin/teachers-credentials-list", {
        method: "GET",
        headers: {
          "x-admin-key": adminKey.trim(),
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Invalid Admin Master Key");
      }

      setTeachers(data.teachers || []);
      setStudents(data.students || []);
      setIsUnlocked(true);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to authenticate master key.");
    } finally {
      setLoading(false);
    }
  };

  // 2. Individual Password Show / Hide Toggle
  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // 3. Password Copy Handler
  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // 4. Filters
  const filteredTeachers = teachers.filter(
    (t) =>
      t.fullName.toLowerCase().includes(teacherSearch.toLowerCase()) ||
      t.empCode.toLowerCase().includes(teacherSearch.toLowerCase()) ||
      t.username.toLowerCase().includes(teacherSearch.toLowerCase())
  );

  const filteredStudents = students.filter(
    (s) =>
      s.username.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.studentId.toLowerCase().includes(studentSearch.toLowerCase())
  );

  return (
    <div className="w-full space-y-6">
      {/* CASE 1: LOCKED STATE (Master Key Prompt) */}
      {!isUnlocked ? (
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <Lock size={28} />
          </div>

          <h3 className="mt-4 text-xl font-bold text-slate-900">
            System Credentials Vault
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Enter the Admin Master Key to decrypt and view teacher & student portal credentials.
          </p>

          <form onSubmit={handleUnlock} className="mt-6 space-y-4">
            <div className="relative text-left">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Admin Master Secret Key
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <KeyRound size={16} />
                </span>
                <input
                  type="password"
                  required
                  placeholder="Enter master key..."
                  value={adminKey}
                  onChange={(e) => setAdminKey(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700 font-mono transition"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 text-left font-medium">
                <AlertCircle size={15} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !adminKey.trim()}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-sm transition active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Decrypting Vault...</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={16} />
                  <span>Authorize & View Credentials</span>
                </>
              )}
            </button>
          </form>
        </div>
      ) : (
        /* CASE 2: UNLOCKED STATE (Tabs & Tables) */
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">
                  School Credentials Vault
                </h3>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                  Vault Unlocked
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Managing {teachers.length} faculty members and {students.length} students.
              </p>
            </div>

            <button
              onClick={() => {
                setIsUnlocked(false);
                setAdminKey("");
                setTeachers([]);
                setStudents([]);
              }}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Lock Vault
            </button>
          </div>

          {/* TABS SWITCHER */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <button
              onClick={() => setActiveTab("teachers")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "teachers"
                  ? "bg-teal-50 text-teal-800 border border-teal-200"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Users size={15} />
              <span>Teachers ({teachers.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("students")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "students"
                  ? "bg-teal-50 text-teal-800 border border-teal-200"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <GraduationCap size={15} />
              <span>Students ({students.length})</span>
            </button>
          </div>

          {/* SEARCH BAR PER TAB */}
          <div className="flex items-center justify-between">
            <div className="relative w-72">
              <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder={activeTab === "teachers" ? "Search teacher name or code..." : "Search student ID or username..."}
                value={activeTab === "teachers" ? teacherSearch : studentSearch}
                onChange={(e) => (activeTab === "teachers" ? setTeacherSearch(e.target.value) : setStudentSearch(e.target.value))}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          {/* TEACHERS TABLE */}
          {activeTab === "teachers" && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Faculty Member</th>
                    <th className="py-3 px-4">Employee Code</th>
                    <th className="py-3 px-4">Username</th>
                    <th className="py-3 px-4">Portal Password</th>
                    <th className="py-3 px-4">2FA Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTeachers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400 italic">
                        No teachers found.
                      </td>
                    </tr>
                  ) : (
                    filteredTeachers.map((t) => {
                      const isVisible = revealedIds[t.id];
                      const isCopied = copiedId === t.id;

                      return (
                        <tr key={t.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3.5 px-4 font-semibold text-slate-800">{t.fullName}</td>
                          <td className="py-3.5 px-4 font-mono font-medium text-slate-600">{t.empCode}</td>
                          <td className="py-3.5 px-4 font-mono text-teal-700">{t.username}</td>
                          <td className="py-3.5 px-4">
                            <div className="inline-flex items-center gap-2 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 font-mono">
                              <span className="text-xs">{isVisible ? t.realPassword : "••••••••••••"}</span>
                              <button
                                type="button"
                                onClick={() => toggleReveal(t.id)}
                                className="text-slate-400 hover:text-slate-700 transition cursor-pointer"
                              >
                                {isVisible ? <EyeOff size={13} /> : <Eye size={13} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopy(t.id, t.realPassword)}
                                className="text-slate-400 hover:text-teal-700 transition cursor-pointer"
                              >
                                {isCopied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${t.twoFactorStatus === "Active" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-700 border border-amber-200"}`}>
                              {t.twoFactorStatus}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* STUDENTS TABLE */}
          {activeTab === "students" && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Student ID</th>
                    <th className="py-3 px-4">Username</th>
                    <th className="py-3 px-4">Portal Password</th>
                    <th className="py-3 px-4">Account Status</th>
                    <th className="py-3 px-4">2FA Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400 italic">
                        No students found.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const isVisible = revealedIds[s.id];
                      const isCopied = copiedId === s.id;

                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3.5 px-4 font-mono font-medium text-slate-700">{s.studentId}</td>
                          <td className="py-3.5 px-4 font-mono text-teal-700">{s.username}</td>
                          <td className="py-3.5 px-4">
                            <div className="inline-flex items-center gap-2 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 font-mono">
                              <span className="text-xs">{isVisible ? s.password : "••••••••••••"}</span>
                              <button
                                type="button"
                                onClick={() => toggleReveal(s.id)}
                                className="text-slate-400 hover:text-slate-700 transition cursor-pointer"
                              >
                                {isVisible ? <EyeOff size={13} /> : <Eye size={13} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopy(s.id, s.password)}
                                className="text-slate-400 hover:text-teal-700 transition cursor-pointer"
                              >
                                {isCopied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${s.isActive ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200"}`}>
                              {s.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${s.twoFactorEnabled ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-600 border border-slate-200"}`}>
                              {s.twoFactorEnabled ? "Enabled" : "Disabled"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}