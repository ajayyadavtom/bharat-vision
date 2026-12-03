"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck, Lock } from "lucide-react";
import { useAppStore } from "@/lib/store";

interface ProtectedContentShieldProps {
  children: React.ReactNode;
  label?: string;
  watermarkId?: string;
  /** Always lock this surface on blur/hide even if global blur setting is toggled off */
  strict?: boolean;
  className?: string;
  compact?: boolean;
}

export default function ProtectedContentShield({
  children,
  label = "Protected Transit Pass",
  watermarkId,
  strict = true,
  className = "",
  compact = false,
}: ProtectedContentShieldProps) {
  const { userName, isSecurityShieldActive, securityShieldReason, clearSecurityShield } =
    useAppStore();

  const [localRedacted, setLocalRedacted] = useState(false);
  const [localReason, setLocalReason] = useState<string | null>(null);
  const [liveClock, setLiveClock] = useState<string>("");

  // Continuous live second ticker (defeats static screenshot / paused video replay)
  useEffect(() => {
    const updateClock = () => {
      setLiveClock(
        new Date().toLocaleTimeString("en-IN", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  // Local fail-safe listeners directly guarding sensitive card / QR DOM nodes
  useEffect(() => {
    if (typeof window === "undefined" || !strict) return;

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        setLocalRedacted(true);
        setLocalReason("App backgrounded — capture blocked.");
      } else if (document.hasFocus()) {
        setLocalRedacted(false);
        setLocalReason(null);
      }
    };

    const handleBlur = () => {
      setLocalRedacted(true);
      setLocalReason("Window inactive — screenshot & video sharing redacted.");
    };

    const handleFocus = () => {
      setLocalRedacted(false);
      setLocalReason(null);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, [strict]);

  const isRedacted = isSecurityShieldActive || localRedacted;
  const displayReason =
    securityShieldReason ||
    localReason ||
    "Screenshots, screen recording, and video sharing are blocked.";

  const cleanUser =
    userName && userName.toLowerCase() !== "guest" ? userName.toUpperCase() : "COMMUTER";
  const watermarkTag = `${cleanUser} · ${watermarkId || "BV-SECURE"} · ${liveClock || "LIVE"}`;

  return (
    <div
      className={`relative overflow-hidden bv-protected-surface select-none print:hidden ${className}`}
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {/* Underlying Sensitive Content: hidden from layout/compositor paint when redacted */}
      <div
        aria-hidden={isRedacted}
        className={`transition-opacity duration-150 ${
          isRedacted ? "invisible opacity-0 pointer-events-none" : "visible opacity-100"
        }`}
      >
        {children}
      </div>

      {/* Live Kinetic Anti-Record Forensic Watermark Overlay */}
      {!isRedacted && (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {/* Top-right live anti-replay pulse clock */}
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1 bg-slate-950/75 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full text-[9px] font-mono font-black tracking-wider backdrop-blur-xs shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            <span>ANTI-REC · {liveClock || "--:--:--"}</span>
          </div>

          {/* Moving repeating watermark pattern */}
          <div className="bv-watermark-drift absolute -inset-12 flex flex-col justify-around opacity-[0.06] dark:opacity-[0.09]">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="whitespace-nowrap text-[11px] font-black tracking-[0.28em] text-slate-900 dark:text-white uppercase"
              >
                {`${watermarkTag}   •   ${watermarkTag}   •   ${watermarkTag}`}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Opaque Capture-Blocking Overlay */}
      {isRedacted && (
        <div
          className={`absolute inset-0 z-30 bg-slate-950 flex flex-col items-center justify-center text-center border-2 border-red-500/60 rounded-[inherit] ${
            compact ? "p-3" : "p-6"
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/40 flex items-center justify-center mb-3">
            <ShieldAlert size={compact ? 22 : 28} className="text-red-500 animate-pulse" />
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-red-400 mb-1">
            <Lock size={11} />
            <span>{label} Locked</span>
          </div>
          <p className="text-xs font-bold text-white max-w-xs leading-snug mb-3">
            {displayReason}
          </p>
          <button
            type="button"
            onClick={() => {
              setLocalRedacted(false);
              setLocalReason(null);
              clearSecurityShield();
            }}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <ShieldCheck size={13} />
            <span>Tap to Unlock</span>
          </button>
        </div>
      )}
    </div>
  );
}
