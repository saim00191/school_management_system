"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  User,
  Shield,
  Mail,
  Phone,
  MapPin,
  Lock,
  CheckCircle2,
  AlertCircle,
  Save,
  BookOpen,
  Eye,
  EyeOff,
  X,
  KeyRound,
  ArrowRight
} from "lucide-react";
import { PageHeader, Card } from "@/components/student-portal/shell";
import { supabase } from "@/lib/supabase";

export default function StudentProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Student Profile State
  const [profile, setProfile] = useState({
    id: "",
    name: "",
    fullName: "",
    avatar: "",
    rollNo: "",
    class: "",
    section: "",
    session: "",
    status: "",
    admissionDate: "",
    monthlyFee: 0,
    admissionFee: 0,
    dob: "",
    gender: "",
    religion: "",
    bloodGroup: "",
    bForm: "",
    fatherName: "",
    fatherOccupation: "",
    fatherCnic: "",
    motherName: "",
    primaryMobile: "",
    emergencyContact: "",
    email: "",
    presentAddress: "",
    permanentAddress: "",
    password: "", // Decrypted / Plain password from backend
  });

  // --- PASSWORD CHANGE MODAL STATE ---
  const [isPwdModalOpen, setIsPwdModalOpen] = useState(false);
  const [pwdStep, setPwdStep] = useState<1 | 2 | 3 | 4>(1);
  const [pwdCurrent, setPwdCurrent] = useState("");
  const [pwdOtp, setPwdOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const [pwdNew, setPwdNew] = useState("");
  const [pwdConfirm, setPwdConfirm] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState("");
  const [showPwdFields, setShowPwdFields] = useState(false);
  const [tempToken, setTempToken] = useState("");

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // --- VIEW PASSWORD MODAL STATE ---
  const [isViewAuthModalOpen, setIsViewAuthModalOpen] = useState(false);
  const [isCurrentPwdRevealed, setIsCurrentPwdRevealed] = useState(false);
  const [viewOtp, setViewOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewError, setViewError] = useState("");

  const viewInputRefs = useRef<(HTMLInputElement | null)[]>([]);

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

  // 1. Fetch Logged-in Student Record
  const fetchStudentProfile = useCallback(async () => {
    try {
      setLoading(true);
      const activeRollNo = getLoggedInRollNo();

      if (!activeRollNo) {
        setErrorMsg("Koi logged in session nahi mila. Barah-e-karam pehle login karein.");
        setLoading(false);
        return;
      }

      const { data: std, error: stdErr } = await supabase
        .from("students")
        .select("*")
        .eq("roll_no", activeRollNo)
        .maybeSingle();

      if (stdErr) throw stdErr;

      if (!std) {
        setErrorMsg("Student record database me nahi mila.");
        setLoading(false);
        return;
      }

      // Backend should provide decrypted password or we use a fallback
      const { data: cred } = await supabase
        .from("student_credentials")
        .select("password")
        .eq("student_id", std.id)
        .maybeSingle();

      setProfile({
        id: std.id,
        name: std.name || "",
        fullName: std.full_name || std.name || "",
        avatar: std.avatar || "",
        rollNo: std.roll_no || "",
        class: std.grade || "",
        section: std.section || "",
        session: std.session || std.academic_year || "2026-2027",
        status: std.status || "Active",
        admissionDate: std.admission_date || "",
        monthlyFee: Number(std.monthly_fee || 0),
        admissionFee: Number(std.admission_fee || 0),
        dob: std.dob || "",
        gender: std.gender || "",
        religion: std.religion || "Islam",
        bloodGroup: std.blood_group || "B+",
        bForm: std.b_form || "",
        fatherName: std.father_name || "",
        fatherOccupation: std.father_occupation || "",
        fatherCnic: std.father_cnic || "",
        motherName: std.mother_name || "",
        primaryMobile: std.primary_mobile || std.father_contact || "",
        emergencyContact: std.emergency_contact || "",
        email: std.email || "",
        presentAddress: std.present_address || std.address || "",
        permanentAddress: std.permanent_address || "",
        password: cred?.password || `std@${std.roll_no.toLowerCase()}`,
      });
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || "Data fetch karne me masla hua.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStudentProfile();
  }, [fetchStudentProfile]);

  // 2. Save Editable Info (Contact & Address)
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg("");
    setErrorMsg("");

    try {
      const { error: updateStdErr } = await supabase
        .from("students")
        .update({
          primary_mobile: profile.primaryMobile,
          father_contact: profile.primaryMobile,
          emergency_contact: profile.emergencyContact,
          email: profile.email,
          present_address: profile.presentAddress,
          permanent_address: profile.permanentAddress,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.id);

      if (updateStdErr) throw updateStdErr;

      setSuccessMsg("Profile aur contact details kamyabi se update hogayin!");
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || "Record update karne me nakami hoi.");
    } finally {
      setSaving(false);
    }
  };

  // --- VIEW PASSWORD AUTHENTICATOR FLOW ---
  const handleViewOtpChange = (index: number, val: string) => {
    const cleaned = val.replace(/\D/g, "");
    if (!cleaned) {
      const nextOtp = [...viewOtp];
      nextOtp[index] = "";
      setViewOtp(nextOtp);
      return;
    }
    const digit = cleaned.slice(-1);
    const nextOtp = [...viewOtp];
    nextOtp[index] = digit;
    setViewOtp(nextOtp);
    if (index < 5) viewInputRefs.current[index + 1]?.focus();
  };

  const handleViewOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !viewOtp[index] && index > 0) {
      viewInputRefs.current[index - 1]?.focus();
    }
  };

  const handleViewOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pastedData) return;
    const nextOtp = [...viewOtp];
    for (let i = 0; i < 6; i++) {
      nextOtp[i] = pastedData[i] || "";
    }
    setViewOtp(nextOtp);
    const targetIndex = Math.min(pastedData.length, 5);
    viewInputRefs.current[targetIndex]?.focus();
  };

  const handleVerifyViewOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = viewOtp.join("");
    if (code.length !== 6) return;

    setViewError("");
    setViewLoading(true);

    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: profile.rollNo, code, action: "view_password" }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Invalid authenticator code.");

      setIsCurrentPwdRevealed(true);
      setIsViewAuthModalOpen(false);
      setViewOtp(["", "", "", "", "", ""]);
    } catch (err: unknown) {
      setViewError((err as Error).message);
    } finally {
      setViewLoading(false);
    }
  };

  // --- PASSWORD CHANGE FLOW HANDLERS ---
  const closePwdModal = () => {
    setIsPwdModalOpen(false);
    setTimeout(() => {
      setPwdStep(1);
      setPwdCurrent("");
      setPwdOtp(["", "", "", "", "", ""]);
      setPwdNew("");
      setPwdConfirm("");
      setPwdError("");
    }, 300);
  };

  const handleOtpChange = (index: number, val: string) => {
    const cleaned = val.replace(/\D/g, "");
    if (!cleaned) {
      const nextOtp = [...pwdOtp];
      nextOtp[index] = "";
      setPwdOtp(nextOtp);
      return;
    }
    const digit = cleaned.slice(-1);
    const nextOtp = [...pwdOtp];
    nextOtp[index] = digit;
    setPwdOtp(nextOtp);
    if (index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !pwdOtp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pastedData) return;
    const nextOtp = [...pwdOtp];
    for (let i = 0; i < 6; i++) {
      nextOtp[i] = pastedData[i] || "";
    }
    setPwdOtp(nextOtp);
    const targetIndex = Math.min(pastedData.length, 5);
    inputRefs.current[targetIndex]?.focus();
  };

  // Step 1: Verify Current Password
  const handleVerifyCurrentPwd = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError("");
    setPwdLoading(true);

    try {
      const res = await fetch("/api/auth/student-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: profile.rollNo, password: pwdCurrent }),
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error || "Incorrect existing password.");

      if (data.requires2FA || data.tempToken) {
        setTempToken(data.tempToken);
        setPwdStep(2);
        setTimeout(() => inputRefs.current[0]?.focus(), 150);
      } else {
        setPwdStep(3);
      }
    } catch (err: unknown) {
      setPwdError((err as Error).message);
    } finally {
      setPwdLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = pwdOtp.join("");
    if (code.length !== 6) return;

    setPwdError("");
    setPwdLoading(true);

    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tempToken, code }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Invalid authenticator code.");
      
      setPwdStep(3); // Success, proceed to New Password
    } catch (err: unknown) {
      setPwdError((err as Error).message);
    } finally {
      setPwdLoading(false);
    }
  };

  // Step 3: Hash and Save New Password
  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError("");

    if (pwdNew !== pwdConfirm) {
      setPwdError("New Password and Confirm Password do not match.");
      return;
    }
    if (pwdNew.length < 6) {
      setPwdError("Password must be at least 6 characters long.");
      return;
    }

    setPwdLoading(true);

    try {
      const res = await fetch("/api/auth/student-change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: profile.rollNo, newPassword: pwdNew }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update password in database.");

      // UI state me new password set karden taakay reveal karne pe naya pass dikhay
      setProfile({ ...profile, password: pwdNew });
      setPwdStep(4); // Success screen
    } catch (err: unknown) {
      setPwdError((err as Error).message);
    } finally {
      setPwdLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-xs font-semibold text-slate-500">
        <span className="size-4 animate-spin rounded-full border-2 border-[#0f766e] border-t-transparent mr-2" />
        Loading
      </div>
    );
  }

  return (
    <div className="space-y-6 relative">
      <style jsx global>{`
        @keyframes strokeCheck {
          0% { stroke-dashoffset: 50; transform: scale(0.7); opacity: 0; }
          50% { stroke-dashoffset: 0; transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes popCircle {
          0% { transform: scale(0.3); opacity: 0; }
          70% { transform: scale(1.1); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .anim-pop {
          animation: popCircle 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        .anim-check {
          stroke-dasharray: 50;
          animation: strokeCheck 0.7s 0.25s cubic-bezier(0.65, 0, 0.45, 1) forwards;
        }
      `}</style>

      <PageHeader
        eyebrow="My Account"
        title="Student Profile"
        description="View your verified academic dossier and update your residential contacts."
      />

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-800">
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-700">
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Top Profile Summary Card */}
      <Card className="border-0 bg-gradient-to-r from-[#0f766e] to-[#115e59] text-white shadow-lg">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-white/20 ring-2 ring-white/40 shadow-inner flex items-center justify-center font-bold text-2xl text-white">
              {profile.avatar ? (
                <img
                  src={profile.avatar}
                  alt={profile.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                profile.name.charAt(0) || "S"
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold">{profile.fullName || profile.name}</h2>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold backdrop-blur-sm">
                  {profile.class} · {profile.section}
                </span>
              </div>
              <p className="mt-1 text-xs text-teal-100">
                Roll No: <b className="font-mono">{profile.rollNo}</b> · Session:{" "}
                <b>{profile.session}</b> · Status: <b>{profile.status}</b>
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-black/15 px-4 py-2 text-right backdrop-blur-sm">
            <span className="block text-[10px] uppercase font-bold tracking-wider text-teal-200">
              Admission Date
            </span>
            <span className="text-sm font-semibold">{profile.admissionDate || "—"}</span>
          </div>
        </div>
      </Card>

      <form onSubmit={handleUpdateProfile} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* SECTION 1: READ-ONLY OFFICIAL ACADEMIC INFORMATION */}
          <Card>
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <BookOpen size={18} className="text-[#0f766e]" />
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Official Academic Details (Read-Only)
                </h3>
                <p className="text-[11px] text-slate-400">
                  These records are locked and can only be altered by the school administration.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Assigned Roll No
                </span>
                <p className="font-mono font-bold text-slate-900 mt-1">{profile.rollNo}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Enrolled Class & Section
                </span>
                <p className="font-semibold text-slate-900 mt-1">
                  {profile.class} {profile.section}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Academic Session
                </span>
                <p className="font-semibold text-slate-900 mt-1">{profile.session}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Enrollment Status
                </span>
                <p className="font-bold text-emerald-700 mt-1">{profile.status}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Monthly Tuition Fee
                </span>
                <p className="font-semibold text-slate-900 mt-1">
                  PKR {profile.monthlyFee.toLocaleString()}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Registration Fee
                </span>
                <p className="font-semibold text-slate-900 mt-1">
                  PKR {profile.admissionFee.toLocaleString()}
                </p>
              </div>
            </div>
          </Card>

          {/* SECTION 2: READ-ONLY PERSONAL IDENTITY */}
          <Card>
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <User size={18} className="text-[#0f766e]" />
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Personal Identity Records (Read-Only)
                </h3>
                <p className="text-[11px] text-slate-400">
                  National identity and lineage verified from official B-Form.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  B-Form / CRC Number
                </span>
                <p className="font-mono font-bold text-slate-900 mt-1">
                  {profile.bForm || "Not Registered"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Date of Birth
                </span>
                <p className="font-semibold text-slate-900 mt-1">{profile.dob || "—"}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Father&apos;s Name
                </span>
                <p className="font-semibold text-slate-900 mt-1">{profile.fatherName || "—"}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Father&apos;s CNIC
                </span>
                <p className="font-mono font-semibold text-slate-900 mt-1">
                  {profile.fatherCnic || "—"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Gender
                </span>
                <p className="font-semibold text-slate-900 mt-1">{profile.gender}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Blood Group
                </span>
                <p className="font-semibold text-slate-900 mt-1">{profile.bloodGroup}</p>
              </div>
            </div>
          </Card>
        </div>

        {/* SECTION 3: EDITABLE CONTACT, RESIDENCE & CREDENTIALS */}
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-[#0f766e]" />
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Editable Contact & Security Settings
                </h3>
                <p className="text-[11px] text-slate-400">
                  You can update your residential address, alert numbers, and change your password.
                </p>
              </div>
            </div>
            <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-[#0f766e]">
              Editable Fields
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Primary Mobile (SMS / WhatsApp)
              </label>
              <div className="relative">
                <Phone size={14} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  required
                  value={profile.primaryMobile}
                  onChange={(e) => setProfile({ ...profile, primaryMobile: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                  placeholder="+92 300 1234567"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Emergency Contact Number
              </label>
              <div className="relative">
                <Phone size={14} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  required
                  value={profile.emergencyContact}
                  onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                  placeholder="+92 321 9876543"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Registered Email Address
              </label>
              <div className="relative">
                <Mail size={14} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                  placeholder="student@example.com"
                />
              </div>
            </div>

            {/* PASSWORD VIEW / CHANGE FIELD */}
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Portal Password & Security
              </label>
              <div className="flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs">
                <div className="flex items-center gap-2 text-slate-500">
                  <Lock size={14} className="shrink-0" />
                  <span className="font-mono text-lg leading-none tracking-widest mt-1">
                    {isCurrentPwdRevealed ? profile.password : "••••••••"}
                  </span>
                  <button
                    type="button"
                    title={isCurrentPwdRevealed ? "Hide Password" : "View Password (Requires 2FA)"}
                    onClick={() => {
                      if (isCurrentPwdRevealed) {
                        setIsCurrentPwdRevealed(false);
                      } else {
                        setIsViewAuthModalOpen(true);
                        setTimeout(() => viewInputRefs.current[0]?.focus(), 150);
                      }
                    }}
                    className="ml-1 text-slate-400 hover:text-[#0f766e] transition-colors"
                  >
                    {isCurrentPwdRevealed ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPwdModalOpen(true)}
                  className="text-xs font-bold text-[#0f766e] hover:underline"
                >
                  Change Password
                </button>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Present Residential Address
              </label>
              <textarea
                rows={2}
                required
                value={profile.presentAddress}
                onChange={(e) => setProfile({ ...profile, presentAddress: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                placeholder="House / Flat No, Street, Sector, City"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Permanent Address
              </label>
              <textarea
                rows={2}
                value={profile.permanentAddress}
                onChange={(e) => setProfile({ ...profile, permanentAddress: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                placeholder="Permanent residence location"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f766e] px-6 py-2.5 text-xs font-bold text-white shadow-sm shadow-[#0f766e]/30 transition hover:bg-[#115e59] active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <Save size={15} />
              <span>{saving ? "Saving Changes..." : "Save Updated Details"}</span>
            </button>
          </div>
        </Card>
      </form>

      {/* --- VIEW PASSWORD 2FA MODAL --- */}
      {isViewAuthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl relative">
            <button
              onClick={() => {
                setIsViewAuthModalOpen(false);
                setViewOtp(["", "", "", "", "", ""]);
                setViewError("");
              }}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700 bg-slate-50 p-1 rounded-full"
            >
              <X size={18} />
            </button>

            {viewError && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700 mt-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{viewError}</span>
              </div>
            )}

            <form onSubmit={handleVerifyViewOtp}>
              <div className="text-center mb-6 mt-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[#0f766e] mb-3">
                  <Shield size={24} />
                </div>
                <h3 className="text-lg font-bold text-slate-800">Security Check</h3>
                <p className="text-xs text-slate-500 mt-1">Enter your 6-digit Authenticator code to view your password.</p>
              </div>

              <div className="flex justify-center gap-2 mb-6">
                {viewOtp.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => { viewInputRefs.current[idx] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleViewOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleViewOtpKeyDown(idx, e)}
                    onPaste={handleViewOtpPaste}
                    className="w-11 h-13 text-center text-2xl font-bold font-mono rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:border-[#0f766e] outline-none transition-all focus:scale-105"
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={viewLoading || viewOtp.some((d) => d === "")}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0f766e] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#115e59] active:scale-95 disabled:opacity-50 transition"
              >
                {viewLoading ? "Checking..." : "Verify & View"} <ArrowRight size={16} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- CHANGE PASSWORD MULTI-STEP MODAL --- */}
      {isPwdModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl relative">
            <button
              onClick={closePwdModal}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700 bg-slate-50 p-1 rounded-full"
            >
              <X size={18} />
            </button>

            {/* ERROR ALERT */}
            {pwdError && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700 mt-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{pwdError}</span>
              </div>
            )}

            {/* STEP 1: VERIFY EXISTING PASSWORD */}
            {pwdStep === 1 && (
              <form onSubmit={handleVerifyCurrentPwd}>
                <div className="text-center mb-6 mt-4">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[#0f766e] mb-3">
                    <KeyRound size={24} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">Verify Identity</h3>
                  <p className="text-xs text-slate-500 mt-1">Enter your current portal password to proceed.</p>
                </div>

                <div className="relative mb-5">
                  <Lock size={16} className="absolute left-3 top-3 text-slate-400" />
                  <input
                    type={showPwdFields ? "text" : "password"}
                    required
                    value={pwdCurrent}
                    onChange={(e) => setPwdCurrent(e.target.value)}
                    placeholder="Current Password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-9 pr-9 text-sm text-slate-800 outline-none focus:bg-white focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwdFields(!showPwdFields)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPwdFields ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={pwdLoading || !pwdCurrent}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0f766e] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#115e59] active:scale-95 disabled:opacity-50 transition"
                >
                  {pwdLoading ? "Verifying..." : "Verify & Continue"} <ArrowRight size={16} />
                </button>
              </form>
            )}

            {/* STEP 2: VERIFY 2FA AUTHENTICATOR CODE */}
            {pwdStep === 2 && (
              <form onSubmit={handleVerifyOtp}>
                <div className="text-center mb-6 mt-4">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[#0f766e] mb-3">
                    <Shield size={24} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">Authenticator Code</h3>
                  <p className="text-xs text-slate-500 mt-1">Enter the 6-digit code from your Authenticator app.</p>
                </div>

                <div className="flex justify-center gap-2 mb-6">
                  {pwdOtp.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => { inputRefs.current[idx] = el; }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      className="w-11 h-13 text-center text-2xl font-bold font-mono rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:border-[#0f766e] outline-none transition-all focus:scale-105"
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={pwdLoading || pwdOtp.some((d) => d === "")}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0f766e] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#115e59] active:scale-95 disabled:opacity-50 transition"
                >
                  {pwdLoading ? "Checking..." : "Verify Code"} <ArrowRight size={16} />
                </button>
              </form>
            )}

            {/* STEP 3: ENTER NEW PASSWORD */}
            {pwdStep === 3 && (
              <form onSubmit={handleSaveNewPassword}>
                <div className="text-center mb-6 mt-2">
                  <h3 className="text-lg font-bold text-slate-800">Set New Password</h3>
                  <p className="text-[11px] text-slate-500 mt-1">Make sure it's at least 6 characters long.</p>
                </div>

                <div className="space-y-4 mb-6">
                  <div className="relative">
                    <Lock size={16} className="absolute left-3 top-3 text-slate-400" />
                    <input
                      type={showPwdFields ? "text" : "password"}
                      required
                      value={pwdNew}
                      onChange={(e) => setPwdNew(e.target.value)}
                      placeholder="New Password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-9 pr-9 text-sm text-slate-800 outline-none focus:bg-white focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                    />
                  </div>
                  <div className="relative">
                    <CheckCircle2 size={16} className="absolute left-3 top-3 text-slate-400" />
                    <input
                      type={showPwdFields ? "text" : "password"}
                      required
                      value={pwdConfirm}
                      onChange={(e) => setPwdConfirm(e.target.value)}
                      placeholder="Confirm New Password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-9 pr-9 text-sm text-slate-800 outline-none focus:bg-white focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={pwdLoading || !pwdNew || !pwdConfirm}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95 disabled:opacity-50 transition"
                >
                  {pwdLoading ? "Saving..." : "Update Password"} <Save size={16} />
                </button>
              </form>
            )}

            {/* STEP 4: SUCCESS ANIMATION */}
            {pwdStep === 4 && (
              <div className="anim-pop flex flex-col items-center justify-center py-6 text-center">
                <div className="relative w-20 h-20 mb-4">
                  <svg className="w-full h-full" viewBox="0 0 100 100" fill="none">
                    <circle cx="50" cy="50" r="45" className="stroke-emerald-100" strokeWidth="8" />
                    <circle cx="50" cy="50" r="45" className="stroke-emerald-600" strokeWidth="8" strokeLinecap="round" />
                    <path d="M 30 52 L 44 66 L 70 38" fill="transparent" stroke="#059669" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" className="anim-check" />
                  </svg>
                </div>
                <h3 className="text-xl font-extrabold text-slate-800">Success!</h3>
                <p className="text-xs font-medium text-slate-500 mt-1 mb-5">
                  Your portal password has been changed securely.
                </p>
                <button
                  onClick={closePwdModal}
                  className="w-full rounded-xl bg-slate-800 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-900 active:scale-95 transition"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}