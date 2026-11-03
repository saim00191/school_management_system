"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import * as faceapi from "face-api.js";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  Camera,
  AlertCircle,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  ShieldCheck,
  Loader2,
  ScanFace,
  UserCheck,
  XCircle,
  Info
} from "lucide-react";

// -----------------------------------------------------------------------------
// SUPABASE CLIENT SETUP
// -----------------------------------------------------------------------------
let supabaseInstance: SupabaseClient | null = null;
function getSupabaseClient() {
  if (!supabaseInstance) {
    supabaseInstance = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || "",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
    );
  }
  return supabaseInstance;
}
const supabase = getSupabaseClient();

const STORAGE_BUCKET_NAME = "attendance-snapshots";

interface RecentLog {
  id: string;
  teacherName: string;
  time: string;
  type: "PUNCH_IN" | "PUNCH_OUT";
  status?: string;
  workingHours?: string;
  snapshotUrl?: string | null;
}

type KioskMode = "IDLE" | "LOADING" | "SCANNING" | "RESULT";
type AttendanceAction = "PUNCH_IN" | "PUNCH_OUT" | null;

export default function TeacherAttendanceKiosk() {
  const [recentLogs, setRecentLogs] = useState<RecentLog[]>([]);
  const [kioskMode, setKioskMode] = useState<KioskMode>("LOADING");
  const [systemStatus, setSystemStatus] = useState<string>("Initializing System...");
  
  const [activeAction, setActiveAction] = useState<AttendanceAction>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const [isFaceInFrame, setIsFaceInFrame] = useState<boolean>(false);
  const [scanMessage, setScanMessage] = useState<string>("Please look directly into the camera");
  const [resultData, setResultData] = useState<{ 
    success: boolean; 
    type?: "PUNCH_IN" | "PUNCH_OUT" | "ERROR" | "INFO";
    title: string; 
    msg: string; 
    name?: string; 
    time?: string;
    status?: string;
    workingHours?: string;
    snapshotUrl?: string | null;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const faceMatcherRef = useRef<faceapi.FaceMatcher | null>(null);
  const scanningLoopRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Audio Beeper Feedback
  const playBeep = useCallback((type: "success" | "error" | "info") => {
    try {
const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      
      if (type === "success") {
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(1320, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } else if (type === "info") {
        osc.frequency.value = 600;
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } else {
        osc.frequency.value = 250;
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
      }
    } catch {}
  }, []);

  // Pre-Load Models & Profiles on Mount
  const loadSystem = useCallback(async () => {
    try {
      setSystemStatus("Loading Neural AI Models...");
      await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
      await faceapi.nets.faceLandmark68Net.loadFromUri("/models");
      await faceapi.nets.faceRecognitionNet.loadFromUri("/models");

      setSystemStatus("Fetching Teacher DB Profiles...");
      const { data: teachers, error } = await supabase
        .from("teachers")
        .select("id, full_name, face_descriptor")
        .not("face_descriptor", "is", null);

      if (error) throw error;
      if (!teachers || teachers.length === 0) {
        setSystemStatus("No registered teachers found! Please register faces first.");
        return;
      }

      const labeledDescriptors = teachers.map((t) => {
        const parsedArray = JSON.parse(t.face_descriptor);
        return new faceapi.LabeledFaceDescriptors(`${t.id}::${t.full_name}`, [new Float32Array(parsedArray)]);
      });

      faceMatcherRef.current = new faceapi.FaceMatcher(labeledDescriptors, 0.55);
      setKioskMode("IDLE");

      } catch (err: unknown) {
  const errObj = err as Error;
  console.error("[INIT ERROR]", errObj);
  setSystemStatus("Initialization Error: Check console.");
}
  }, []);

  useEffect(() => {
    loadSystem();
    return () => stopCamera();
  }, [loadSystem]);

  const startCamera = async (action: AttendanceAction) => {
    setActiveAction(action);
    setIsProcessing(false);
    setKioskMode("SCANNING");
    setScanMessage(action === "PUNCH_IN" ? "Starting Camera for Check-In..." : "Starting Camera for Check-Out...");
    setIsFaceInFrame(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      setKioskMode("IDLE");
      setActiveAction(null);
      alert("Camera access denied! Please check permissions.");
    }
  };

  const stopCamera = () => {
    if (scanningLoopRef.current) clearInterval(scanningLoopRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  // Capture Live Snapshot from Video & Upload to Supabase Storage
  const captureAndUploadSnapshot = async (teacherId: string, actionType: string): Promise<string | null> => {
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return null;

      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) => 
        canvas.toBlob(resolve, "image/jpeg", 0.8)
      );

      if (!blob) return null;

      const fileName = `${teacherId}_${actionType}_${Date.now()}.jpg`;
      const filePath = `snapshots/${fileName}`;

      const { error: uploadErr } = await supabase.storage
        .from(STORAGE_BUCKET_NAME)
        .upload(filePath, blob, { contentType: "image/jpeg", upsert: true });

      if (uploadErr) {
        console.error("Storage Upload Error:", uploadErr);
        return null;
      }

      const { data: publicUrlData } = supabase.storage
        .from(STORAGE_BUCKET_NAME)
        .getPublicUrl(filePath);

      return publicUrlData.publicUrl;
    } catch (err) {
      console.error("Snapshot capture exception:", err);
      return null;
    }
  };

  // Process Database Logic with UPSERT & Conflict Resolution
  const processAttendanceDB = async (teacherId: string, teacherName: string, action: AttendanceAction) => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const todayDate = `${year}-${month}-${day}`;
    
    const isoTimestamp = now.toISOString();
    const displayTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    try {
      const snapshotUrl = await captureAndUploadSnapshot(teacherId, action || "attendance");

      // Fetch existing record for today
      const { data: existingRecords, error: checkErr } = await supabase
        .from("teacher_attendance")
        .select("id, check_in, check_out, status")
        .eq("teacher_id", teacherId.trim())
        .eq("attendance_date", todayDate);

      if (checkErr) {
        console.error("Check Error:", checkErr);
      }

      const existingRecord = existingRecords && existingRecords.length > 0 ? existingRecords[0] : null;

      if (action === "PUNCH_IN") {
        // Agar pehle se check-in maujud hai aur check_in ki value null nahi hai
        if (existingRecord && existingRecord.check_in) {
          return { 
            success: false, 
            type: "INFO" as const,
            title: "Already Checked In", 
            msg: `${teacherName}, your attendance is already marked for today.`,
            snapshotUrl
          };
        }

        const currentMins = now.getHours() * 60 + now.getMinutes();
        const status = currentMins > (8 * 60 + 30) ? "Late" : "Present";

        // Using UPSERT to prevent any 409 Conflict unique constraint errors
        const { error: upsertErr } = await supabase.from("teacher_attendance").upsert([{
          teacher_id: teacherId.trim(),
          attendance_date: todayDate,
          check_in: isoTimestamp,
          status: status,
          device_ip: "Main-Gate-Kiosk",
          snapshot_url: snapshotUrl,
          updated_at: isoTimestamp,
        }], { onConflict: 'teacher_id,attendance_date' });

        if (upsertErr) throw upsertErr;

        return { 
          success: true, 
          type: "PUNCH_IN" as const,
          title: "Attendance Marked!", 
          msg: `Welcome, ${teacherName}. Status: ${status}`, 
          time: displayTime,
          status: status,
          snapshotUrl
        };
      }

      if (action === "PUNCH_OUT") {
        if (!existingRecord || !existingRecord.check_in) {
          return { 
            success: false, 
            type: "ERROR" as const,
            title: "No Check-In Found", 
            msg: `${teacherName}, you haven't checked in yet today!`,
            snapshotUrl
          };
        }

        if (existingRecord.check_out !== null && existingRecord.check_out !== undefined) {
          return { 
            success: false, 
            type: "INFO" as const,
            title: "Already Checked Out", 
            msg: `${teacherName}, you have already completed your checkout for today.`,
            snapshotUrl
          };
        }

        const checkInTime = new Date(existingRecord.check_in).getTime();
        const diffMs = now.getTime() - checkInTime;
        const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        const workingHoursStr = `${diffHrs}h ${diffMins}m`;

        const { error: updateErr } = await supabase
          .from("teacher_attendance")
          .update({
            check_out: isoTimestamp,
            working_hours: workingHoursStr,
            snapshot_url: snapshotUrl,
            updated_at: isoTimestamp
          })
          .eq("id", existingRecord.id);

        if (updateErr) throw updateErr;

        return { 
          success: true, 
          type: "PUNCH_OUT" as const,
          title: "Punch Out Recorded", 
          msg: `Goodbye, ${teacherName}. Have a safe journey home.`, 
          time: displayTime,
          workingHours: workingHoursStr,
          status: existingRecord.status || "Present",
          snapshotUrl
        };
      }

      return { success: false, type: "ERROR" as const, title: "Invalid Action", msg: "Please select a valid option." };

    } catch (err: unknown) {
  const errObj = err as Error;
  console.error("[DB ERROR DETAILS]", errObj);
  return { 
    success: false, 
    type: "ERROR" as const, 
    title: "Database Error", 
    msg: errObj?.message || "Failed to communicate with database." 
  };
    }
  };

  // Scanning Loop
  const handleVideoPlay = () => {
    setScanMessage("Please look directly into the camera...");
    
    scanningLoopRef.current = setInterval(async () => {
      if (isProcessing || kioskMode !== "SCANNING" || !faceMatcherRef.current || !videoRef.current || !activeAction) return;

      try {
        const detection = await faceapi
          .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
          .withFaceLandmarks()
          .withFaceDescriptor();

        if (!detection) {
          setIsFaceInFrame(false);
          setScanMessage("No face detected. Please step forward.");
          return;
        }

        setIsFaceInFrame(true);
        setScanMessage("Face recognized! Verifying & capturing snapshot...");

        const match = faceMatcherRef.current.findBestMatch(detection.descriptor);

        if (match.label === "unknown") {
          setScanMessage("Face Unrecognized! Please contact admin.");
          return;
        }

        setIsProcessing(true);
        if (scanningLoopRef.current) clearInterval(scanningLoopRef.current);
        setScanMessage("Identity Confirmed. Updating Records...");

        const parts = match.label.split("::");
        const teacherId = parts[0]?.trim();
        const teacherName = parts[1]?.trim() || "Faculty";

        const result = await processAttendanceDB(teacherId, teacherName, activeAction);

        stopCamera();
        setKioskMode("RESULT");
        setResultData({
          success: result.success,
          type: result.type,
          title: result.title,
          msg: result.msg,
          name: teacherName,
          time: result.time,
          status: result.status,
          workingHours: result.workingHours,
          snapshotUrl: result.snapshotUrl
        });

        if (result.success && (result.type === "PUNCH_IN" || result.type === "PUNCH_OUT")) {
          playBeep("success");
          setRecentLogs((prev) => [
            { 
              id: Date.now().toString(), 
              teacherName: teacherName, 
              time: result.time!, 
              type: result.type as "PUNCH_IN" | "PUNCH_OUT",
              status: result.status,
              workingHours: result.workingHours,
              snapshotUrl: result.snapshotUrl
            },
            ...prev.slice(0, 9),
          ]);
        } else if (result.type === "INFO") {
          playBeep("info");
        } else {
          playBeep("error");
        }

        setTimeout(() => {
          setKioskMode("IDLE");
          setResultData(null);
          setActiveAction(null);
          setIsProcessing(false);
        }, 5500);

      } catch (err) {
        setIsProcessing(false);
      }
    }, 1000); 
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8 text-slate-800 flex flex-col">
      <div className="mx-auto w-full max-w-4xl flex-grow flex flex-col">
        
        {/* HEADER BAR */}
        <div className="mb-6 flex items-center justify-between rounded-2xl p-4 border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-xl text-white font-bold bg-teal-800 shadow-inner">
              <ShieldCheck size={26} />
            </div>
            <div>
              <p className="text-base font-black text-slate-900 tracking-tight">Faculty Attendance Kiosk</p>
              <p className="text-xs text-slate-500 font-semibold">Dual-Mode Biometric Gate System</p>
            </div>
          </div>
          <div className="hidden sm:block text-right">
            <p className="text-xl font-bold text-slate-800 font-mono">
              {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
            <p className="text-xs text-slate-500 font-medium">
              {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
            </p>
          </div>
        </div>

        {/* MAIN VIEWPORT */}
        <div className="rounded-3xl border border-slate-200 bg-white shadow-md flex flex-col min-h-[480px] relative overflow-hidden mb-8">
          
          {kioskMode === "LOADING" && (
            <div className="flex flex-col items-center justify-center flex-grow text-slate-500 space-y-4 p-12">
              <Loader2 className="animate-spin text-teal-600" size={56} />
              <p className="font-bold text-sm tracking-wide text-slate-600 animate-pulse">{systemStatus}</p>
            </div>
          )}

          {kioskMode === "IDLE" && (
            <div className="flex flex-col items-center justify-center flex-grow p-10 text-center bg-gradient-to-b from-white to-slate-50">
              <div className="size-20 bg-teal-50 text-teal-700 rounded-full flex items-center justify-center mb-4 shadow-xs border border-teal-100">
                <UserCheck size={38} />
              </div>
              <h2 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Select Attendance Mode</h2>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-8 font-medium">
                Choose whether you are arriving for duty (Punch In) or leaving school premises (Punch Out).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-md">
                <button
                  onClick={() => startCamera("PUNCH_IN")}
                  className="py-5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-base shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1 flex flex-col items-center justify-center gap-2 active:scale-95 cursor-pointer"
                >
                  <LogIn size={28} />
                  <span>Mark Attendance (Punch In)</span>
                </button>

                <button
                  onClick={() => startCamera("PUNCH_OUT")}
                  className="py-5 px-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-base shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1 flex flex-col items-center justify-center gap-2 active:scale-95 cursor-pointer"
                >
                  <LogOut size={28} />
                  <span>Punch Out</span>
                </button>
              </div>
            </div>
          )}

          {kioskMode === "SCANNING" && (
            <div className="flex flex-col h-full flex-grow relative bg-slate-950">
              <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between p-4 bg-gradient-to-b from-black/80 to-transparent">
                <div className="flex items-center gap-2 text-white font-bold drop-shadow-md">
                  {activeAction === "PUNCH_IN" ? (
                    <span className="bg-emerald-600 text-white text-xs px-3 py-1 rounded-full font-bold">MODE: CHECK-IN</span>
                  ) : (
                    <span className="bg-indigo-600 text-white text-xs px-3 py-1 rounded-full font-bold">MODE: CHECK-OUT</span>
                  )}
                </div>
                <button onClick={() => { stopCamera(); setKioskMode("IDLE"); setActiveAction(null); }} className="text-xs bg-white/20 hover:bg-rose-500/85 backdrop-blur-md text-white px-4 py-2 rounded-xl font-bold transition-colors cursor-pointer">
                  Cancel
                </button>
              </div>

              <div className="relative flex flex-col items-center justify-center flex-grow h-full w-full">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  onPlay={handleVideoPlay}
                  className="w-full h-full object-cover absolute inset-0 z-0"
                  style={{ transform: "scaleX(-1)" }} 
                />
                
                <canvas ref={canvasRef} className="hidden" />

                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
                  <div className={`size-64 md:size-72 rounded-3xl border-2 transition-all duration-300 relative ${isFaceInFrame ? 'border-emerald-400 scale-105' : 'border-teal-500/30'}`}>
                    <div className={`absolute top-0 left-0 size-8 border-t-4 border-l-4 rounded-tl-2xl transition-colors ${isFaceInFrame ? 'border-emerald-400' : 'border-teal-400'}`} />
                    <div className={`absolute top-0 right-0 size-8 border-t-4 border-r-4 rounded-tr-2xl transition-colors ${isFaceInFrame ? 'border-emerald-400' : 'border-teal-400'}`} />
                    <div className={`absolute bottom-0 left-0 size-8 border-b-4 border-l-4 rounded-bl-2xl transition-colors ${isFaceInFrame ? 'border-emerald-400' : 'border-teal-400'}`} />
                    <div className={`absolute bottom-0 right-0 size-8 border-b-4 border-r-4 rounded-br-2xl transition-colors ${isFaceInFrame ? 'border-emerald-400' : 'border-teal-400'}`} />
                  </div>
                </div>

                <div className="absolute bottom-8 bg-slate-900/90 backdrop-blur-md text-white px-8 py-3 rounded-full text-sm font-bold z-20 shadow-2xl border border-white/10 text-center animate-in slide-in-from-bottom-5">
                  {scanMessage}
                </div>
              </div>
            </div>
          )}

          {kioskMode === "RESULT" && resultData && (
            <div className={`flex flex-col items-center justify-center flex-grow text-center p-10 animate-in zoom-in-95 duration-300 ${
              resultData.type === 'PUNCH_IN' ? 'bg-emerald-50' :
              resultData.type === 'PUNCH_OUT' ? 'bg-indigo-50' :
              resultData.type === 'INFO' ? 'bg-amber-50' : 'bg-rose-50'
            }`}>
              
              <div className={`size-28 rounded-full flex items-center justify-center mb-6 shadow-inner ${
                resultData.type === 'PUNCH_IN' ? 'bg-emerald-200/50 text-emerald-600' :
                resultData.type === 'PUNCH_OUT' ? 'bg-indigo-200/50 text-indigo-600' :
                resultData.type === 'INFO' ? 'bg-amber-200/50 text-amber-600' : 'bg-rose-200/50 text-rose-600'
              }`}>
                {resultData.type === 'PUNCH_IN' && <LogIn size={56} className="animate-bounce" />}
                {resultData.type === 'PUNCH_OUT' && <LogOut size={56} className="animate-bounce" />}
                {resultData.type === 'INFO' && <Info size={56} />}
                {resultData.type === 'ERROR' && <XCircle size={56} />}
              </div>
              
              <h2 className="text-3xl font-black text-slate-900 mb-2">{resultData.title}</h2>
              {resultData.name && (
                <p className="text-xl font-bold text-slate-700 mb-2">{resultData.name}</p>
              )}
              
              <p className="text-base font-semibold text-slate-600 max-w-[320px] mx-auto mb-4">
                {resultData.msg}
              </p>

              {resultData.status && (
                <div className={`mb-4 px-3 py-1 rounded-lg text-xs font-bold inline-block border ${
                  resultData.status === 'Present' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' :
                  resultData.status === 'Late' ? 'bg-amber-100 text-amber-800 border-amber-300' :
                  'bg-indigo-100 text-indigo-800 border-indigo-300'
                }`}>
                  Status: {resultData.status}
                </div>
              )}
              
              {resultData.time && (
                <div className="px-6 py-2.5 bg-white border border-slate-200 shadow-sm font-bold text-slate-800 rounded-xl text-lg flex items-center gap-2">
                  <Clock size={18} className="text-slate-400" /> {resultData.time}
                </div>
              )}
              {resultData.workingHours && (
                <div className="mt-3 text-sm font-bold text-indigo-700 bg-indigo-100 px-4 py-1.5 rounded-lg">
                  Total Session Duration: {resultData.workingHours}
                </div>
              )}
              
              <p className="text-[11px] text-slate-400 font-bold mt-10 uppercase tracking-widest flex items-center gap-1">
                <Loader2 size={12} className="animate-spin" /> Returning to home screen...
              </p>
            </div>
          )}
        </div>

   

      </div>
    </div>
  );
}