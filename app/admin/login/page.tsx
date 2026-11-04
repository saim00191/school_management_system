"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

export default function AdminLoginPage() {
  const router = useRouter();
  
  // UI States
  const [step, setStep] = useState<"login" | "setup-2fa" | "verify-2fa">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Input Data
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  
  // 6-Box OTP State
  const [otp, setOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // 2FA Setup Data
  const [qrCodeUrl, setQrCodeUrl] = useState("");
  const [manualKey, setManualKey] = useState("");

  // ==================================================================
  // OTP HANDLERS (6-Box Logic)
  // ==================================================================
  const handleOtpChange = (index: number, value: string) => {
    if (isNaN(Number(value))) return; 
    
    const newOtp = [...otp];
    newOtp[index] = value.substring(value.length - 1); 
    setOtp(newOtp);

    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pastedData) return;

    const newOtp = [...otp];
    for (let i = 0; i < pastedData.length; i++) {
      newOtp[i] = pastedData[i];
    }
    setOtp(newOtp);
    
    const focusIndex = pastedData.length < 6 ? pastedData.length : 5;
    otpRefs.current[focusIndex]?.focus();
  };

  const currentOtpString = otp.join("");

  // ==================================================================
  // STEP 1: Verify Credentials (Custom Backend)
  // ==================================================================
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      
      const data = await response.json();

      if (!response.ok) {
         throw new Error(data.error || "Invalid username or password.");
      }

      if (data.requiresSetup) {
        await generate2FASecret();
      } else {
        setStep("verify-2fa");
      }
    } catch (err: unknown) {
      console.error("[Client] Login Error:", (err as Error).message);
      setError((err as Error).message || "Failed to connect to server.");
    } finally {
      setLoading(false);
    }
  };

  // ==================================================================
  // STEP 2: Generate 2FA Secret & QR Code
  // ==================================================================
  const generate2FASecret = async () => {
    try {
      const response = await fetch("/api/admin/auth/admin-generate-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Failed to generate QR Code");

      setQrCodeUrl(data.qrCode);
      setManualKey(data.manualKey);
      setStep("setup-2fa");
    } catch (err: unknown) {
      console.error("[Client] Generate 2FA Error:", (err as Error).message);
      setError("Failed to initialize 2FA setup. " + (err as Error).message);
    }
  };

  // ==================================================================
  // STEP 3: Verify OTP (Setup or Standard)
  // ==================================================================
  // ==================================================================
  // STEP 3: Verify OTP (Setup or Standard)
  // ==================================================================
  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentOtpString.length !== 6) return;

    setLoading(true);
    setError("");

    try {
      // YEH ROUTE KA NAAM THEEK HONA ZAROORI HAI 
      const response = await fetch("/api/admin/auth/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
            username, 
            token: currentOtpString,
            isSetupPhase: step === "setup-2fa" 
        }),
      });

      const data = await response.json();

      if (!response.ok) {
         setOtp(["", "", "", "", "", ""]);
         otpRefs.current[0]?.focus();
         throw new Error(data.error || "Invalid Authenticator Code");
      }

      if (data.success) {
         router.push("/admin/settings"); 
      }
    } catch (err: unknown) {
      console.error("[Client] Verify 2FA Error:", (err as Error).message);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in duration-500">
        
        <div className="bg-teal-800 p-8 text-center relative overflow-hidden">
           <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white via-transparent to-transparent"/>
           <h1 className="text-3xl font-black text-white tracking-widest relative z-10">SAKURA SMS</h1>
           <p className="text-teal-200 text-sm font-semibold mt-2 tracking-wide relative z-10">Secure Admin Portal</p>
        </div>

        <div className="p-8">
            {error && (
                <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-start gap-3 animate-in slide-in-from-top-2">
                    <span className="text-lg">⚠️</span> 
                    <span className="leading-relaxed">{error}</span>
                </div>
            )}

            {/* STEP 1: LOGIN FORM */}
            {step === "login" && (
                <form onSubmit={handleLoginSubmit} className="space-y-5 animate-in slide-in-from-bottom-4 duration-500">
                    <h2 className="text-xl font-extrabold text-slate-800 text-center mb-6">Account Login</h2>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Username</label>
                        <input 
                            type="text" 
                            required 
                            value={username}
                            onChange={(e)=>setUsername(e.target.value)}
                            className="w-full h-12 px-4 rounded-xl border-2 border-slate-200 bg-slate-50 focus:bg-white focus:border-teal-600 transition outline-none font-bold text-slate-800 shadow-sm"
                            placeholder="e.g. admin"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Password</label>
                        <input 
                            type="password" 
                            required 
                            value={password}
                            onChange={(e)=>setPassword(e.target.value)}
                            className="w-full h-12 px-4 rounded-xl border-2 border-slate-200 bg-slate-50 focus:bg-white focus:border-teal-600 transition outline-none font-bold text-slate-800 shadow-sm"
                            placeholder="••••••••"
                        />
                    </div>
                    <button type="submit" disabled={loading} className="w-full h-12 rounded-xl bg-teal-700 text-white font-bold tracking-wide hover:bg-teal-800 hover:shadow-lg transition-all disabled:opacity-70 mt-4 flex items-center justify-center">
                        {loading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"/> : "Authenticate"}
                    </button>
                </form>
            )}

            {/* STEP 2: SETUP 2FA FORM */}
            {step === "setup-2fa" && (
                <form onSubmit={handleVerify2FA} className="space-y-6 text-center animate-in slide-in-from-right-8 duration-500">
                    <div className="mx-auto w-12 h-12 bg-slate-100 text-slate-700 rounded-full flex items-center justify-center text-2xl mb-2 shadow-sm border border-slate-200">📱</div>
                    <div>
                      <h2 className="text-xl font-extrabold text-slate-800">Setup Authenticator</h2>
                      <p className="text-xs text-slate-500 font-semibold mt-1 px-4">Scan this QR code using Google Authenticator or Authy.</p>
                    </div>
                    
                    <div className="flex justify-center my-6">
                        {qrCodeUrl ? (
                            <div className="p-3 bg-white border-2 border-slate-200 rounded-2xl shadow-md inline-block transform hover:scale-105 transition duration-300">
                                <Image src={qrCodeUrl} alt="2FA QR Code" width={180} height={180} className="rounded-lg" />
                            </div>
                        ) : (
                            <div className="w-[180px] h-[180px] bg-slate-50 rounded-2xl flex items-center justify-center animate-pulse border-2 border-dashed border-slate-300">
                                <span className="text-xs font-bold text-slate-400">Generating Code...</span>
                            </div>
                        )}
                    </div>
                    {manualKey && <p className="text-[10px] text-slate-400 font-mono font-bold bg-slate-50 py-1.5 rounded-lg border border-slate-100 mx-8">Key: {manualKey}</p>}

                    <div className="pt-4 border-t border-slate-100">
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-3">Enter 6-Digit Code</label>
                        <div className="flex justify-center gap-2 mb-4" onPaste={handleOtpPaste}>
                          {otp.map((digit, index) => (
                            <input key={index} type="text" maxLength={1} value={digit} ref={(el) => { otpRefs.current[index] = el; }} onChange={(e) => handleOtpChange(index, e.target.value)} onKeyDown={(e) => handleOtpKeyDown(index, e)} className="w-12 h-14 text-center text-2xl font-bold font-mono rounded-xl border-2 border-slate-200 bg-slate-50 focus:bg-white focus:border-teal-600 transition-all outline-none text-slate-800" />
                          ))}
                        </div>
                    </div>
                    <button type="submit" disabled={loading || currentOtpString.length !== 6} className="w-full h-12 rounded-xl bg-slate-800 text-white font-bold hover:bg-slate-900 transition-all mt-2 flex items-center justify-center">
                        {loading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"/> : "Verify & Save Setup"}
                    </button>
                </form>
            )}

            {/* STEP 3: VERIFY 2FA FORM */}
            {step === "verify-2fa" && (
                <form onSubmit={handleVerify2FA} className="space-y-6 text-center animate-in slide-in-from-right-8 duration-500">
                    <div className="mx-auto w-16 h-16 bg-teal-50 text-teal-700 rounded-full flex items-center justify-center text-3xl mb-2 border border-teal-100 shadow-inner">🔐</div>
                    <div>
                      <h2 className="text-xl font-extrabold text-slate-800">Two-Factor Auth</h2>
                      <p className="text-xs text-slate-500 font-semibold mt-1 px-4">Enter the 6-digit code from your authenticator app.</p>
                    </div>
                    
                    <div className="pt-6">
                        <div className="flex justify-center gap-2 mb-2" onPaste={handleOtpPaste}>
                          {otp.map((digit, index) => (
                            <input key={index} type="text" maxLength={1} value={digit} autoFocus={index === 0} ref={(el) => { otpRefs.current[index] = el; }} onChange={(e) => handleOtpChange(index, e.target.value)} onKeyDown={(e) => handleOtpKeyDown(index, e)} className="w-12 h-14 text-center text-2xl font-bold font-mono rounded-xl border-2 border-slate-200 bg-slate-50 focus:bg-white focus:border-teal-600 transition-all outline-none text-slate-800" />
                          ))}
                        </div>
                    </div>

                    <button type="submit" disabled={loading || currentOtpString.length !== 6} className="w-full h-12 rounded-xl bg-teal-700 text-white font-bold hover:bg-teal-800 transition-all mt-4 flex items-center justify-center">
                        {loading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"/> : "Authorize Login"}
                    </button>
                    
                    <button type="button" onClick={() => setStep("login")} className="text-[11px] font-bold text-slate-400 hover:text-slate-700 transition mt-4 block w-full uppercase tracking-wider">
                        ← Back to Login
                    </button>
                </form>
            )}
        </div>
      </div>
    </div>
  );
}