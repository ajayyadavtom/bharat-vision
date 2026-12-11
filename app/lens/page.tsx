"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X, ScanLine, CheckCircle2, XCircle, Bus, AlertTriangle, ArrowLeft, RefreshCcw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { notify } from "@/components/AppFeedback";

export default function VisualBoardingLens() {
  const router = useRouter();
  const { walletBalance, deductBalance, addActivePass, addRideHistory } = useAppStore();
  const videoRef = useRef<HTMLVideoElement>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanState, setScanState] = useState<"scanning" | "detected_wrong" | "detected_correct">("scanning");

  const targetRoute = "250";
  const targetDestination = "Yelahanka New Town";
  const ticketFare = 20;

  const scheduleTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];

    const t1 = setTimeout(() => {
      setScanState("detected_wrong");
      const t2 = setTimeout(() => {
        setScanState("scanning");
        const t3 = setTimeout(() => {
          setScanState("detected_correct");
        }, 2800);
        timersRef.current.push(t3);
      }, 2400);
      timersRef.current.push(t2);
    }, 2600);
    timersRef.current.push(t1);
  }, []);

  const handleRescan = useCallback(() => {
    setScanState("scanning");
    scheduleTimers();
  }, [scheduleTimers]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let isMounted = true;

    const startCamera = async () => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        if (isMounted) setHasPermission(false);
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (isMounted && videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        if (isMounted) setHasPermission(true);
      } catch (err) {
        console.warn("Camera access denied:", err);
        if (isMounted) setHasPermission(false);
      }
    };

    startCamera();
    scheduleTimers();

    return () => {
      isMounted = false;
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [scheduleTimers]);

  const handleGenerateTicket = () => {
    if (walletBalance < ticketFare) {
      notify.error(`Insufficient wallet balance (₹${walletBalance.toFixed(2)}). Route ${targetRoute} fare is ₹${ticketFare}.`);
      return;
    }
    deductBalance(ticketFare);
    const now = Date.now();
    const ticketId = `LENS-${Math.floor(100000 + Math.random() * 900000)}`;
    addActivePass({
      id: ticketId,
      name: `BMTC Route ${targetRoute} Ticket`,
      type: "Single Journey",
      price: ticketFare,
      network: "BMTC Bangalore Transit",
      boundDeviceId: "DEVICE-ACTIVE",
      expiry: now + 4 * 3600 * 1000,
      lastMigratedAt: null,
      qrPayload: `BV-LENS:${ticketId}:${targetRoute}:${now}`,
    });
    addRideHistory({
      id: ticketId,
      category: "bus",
      type: `BMTC Route ${targetRoute}`,
      network: "BMTC Lens Boarding",
      origin: "Current Stop",
      destination: targetDestination,
      route: `Route ${targetRoute} ➔ ${targetDestination}`,
      ticketId,
      fare: ticketFare,
      dateString: `Today, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
      timestamp: now,
      status: "Active",
    });
    notify.success(`Route ${targetRoute} E-Ticket generated!`, "Ready to Board");
    router.push("/pass");
  };

  return (
    <div className="fixed inset-0 z-[200] bg-slate-950 text-white overflow-hidden flex flex-col font-sans">
      {/* Live Camera Feed */}
      {hasPermission ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover z-0 opacity-80"
        />
      ) : hasPermission === false ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950 z-0 px-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-4">
            <AlertTriangle size={32} className="text-amber-400" />
          </div>
          <h3 className="text-white font-black text-lg mb-2">Camera Access Required</h3>
          <p className="text-slate-400 text-xs max-w-xs mb-5 leading-relaxed">
            Allow camera access to scan approaching BMTC bus LED boards. You can still preview the detection flow below.
          </p>
          <Link
            href="/"
            className="bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 border border-slate-700"
          >
            <ArrowLeft size={14} /> Back to Home
          </Link>
        </div>
      ) : null}

      {/* Top HUD */}
      <div className="relative z-20 flex justify-between items-start p-6 bg-gradient-to-b from-black/90 to-transparent pb-16">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-pulse" />
            <span className="text-[10px] font-bold tracking-widest text-teal-300 uppercase">
              Vision Assist Active
            </span>
          </div>
          <h2 className="text-2xl font-black text-white">Target: Route {targetRoute}</h2>
          <p className="text-xs font-bold text-slate-300">Towards {targetDestination}</p>
        </div>

        <Link
          href="/"
          aria-label="Exit Bus Lens"
          className="bg-black/50 backdrop-blur-md p-3 rounded-full border border-white/20 text-white hover:bg-black/70 transition-colors"
        >
          <X size={20} />
        </Link>
      </div>

      {/* Dynamic Scanning Reticle & Results */}
      <div className="relative z-20 flex-1 flex flex-col items-center justify-center p-6 pointer-events-none">
        <AnimatePresence mode="wait">
          {scanState === "scanning" && (
            <motion.div
              key="scanning"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.08 }}
              className="flex flex-col items-center"
            >
              <div className="relative w-64 h-32 border-2 border-teal-400/60 rounded-xl flex items-center justify-center overflow-hidden bg-teal-500/10 backdrop-blur-sm">
                <motion.div
                  animate={{ top: ["-10%", "110%"] }}
                  transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                  className="absolute left-0 right-0 h-0.5 bg-teal-400 shadow-[0_0_15px_rgba(20,184,166,1)]"
                />
                <ScanLine size={48} className="text-teal-400/40" />
              </div>
              <div className="mt-6 bg-black/70 backdrop-blur-md px-4 py-2 rounded-full border border-teal-500/40">
                <p className="text-xs font-mono text-teal-300 animate-pulse">Point at BMTC LED Board...</p>
              </div>
            </motion.div>
          )}

          {scanState === "detected_wrong" && (
            <motion.div
              key="wrong"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              className="flex flex-col items-center text-center"
            >
              <div className="w-28 h-28 bg-red-500/20 rounded-full border-4 border-red-500 flex items-center justify-center mb-5 shadow-[0_0_50px_rgba(239,68,68,0.5)]">
                <XCircle size={56} className="text-red-500" />
              </div>
              <div className="bg-red-950/95 backdrop-blur-xl border border-red-500 p-6 rounded-3xl shadow-2xl">
                <h3 className="text-2xl font-black text-white mb-1 uppercase tracking-wider">Wrong Bus</h3>
                <p className="text-sm font-bold text-red-300 mb-4">Do Not Board</p>
                <div className="bg-black/50 p-3 rounded-xl text-left border border-red-900">
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold mb-1">OCR Detected</p>
                  <p className="text-lg font-black text-white">Route 401K</p>
                  <p className="text-xs text-slate-300">Towards Yeshwanthpur</p>
                </div>
              </div>
            </motion.div>
          )}

          {scanState === "detected_correct" && (
            <motion.div
              key="correct"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center text-center pointer-events-auto"
            >
              <div className="w-28 h-28 bg-emerald-500/20 rounded-full border-4 border-emerald-500 flex items-center justify-center mb-5 shadow-[0_0_50px_rgba(16,185,129,0.5)]">
                <CheckCircle2 size={56} className="text-emerald-400" />
              </div>
              <div className="bg-emerald-950/95 backdrop-blur-xl border border-emerald-500 p-6 rounded-3xl shadow-2xl w-full max-w-sm">
                <h3 className="text-2xl font-black text-white mb-1 uppercase tracking-wider">Your Bus</h3>
                <p className="text-sm font-bold text-emerald-300 mb-4">Safe to Board</p>
                <div className="bg-black/50 p-3 rounded-xl text-left border border-emerald-900 mb-4">
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold mb-1">OCR Match</p>
                  <p className="text-lg font-black text-white">Route {targetRoute}</p>
                  <p className="text-xs text-slate-300">Towards {targetDestination}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleRescan}
                    className="bg-white/10 hover:bg-white/20 text-white font-bold px-3.5 py-3.5 rounded-xl text-xs flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    title="Scan Again"
                  >
                    <RefreshCcw size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateTicket}
                    className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-3.5 rounded-xl text-sm shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Bus size={18} /> Book E-Ticket (₹{ticketFare})
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Gradient for Contrast */}
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black to-transparent z-10 pointer-events-none" />
    </div>
  );
}
