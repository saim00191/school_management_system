"use client";

import { useEffect, useState, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, AlertCircle, CheckCircle2, Upload, X } from "lucide-react";

export default function AttendanceKiosk() {
  const [log, setLog] = useState<{
    text: string;
    studentName?: string;
    time?: string;
    status?: string;
    success: boolean;
  } | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const isScanningActive = useRef(false);
  const isCooldown = useRef(false);
  const qrInstanceRef = useRef<Html5Qrcode | null>(null);
  const feedbackTimerRef = useRef<NodeJS.Timeout | null>(null);

  const playBeep = (success: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.value = success ? 880 : 250;
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + (success ? 0.2 : 0.5));
    } catch {
      // Audio context error suppressed
    }
  };

  const clearCurrentTimer = () => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  };

  const handleTokenScanned = async (token: string) => {
    if (isCooldown.current || isProcessing) return;
    isCooldown.current = true;
    setIsProcessing(true);
    clearCurrentTimer();

    try {
      const res = await fetch("/api/attendance/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qr_token: token.trim() }),
      });

      const data = await res.json();

      if (res.ok) {
        playBeep(true);
        setLog({
          text: data.message || "Attendance recorded successfully.",
          studentName: data.student?.name,
          time: data.time,
          status: data.status,
          success: true,
        });

        feedbackTimerRef.current = setTimeout(() => {
          isCooldown.current = false;
          setLog(null);
        }, 3000);
      } else {
        playBeep(false);
        setLog({
          text: data.message || "Failed to process attendance verification.",
          studentName: data.student?.name,
          success: false,
        });

        feedbackTimerRef.current = setTimeout(() => {
          isCooldown.current = false;
          setLog(null);
        }, 15 * 60 * 1000);
      }
    } catch {
      playBeep(false);
      setLog({
        text: "Server connection failed. Please verify network access.",
        success: false,
      });

      feedbackTimerRef.current = setTimeout(() => {
        isCooldown.current = false;
        setLog(null);
      }, 15 * 60 * 1000);
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    const scannerId = "reader-canvas";

    async function initScanner() {
      try {
        setCameraError(null);

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error("Camera hardware is unsupported or requires an active HTTPS context.");
        }

        await navigator.mediaDevices.getUserMedia({ video: true });
        if (!isMounted) return;

        const container = document.getElementById(scannerId);
        if (!container) return;

        if (qrInstanceRef.current) {
          try {
            await qrInstanceRef.current.stop();
          } catch {
            // Suppress stop error
          }
          qrInstanceRef.current = null;
        }

        const scanner = new Html5Qrcode(scannerId, { verbose: false });
        qrInstanceRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 20,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
              const qrboxSize = Math.floor(minEdge * 0.75);
              return { width: qrboxSize, height: qrboxSize };
            },
            aspectRatio: 1.0,
          },
          (decodedText) => {
            handleTokenScanned(decodedText);
          },
          () => {}
        );

        if (isMounted) {
          isScanningActive.current = true;
          setIsReady(true);
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        const message = err instanceof Error ? err.message : "Unable to initialize camera scanner.";
        setCameraError(message);
      }
    }

    const timer = setTimeout(initScanner, 100);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      clearCurrentTimer();
      if (qrInstanceRef.current) {
        if (isScanningActive.current) {
          qrInstanceRef.current
            .stop()
            .then(() => qrInstanceRef.current?.clear())
            .catch(() => {})
            .finally(() => {
              qrInstanceRef.current = null;
              isScanningActive.current = false;
            });
        } else {
          qrInstanceRef.current.clear();
          qrInstanceRef.current = null;
        }
      }
    };
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];

    try {
      const tempScanner = new Html5Qrcode("hidden-scanner-worker");
      const decodedText = await tempScanner.scanFile(file, true);
      handleTokenScanned(decodedText);
      tempScanner.clear();
    } catch {
      playBeep(false);
      setLog({
        text: "No valid QR code detected in the uploaded image. Please ensure sufficient contrast.",
        success: false,
      });
      clearCurrentTimer();
      feedbackTimerRef.current = setTimeout(() => {
        isCooldown.current = false;
        setLog(null);
      }, 15 * 60 * 1000);
    }
  };

  const handleDismissAlert = () => {
    clearCurrentTimer();
    isCooldown.current = false;
    setLog(null);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8fafc] p-4 text-[#0f172a]">
      <div className="w-full max-w-md rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xl text-center">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-3 mb-4">
          <div className="flex items-center gap-2 text-[#0f766e]">
            <Camera size={22} />
            <h1 className="text-lg font-semibold text-[#0f172a]">
              Gate Attendance Kiosk
            </h1>
          </div>
          <span className="flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-[#0f766e]">
            <span className="size-1.5 rounded-full bg-[#0f766e] animate-pulse" />
            Scanner Active
          </span>
        </div>

        {/* Camera Error Message */}
        {cameraError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-left text-xs text-rose-700">
            <div className="flex items-center gap-2 font-semibold mb-1 text-rose-800">
              <AlertCircle size={15} />
              <span>Camera Error</span>
            </div>
            {cameraError}
          </div>
        )}

        {/* Live Camera Viewport */}
        <div className="relative min-h-[280px] overflow-hidden rounded-2xl border-2 border-[#e2e8f0] bg-slate-900 flex items-center justify-center shadow-inner">
          {!isReady && !cameraError && (
            <p className="text-xs text-slate-400 animate-pulse">
              Starting Optical Scanner...
            </p>
          )}
          <div id="reader-canvas" className="w-full h-full" />

          {/* Alignment Reticle Overlay */}
          {isReady && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="size-56 rounded-2xl border-2 border-[#0f766e]/50 relative">
                <div className="absolute top-0 left-0 size-4 border-t-2 border-l-2 border-[#0f766e]" />
                <div className="absolute top-0 right-0 size-4 border-t-2 border-r-2 border-[#0f766e]" />
                <div className="absolute bottom-0 left-0 size-4 border-b-2 border-l-2 border-[#0f766e]" />
                <div className="absolute bottom-0 right-0 size-4 border-b-2 border-r-2 border-[#0f766e]" />
              </div>
            </div>
          )}
        </div>

        {/* Hidden Worker Container */}
        <div id="hidden-scanner-worker" style={{ display: "none" }} />

        {/* Status Feedback Notification */}
        {log && (
          <div
            className={`mt-4 rounded-xl p-4 text-left transition-all relative ${
              log.success
                ? "border border-emerald-200 bg-emerald-50 text-emerald-900 shadow-sm"
                : "border border-rose-200 bg-rose-50 text-rose-900 shadow-sm"
            }`}
          >
            <button
              onClick={handleDismissAlert}
              className="absolute top-2 right-2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/50 hover:text-slate-700 transition"
              title="Dismiss notification"
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-2 pr-6">
              {log.success ? (
                <CheckCircle2 size={20} className="text-emerald-600" />
              ) : (
                <AlertCircle size={20} className="text-rose-600" />
              )}
              <span className="font-semibold text-sm">
                {log.studentName || (log.success ? "Success" : "Error Occurred")}
              </span>
            </div>

            <p className="mt-1 text-xs pl-7 leading-relaxed opacity-90">
              {log.text}
            </p>

            {log.time && (
              <p className="mt-1 text-[11px] pl-7 font-mono text-slate-500">
                Timestamp: {log.time}
              </p>
            )}

            {!log.success && (
              <div className="mt-2.5 flex items-center justify-between rounded bg-white/70 px-2.5 py-1 text-[10px] text-rose-700 border border-rose-200/60">
                <span>Display duration: 15 minutes</span>
                <span
                  className="underline cursor-pointer font-medium hover:text-rose-900"
                  onClick={handleDismissAlert}
                >
                  Dismiss Now
                </span>
              </div>
            )}
          </div>
        )}

        {/* Screenshot / File Upload Fallback */}
        <div className="mt-5 border-t border-[#e2e8f0] pt-4">
          <p className="text-[11px] text-slate-500 mb-2">
            Screen glare issues or digital card testing:
          </p>
          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#e2e8f0] bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700 transition hover:border-[#0f766e] hover:bg-teal-50/50 hover:text-[#0f766e] active:scale-95 shadow-sm">
            <Upload size={14} className="text-[#0f766e]" />
            Upload ID Card Image / Screenshot
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
        </div>

      </div>
    </div>
  );
}