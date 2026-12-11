"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, ArrowUp, X, Scan, ShieldCheck, VideoOff, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";

export default function ARNavigatorScreen() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [distance, setDistance] = useState(120);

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
        console.warn("Camera access denied or unavailable:", err);
        if (isMounted) setHasPermission(false);
      }
    };

    startCamera();

    const interval = setInterval(() => {
      setDistance((prev) => (prev > 5 ? prev - 2 : 0));
    }, 2000);

    return () => {
      isMounted = false;
      clearInterval(interval);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[200] bg-slate-950 text-white overflow-hidden flex flex-col font-sans">
      {/* Live Camera Feed Background */}
      {hasPermission ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover z-0"
        />
      ) : hasPermission === false ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950 z-0 px-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-4">
            <VideoOff size={32} className="text-slate-400" />
          </div>
          <h3 className="text-white font-black text-lg mb-2">Camera Access Required</h3>
          <p className="text-slate-400 text-xs max-w-xs mb-6 leading-relaxed">
            Allow camera permissions in your browser settings to overlay live AR platform directions.
          </p>
          <Link
            href="/"
            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-5 py-2.5 rounded-xl flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft size={14} /> Back to Home
          </Link>
        </div>
      ) : null}

      {/* AR Gradient Overlays for Readability */}
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/80 to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/90 to-transparent z-10 pointer-events-none" />

      {/* Top HUD Overlay */}
      <div className="relative z-20 flex justify-between items-start p-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
            <span className="text-[10px] font-bold tracking-widest text-white uppercase drop-shadow-md">
              Live AR Wayfinder
            </span>
          </div>
          <h2 className="text-2xl font-black text-white drop-shadow-lg">Platform 3</h2>
          <p className="text-xs font-bold text-teal-300 drop-shadow-md">Purple Line Towards Whitefield</p>
        </div>

        <Link
          href="/"
          aria-label="Exit AR Wayfinder"
          className="bg-black/50 backdrop-blur-md p-3 rounded-full border border-white/20 text-white hover:bg-black/70 transition-colors"
        >
          <X size={20} />
        </Link>
      </div>

      {/* Center AR Waypoint Marker */}
      {hasPermission && (
        <div className="relative z-20 flex-1 flex flex-col items-center justify-center pointer-events-none">
          <motion.div
            initial={{ opacity: 0, scale: 0.5, y: 50 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="flex flex-col items-center"
          >
            <motion.div
              animate={{ y: [-10, 10, -10] }}
              transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
              className="bg-teal-400/20 backdrop-blur-md p-4 rounded-full border-2 border-teal-400 shadow-[0_0_30px_rgba(20,184,166,0.6)] mb-4"
            >
              <ArrowUp size={48} className="text-teal-300 drop-shadow-lg" />
            </motion.div>

            <div className="bg-black/70 backdrop-blur-md border border-teal-400/50 px-6 py-3 rounded-2xl flex flex-col items-center">
              <span className="text-[10px] text-teal-300 font-bold uppercase tracking-widest mb-1">
                Distance to Target
              </span>
              <span className="text-4xl font-black text-white tabular-nums tracking-tighter">
                {distance} <span className="text-lg text-slate-300">m</span>
              </span>
            </div>
          </motion.div>

          <Scan size={300} className="absolute text-white/10" strokeWidth={1} />
        </div>
      )}

      {/* Bottom HUD Information */}
      <div className="relative z-20 p-6 mt-auto">
        <div className="bg-slate-900/85 backdrop-blur-xl border border-white/15 p-5 rounded-3xl shadow-2xl flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-indigo-500/20 p-3 rounded-xl border border-indigo-500/30">
              <MapPin size={24} className="text-indigo-400" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Majestic Interchange</h4>
              <p className="text-xs text-slate-300 mt-0.5">Proceed straight towards Concourse A</p>
            </div>
          </div>

          <div className="flex flex-col items-end">
            <ShieldCheck size={18} className="text-emerald-400 mb-1" />
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Secure Path</span>
          </div>
        </div>
      </div>
    </div>
  );
}
