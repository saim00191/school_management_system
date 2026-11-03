"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Lock,
  User,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  KeyRound,
  QrCode,
  ArrowLeft,
  Copy,
  Check,
  CheckCircle2,
  XCircle,
  Loader2,
} from "lucide-react";

interface StudentRecord {
  id?: string;
  full_name?: string;
  name?: string;
  roll_no?: string;
  rollNumber?: string;
  grade?: number | string;
  section?: string;
  [key: string]: unknown;
}
export default function StudentLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Flow State: 'login' | 'setup_2fa' | 'verify_2fa'
  const [stage, setStage] = useState<"login" | "setup_2fa" | "verify_2fa">("login");

  // Setup Specific State
  const [qrCodeData, setQrCodeData] = useState<string>("");
  const [manualKey, setManualKey] = useState<string>("");
  const [copied, setCopied] = useState(false);

  // Verification State
  const [tempToken, setTempToken] = useState("");
  const [pendingStudent, setPendingStudent] = useState<StudentRecord | null>(null);

  // 6 Separate OTP Boxes State
  const [otp, setOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Feedback Modal State: 'idle' | 'success' | 'error'
  const [modalStatus, setModalStatus] = useState<"idle" | "success" | "error">("idle");
  const [modalMessage, setModalMessage] = useState("");

  // Auto focus first input when entering OTP screen
  useEffect(() => {
    if (stage === "setup_2fa" || stage === "verify_2fa") {
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 100);
    }
  }, [stage]);

  // Handle individual digit input and auto-advance
  const handleOtpChange = (index: number, val: string) => {
    const cleaned = val.replace(/\D/g, "");
    if (!cleaned) {
      const nextOtp = [...otp];
      nextOtp[index] = "";
      setOtp(nextOtp);
      return;
    }

    // Handle single digit
    const digit = cleaned.slice(-1);
    const nextOtp = [...otp];
    nextOtp[index] = digit;
    setOtp(nextOtp);

    // Auto forward focus
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  // Handle Backspace navigation
  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  // Handle Paste event across all 6 boxes
  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pastedData) return;

    const nextOtp = [...otp];
    for (let i = 0; i < 6; i++) {
      nextOtp[i] = pastedData[i] || "";
    }
    setOtp(nextOtp);

    const targetFocusIndex = Math.min(pastedData.length, 5);
    inputRefs.current[targetFocusIndex]?.focus();
  };

  // 1. Handle Username & Password Submission
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/student-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");

      if (data.requiresSetup) {
        setPendingStudent(data.student);
        await initSetup(data.username);
        return;
      }

      if (data.requires2FA) {
        setPendingStudent(data.student);
        setTempToken(data.tempToken);
        setStage("verify_2fa");
        return;
      }

      if (data.student) {
        localStorage.setItem("current_student", JSON.stringify(data.student));
      }
      setModalStatus("success");
      setModalMessage("Login Successful! Redirecting...");
      setTimeout(() => {
        router.push("/student/fees");
      }, 1200);
    } catch (err: unknown) {
      setErrorMessage((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // 2. Fetch QR Code for First-Time Setup
  const initSetup = async (userToSetup: string) => {
    try {
      const res = await fetch("/api/auth/2fa/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: userToSetup }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Setup initialization failed");

      setQrCodeData(data.qrCode);
      setManualKey(data.manualKey);
      setStage("setup_2fa");
    } catch (err: unknown) {
      setErrorMessage((err as Error).message);
    }
  };

  // 3. Confirm First-Time Setup
  const handleConfirmSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullCode = otp.join("");
    if (fullCode.length !== 6) return;

    setErrorMessage("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/2fa/confirm-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), code: fullCode }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Setup verification failed");

      if (pendingStudent) {
        localStorage.setItem("current_student", JSON.stringify(pendingStudent));
      }

      setModalStatus("success");
      setModalMessage("2FA Activated & Logged In!");
      setTimeout(() => {
        router.push("/student/fees");
      }, 1200);
    } catch (err: unknown) {
      setModalStatus("error");
      setModalMessage((err as Error).message || "Invalid Code");
      setTimeout(() => {
        setModalStatus("idle");
        setOtp(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus();
      }, 1600);
    } finally {
      setLoading(false);
    }
  };

  // 4. Verify 2FA Code (Returning User after 2 mins)
  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullCode = otp.join("");
    if (fullCode.length !== 6) return;

    setErrorMessage("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tempToken, code: fullCode }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");

      if (data.student || pendingStudent) {
        localStorage.setItem(
          "current_student",
          JSON.stringify(data.student || pendingStudent)
        );
      }

      setModalStatus("success");
      setModalMessage("Login Successful! Redirecting...");
      setTimeout(() => {
        router.push("/student/fees");
      }, 1200);
    } catch (err: unknown) {
      setModalStatus("error");
      setModalMessage((err as Error).message || "Invalid Code");
      setTimeout(() => {
        setModalStatus("idle");
        setOtp(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus();
      }, 1600);
    } finally {
      setLoading(false);
    }
  };

  const copySecret = () => {
    navigator.clipboard.writeText(manualKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isOtpComplete = otp.every((digit) => digit.trim() !== "");

  return (
    <div className="relative min-h-screen bg-slate-50 flex flex-col justify-center py-10 sm:px-6 lg:px-8">
      {/* STATUS OVERLAY MODAL (SUCCESS & ERROR ANIMATIONS) */}
      {modalStatus !== "idle" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm transition-all duration-300">
          <div
            className={`w-[90%] max-w-sm rounded-3xl bg-white p-6 shadow-2xl text-center transform transition-all duration-300 animate-in fade-in zoom-in-95 ${
              modalStatus === "error" ? "border-2 border-rose-300" : "border-2 border-emerald-300"
            }`}
          >
            {modalStatus === "success" ? (
              <div className="flex flex-col items-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 animate-bounce">
                  <CheckCircle2 size={48} className="stroke-[2.5]" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-slate-800">Login Successful!</h3>
                <p className="mt-1 text-xs text-slate-500">{modalMessage}</p>
                <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-emerald-600">
                  <Loader2 size={16} className="animate-spin" />
                  <span>Opening student dashboard...</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-rose-100 text-rose-600 animate-pulse">
                  <XCircle size={48} className="stroke-[2.5]" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-slate-800">Invalid Code!</h3>
                <p className="mt-1 text-xs text-rose-600">{modalMessage}</p>
                <span className="mt-4 text-[11px] text-slate-400">Please try again...</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* HEADER LOGO */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0f766e] text-white shadow-md shadow-[#0f766e]/30 font-bold text-2xl">
          S
        </div>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          Student & Parent Portal
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {stage === "setup_2fa"
            ? "Connect your Google Authenticator app for account security"
            : stage === "verify_2fa"
            ? "Two-Step Verification: Enter the 6-digit code"
            : "Sign in using your assigned Roll Number / Username and password"}
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200/80 rounded-3xl sm:px-10">
          {errorMessage && (
            <div className="mb-5 flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-semibold text-rose-700">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* VIEW 1: NORMAL LOGIN (USERNAME & PASSWORD) */}
          {stage === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Roll Number / Username
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User size={16} />
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. g-1048 or std-4012"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e] transition font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Portal Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock size={16} />
                  </span>
                  <input
                    type="password"
                    required
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e] transition"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-teal-50/70 border border-teal-100 p-3 text-[11px] text-teal-900 flex items-start gap-2">
                <ShieldCheck size={16} className="shrink-0 text-[#0f766e] mt-0.5" />
                <span>
                  Default credentials format: Username is your <b>Roll Number</b>, Password is{" "}
                  <b>std@rollnumber</b>.
                </span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-bold shadow-sm shadow-[#0f766e]/25 transition active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                <span>{loading ? "Checking..." : "Sign In to Portal"}</span>
                <ArrowRight size={16} />
              </button>
            </form>
          )}

          {/* VIEW 2: FIRST-TIME SETUP (QR CODE & 6 OTP BOXES) */}
          {stage === "setup_2fa" && (
            <form onSubmit={handleConfirmSetup} className="space-y-4">
              <div className="text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 text-[#0f766e] mb-2">
                  <QrCode size={22} />
                </div>
                <h3 className="text-sm font-bold text-slate-800">
                  Setup Google Authenticator
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  1. Open <b>Google Authenticator</b> on your phone.<br />
                  2. Tap <b>+</b> and select <b>Scan a QR code</b>.
                </p>
              </div>

              {qrCodeData && (
                <div className="flex flex-col items-center justify-center p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  <Image
                    src={qrCodeData}
                    alt="Authenticator QR Code"
                    width={150}
                    height={150}
                    className="rounded-xl shadow-sm"
                  />
                  <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-500 font-mono bg-white px-2.5 py-1 rounded-lg border border-slate-200 max-w-full">
                    <span className="truncate">{manualKey}</span>
                    <button
                      type="button"
                      onClick={copySecret}
                      className="text-[#0f766e] hover:opacity-80"
                      title="Copy Key"
                    >
                      {copied ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-center text-xs font-bold text-slate-700 mb-2">
                  Enter 6-digit code to activate
                </label>
                {/* 6 OTP BOXES */}
                <div className="flex justify-center gap-2 sm:gap-2.5">
                  {otp.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      onPaste={handlePaste}
                      className="w-10 h-12 sm:w-11 sm:h-13 text-center text-xl font-bold font-mono rounded-xl border border-slate-300 bg-slate-50 text-slate-900 shadow-sm transition-all duration-150 focus:bg-white focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20 focus:scale-105 outline-none"
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !isOtpComplete}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-bold shadow-sm shadow-[#0f766e]/25 transition active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                <span>{loading ? "Activating..." : "Confirm & Enter Portal"}</span>
                <ArrowRight size={16} />
              </button>
            </form>
          )}

          {/* VIEW 3: RETURNING 2FA VERIFY (AFTER 2 MINS) */}
          {stage === "verify_2fa" && (
            <form onSubmit={handleVerify2FA} className="space-y-5">
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[#0f766e] mb-2 shadow-sm">
                  <KeyRound size={24} />
                </div>
                <h3 className="text-base font-bold text-slate-800">
                  Security Code Required
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Enter the 6-digit code currently visible in your Authenticator app.
                </p>
              </div>

              {/* 6 OTP BOXES WITH SMOOTH ANIMATION */}
              <div className="flex justify-center gap-2 sm:gap-2.5 my-2">
                {otp.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    onPaste={handlePaste}
                    className="w-11 h-13 sm:w-12 sm:h-14 text-center text-2xl font-bold font-mono rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-900 shadow-sm transition-all duration-200 focus:bg-white focus:border-[#0f766e] focus:ring-4 focus:ring-[#0f766e]/15 focus:scale-105 outline-none"
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={loading || !isOtpComplete}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-bold shadow-sm shadow-[#0f766e]/25 transition active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                <span>{loading ? "Verifying..." : "Verify & Sign In"}</span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setStage("login");
                  setOtp(["", "", "", "", "", ""]);
                  setErrorMessage("");
                }}
                className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 py-1 transition cursor-pointer"
              >
                <ArrowLeft size={14} /> Back to Password
              </button>
            </form>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-400">
              Lost phone or need 2FA reset? Contact school administration counter.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}