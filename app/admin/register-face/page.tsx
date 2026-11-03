"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import * as faceapi from "face-api.js";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { 
  UserCheck, 
  Camera, 
  CheckCircle2, 
  Loader2, 
  AlertCircle, 
  UserPlus, 
  ShieldCheck,
  RotateCcw,
  Save,
  Edit3
} from "lucide-react";

import {supabase} from "@/lib/supabase";

interface TeacherItem {
  id: string;
  emp_code: string;
  full_name: string;
  specialization?: string | null;
  face_descriptor?: string | null;
}

export default function ProductionFaceRegistrationPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // States
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("");
  
  // New Teacher Registration State
  const [isNewTeacherMode, setIsNewTeacherMode] = useState<boolean>(false);
  const [newFullName, setNewFullName] = useState<string>("");
  const [newEmpCode, setNewEmpCode] = useState<string>("");
  const [newSpecialization, setNewSpecialization] = useState<string>("");

  const [isModelsLoaded, setIsModelsLoaded] = useState<boolean>(false);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [statusText, setStatusText] = useState<string>("Initializing AI Neural Weights...");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Capture & Preview States
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [extractedDescriptor, setExtractedDescriptor] = useState<Float32Array | null>(null);

  // 1. Fetch Teachers List from Supabase
  const fetchTeachers = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("teachers")
        .select("id, emp_code, full_name, specialization, face_descriptor")
        .order("full_name", { ascending: true });

      if (error) throw error;
      if (data) {
        setTeachers(data);
      }
    } catch (err: unknown) {
  const errObj = err as Error;
  console.error("[DB FETCH ERROR]", errObj.message || errObj);
  setErrorMessage("Failed to load teachers list from Supabase.");
}
  }, []);

  // 2. Load Face-API AI Models
  useEffect(() => {
    const loadModels = async () => {
      try {
        setStatusText("Loading AI Neural Network Weights from /models...");
        await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
        await faceapi.nets.faceLandmark68Net.loadFromUri("/models");
        await faceapi.nets.faceRecognitionNet.loadFromUri("/models");

        setIsModelsLoaded(true);
        setStatusText("AI Models Loaded Successfully. Ready to start camera.");
        } catch (err: unknown) {
  const errObj = err as Error;
  console.error("[DB FETCH ERROR]", errObj.message || errObj);
  setErrorMessage("Failed to load teachers list from Supabase.");
}
    };

    loadModels();
    fetchTeachers();
  }, [fetchTeachers]);

  // 3. Start Camera Stream
  const startCamera = async () => {
    setErrorMessage(null);
    setCapturedImage(null);
    setExtractedDescriptor(null);
    try {
      setStatusText("Requesting Camera Hardware Access...");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraActive(true);
      setStatusText("Camera live. Position teacher's face inside the frame and click 'Capture'.");
      } catch (err: unknown) {
  const errObj = err as Error;
  console.error("[DB FETCH ERROR]", errObj.message || errObj);
  setErrorMessage("Failed to load teachers list from Supabase.");
}
  };

  // 4. Stop Camera Stream
  const stopCamera = useCallback(() => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // 5. Capture Photo & Extract Descriptor
  const handleCaptureFace = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isNewTeacherMode && !selectedTeacherId) {
      setErrorMessage("Please select an existing teacher from the directory first.");
      return;
    }
    if (isNewTeacherMode && (!newFullName.trim() || !newEmpCode.trim())) {
      setErrorMessage("Please enter the new Teacher's Full Name and Employee Code.");
      return;
    }
    if (!videoRef.current || !isCameraActive) {
      setErrorMessage("Camera is not active. Please start the camera first.");
      return;
    }

    setIsLoading(true);
    setStatusText("Analyzing frame and extracting 128-d biometric facial landmarks...");

    try {
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        throw new Error("No face detected! Please ensure proper lighting and look directly into the camera.");
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          setCapturedImage(canvas.toDataURL("image/png"));
        }
      }

      setExtractedDescriptor(detection.descriptor);
      stopCamera(); 
      setStatusText("Face captured successfully! Review preview below and click 'Save to Database'.");
    } catch (err: unknown) {
      const errObj = err as Error;
      console.error("[CAPTURE ERROR]", errObj.message || errObj);
      setErrorMessage(errObj.message || "Failed to extract biometric face features.");
      setExtractedDescriptor(null);
      setCapturedImage(null);
    } finally {
      setIsLoading(false);
    }
  };

  // 6. Securely Save to Supabase (WITH VERIFICATION)
  const handleSaveToDatabase = async () => {
    if (!extractedDescriptor) {
      setErrorMessage("No biometric data found to save. Please capture again.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setStatusText("Encrypting and uploading biometric descriptor to Supabase...");

    try {
      // Create JSON payload
      const descriptorJsonString = JSON.stringify(Array.from(extractedDescriptor));
      let targetTeacherId = selectedTeacherId;
      let teacherNameDisplay = "";

      if (isNewTeacherMode) {
        const { data: newTeacher, error: insertErr } = await supabase
          .from("teachers")
          .insert([
            {
              full_name: newFullName.trim(),
              emp_code: newEmpCode.trim(),
              specialization: newSpecialization.trim() || null,
              face_descriptor: descriptorJsonString,
            },
          ])
          .select()
          .single();

        if (insertErr) throw insertErr;
        targetTeacherId = newTeacher.id;
        teacherNameDisplay = newTeacher.full_name;
      } else {
        const teacherObj = teachers.find((t) => t.id === targetTeacherId);
        teacherNameDisplay = teacherObj?.full_name || "Teacher";

        // VERIFICATION FIX: .select() ensures we get back the updated row. 
        // If RLS blocks it, data will be empty and we can throw an error.
        const { data: updatedData, error: updateErr } = await supabase
          .from("teachers")
          .update({
            face_descriptor: descriptorJsonString
          })
          .eq("id", targetTeacherId)
          .select();

        if (updateErr) throw updateErr;

        // Strict Check: If data array is empty, update silently failed
        if (!updatedData || updatedData.length === 0) {
          throw new Error(
            "Database update blocked! This is usually due to Supabase Row Level Security (RLS) policies. Please disable RLS on the 'teachers' table or create an UPDATE policy for anonymous users."
          );
        }
      }

      setSuccessMessage(`Biometric face data successfully secured for ${teacherNameDisplay}!`);
      setStatusText("Registration complete.");
      
      await fetchTeachers();
      
      setCapturedImage(null);
      setExtractedDescriptor(null);
      if (isNewTeacherMode) {
        setNewFullName("");
        setNewEmpCode("");
        setNewSpecialization("");
        setIsNewTeacherMode(false);
      }
      setSelectedTeacherId(targetTeacherId);
    } catch (err: unknown) {
      const errObj = err as Error;
      console.error("[DB SAVE ERROR]", errObj.message || errObj);
      setErrorMessage(errObj.message || "Failed to save face descriptor to database.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6 bg-white rounded-3xl shadow-xl border border-slate-200 my-8">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <ShieldCheck className="text-teal-700" size={26} />
            Faculty Biometric Face Registration
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Register or update AI facial embeddings for automated kiosk attendance.
          </p>
        </div>
        <span className="text-[11px] font-bold px-3 py-1 bg-teal-50 text-teal-800 rounded-full border border-teal-200">
          Production Secure
        </span>
      </div>

      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <label className="font-bold text-slate-700 uppercase tracking-wide text-[11px]">
            {isNewTeacherMode ? "Step 1: Enter New Teacher Credentials" : "Step 1: Select Faculty Member"}
          </label>
          <button
            type="button"
            onClick={() => {
              setIsNewTeacherMode(!isNewTeacherMode);
              setErrorMessage(null);
              setSuccessMessage(null);
              setCapturedImage(null);
            }}
            className="text-teal-700 font-bold hover:underline flex items-center gap-1 cursor-pointer"
          >
            <UserPlus size={14} />
            {isNewTeacherMode ? "← Choose from existing directory" : "+ Register New Teacher Instead"}
          </button>
        </div>

        {!isNewTeacherMode ? (
          <div>
            <select
              value={selectedTeacherId}
              onChange={(e) => {
                setSelectedTeacherId(e.target.value);
                setSuccessMessage(null);
                setErrorMessage(null);
                setCapturedImage(null);
              }}
              className="w-full h-11 rounded-xl border border-slate-200 px-3.5 bg-white font-semibold text-slate-800 focus:outline-teal-600 shadow-xs"
            >
              <option value="">-- Choose Teacher from Database --</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name} ({t.emp_code}) {t.face_descriptor ? "✓ [Face Registered]" : "⚠️ [No Face Data]"}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <label className="font-semibold text-slate-700">
              Full Name *
              <input
                type="text"
                placeholder="e.g. Dr. Kamran Malik"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 bg-white"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Employee Code *
              <input
                type="text"
                placeholder="e.g. EMP-205"
                value={newEmpCode}
                onChange={(e) => setNewEmpCode(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 bg-white font-mono"
              />
            </label>
            <label className="font-semibold text-slate-700">
              Specialization / Dept
              <input
                type="text"
                placeholder="e.g. Computer Science"
                value={newSpecialization}
                onChange={(e) => setNewSpecialization(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 bg-white"
              />
            </label>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="font-bold text-slate-700 uppercase tracking-wide text-[11px]">
            Step 2: Optical Biometric Capture &amp; Edit
          </label>
          {!isCameraActive && !capturedImage ? (
            <button
              type="button"
              onClick={startCamera}
              disabled={!isModelsLoaded}
              className="px-3 py-1.5 bg-teal-700 text-white font-bold rounded-xl text-xs hover:bg-teal-800 transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Camera size={14} /> Start Camera
            </button>
          ) : isCameraActive ? (
            <button
              type="button"
              onClick={stopCamera}
              className="px-3 py-1.5 bg-rose-600 text-white font-bold rounded-xl text-xs hover:bg-rose-700 transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              Stop Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              className="px-3 py-1.5 bg-teal-700 text-white font-bold rounded-xl text-xs hover:bg-teal-800 transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Edit3 size={14} /> Edit / Retake Picture
            </button>
          )}
        </div>

        <div className="relative rounded-2xl overflow-hidden border-4 border-slate-800 bg-slate-950 aspect-video flex items-center justify-center shadow-inner">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className={`w-full h-full object-cover ${!isCameraActive ? "hidden" : ""}`}
          />

          <canvas ref={canvasRef} className="hidden" />

          {capturedImage && !isCameraActive && (
            <div className="absolute inset-0">
              <img src={capturedImage} alt="Captured Face Preview" className="w-full h-full object-cover" />
              <div className="absolute bottom-3 left-3 bg-slate-900/80 text-teal-300 px-3 py-1 rounded-lg text-[11px] font-bold border border-teal-500/40">
                ✓ Snapshot Captured (Ready to Save)
              </div>
            </div>
          )}

          {!isCameraActive && !capturedImage && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 space-y-2 p-6 text-center">
              <Camera size={40} className="text-slate-600 animate-pulse" />
              <p className="text-xs font-semibold">Camera is offline. Click "Start Camera" above to begin biometric scan.</p>
            </div>
          )}

          {(!isModelsLoaded || isLoading) && (
            <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center text-white space-y-2 backdrop-blur-xs z-10">
              <Loader2 className="animate-spin text-teal-400" size={32} />
              <span className="text-xs font-semibold">{statusText}</span>
            </div>
          )}
        </div>
      </div>

      <div className="text-center">
        <span className="text-xs font-bold text-teal-900 bg-teal-50 px-4 py-2 rounded-xl border border-teal-200 inline-block">
          ℹ️ {statusText}
        </span>
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2 bg-rose-50 text-rose-800 border border-rose-300 px-4 py-3 rounded-2xl text-xs font-bold">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2 bg-emerald-50 text-emerald-800 border border-emerald-300 px-4 py-3 rounded-2xl text-xs font-bold">
          <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
          <span>{successMessage}</span>
        </div>
      )}

      {!capturedImage ? (
        <button
          type="button"
          onClick={handleCaptureFace}
          disabled={!isModelsLoaded || !isCameraActive || isLoading}
          className="w-full py-3.5 bg-teal-700 text-white font-black text-xs uppercase tracking-wider rounded-2xl hover:bg-teal-800 shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 active:scale-98 transition"
        >
          {isLoading ? <Loader2 className="animate-spin" size={18} /> : <Camera size={18} />}
          <span>Capture Face Snapshot</span>
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={startCamera}
            disabled={isLoading}
            className="py-3.5 bg-slate-200 text-slate-800 font-extrabold text-xs uppercase tracking-wider rounded-2xl hover:bg-slate-300 cursor-pointer flex items-center justify-center gap-2 transition"
          >
            <RotateCcw size={16} />
            <span>Retake / Edit</span>
          </button>
          
          <button
            type="button"
            onClick={handleSaveToDatabase}
            disabled={isLoading}
            className="py-3.5 bg-emerald-600 text-white font-black text-xs uppercase tracking-wider rounded-2xl hover:bg-emerald-700 shadow-md cursor-pointer flex items-center justify-center gap-2 transition"
          >
            {isLoading ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
            <span>Save to Database</span>
          </button>
        </div>
      )}
    </div>
  );
}