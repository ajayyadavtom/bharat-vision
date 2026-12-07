"use client";

import { useEffect, useRef, useState } from "react";
import { ShieldAlert, ShieldCheck, Lock, EyeOff } from "lucide-react";
import { usePathname } from "next/navigation";
import { useAppStore } from "@/lib/store";

const SENSITIVE_ROUTES = ["/pass", "/metro", "/ncmc", "/lite", "/profile"];

export default function ScreenPrivacyGuard() {
  const pathname = usePathname();
  const {
    privacyScreenGuard,
    privacyStrictAppBlur,
    isSecurityShieldActive,
    securityShieldReason,
    triggerSecurityShield,
    clearSecurityShield,
  } = useAppStore();

  const [isExtendedScreen, setIsExtendedScreen] = useState(false);
  const [lockCooldownSec, setLockCooldownSec] = useState(0);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cooldownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const filePickerExemptUntilRef = useRef<number>(0);

  const isSensitiveRoute = SENSITIVE_ROUTES.some((route) =>
    pathname?.startsWith(route)
  );

  // Enforce timed lockouts when screenshot/recording/print shortcuts or APIs are triggered
  const engageTimedShield = (reason: string, durationMs = 4000) => {
    triggerSecurityShield(reason);
    setLockCooldownSec(Math.ceil(durationMs / 1000));

    if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current);

    cooldownIntervalRef.current = setInterval(() => {
      setLockCooldownSec((prev) => {
        if (prev <= 1) {
          if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    lockTimerRef.current = setTimeout(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && document.hasFocus()) {
        clearSecurityShield();
      }
      setLockCooldownSec(0);
    }, durationMs);
  };

  useEffect(() => {
    if (typeof window === "undefined" || typeof navigator === "undefined") return;

    // 1. Detect multi-monitor / external casting display where supported
    const updateScreenTopology = () => {
      try {
        const ext = Boolean((window.screen as unknown as { isExtended?: boolean })?.isExtended);
        setIsExtendedScreen(ext);
      } catch {
        setIsExtendedScreen(false);
      }
    };
    updateScreenTopology();

    // 2. Runtime Guard: Block browser Screen Sharing & Screen Recording APIs (getDisplayMedia)
    const mediaDevices = navigator.mediaDevices as MediaDevices & {
      __bvOriginalGetDisplayMedia?: MediaDevices["getDisplayMedia"];
      __bvOriginalGetUserMedia?: MediaDevices["getUserMedia"];
    };

    if (mediaDevices) {
      if (typeof mediaDevices.getDisplayMedia === "function" && !mediaDevices.__bvOriginalGetDisplayMedia) {
        const origDisplay = mediaDevices.getDisplayMedia.bind(mediaDevices);
        mediaDevices.__bvOriginalGetDisplayMedia = origDisplay;

        const blockedDisplayMedia = async () => {
          engageTimedShield(
            "Screen recording & video sharing (Display Capture) blocked by security policy.",
            4500
          );
          throw new DOMException(
            "Screen recording and video sharing are disabled by Bharat Vision Security Policy.",
            "NotAllowedError"
          );
        };

        try {
          Object.defineProperty(mediaDevices, "getDisplayMedia", {
            configurable: true,
            writable: true,
            value: blockedDisplayMedia,
          });
        } catch {
          try {
            mediaDevices.getDisplayMedia = blockedDisplayMedia;
          } catch {
            // Browser locked navigator.mediaDevices property; Permissions-Policy header handles it
          }
        }
      }

      if (typeof mediaDevices.getUserMedia === "function" && !mediaDevices.__bvOriginalGetUserMedia) {
        const origUserMedia = mediaDevices.getUserMedia.bind(mediaDevices);
        mediaDevices.__bvOriginalGetUserMedia = origUserMedia;

        const guardedGetUserMedia: MediaDevices["getUserMedia"] = async (constraints) => {
          const videoConstraint = constraints?.video as Record<string, unknown> | boolean | undefined;
          if (videoConstraint && typeof videoConstraint === "object") {
            const mandatory = (videoConstraint.mandatory || {}) as Record<string, unknown>;
            const source =
              videoConstraint.chromeMediaSource ||
              videoConstraint.mediaSource ||
              mandatory.chromeMediaSource ||
              mandatory.mediaSource;
            if (
              source === "desktop" ||
              source === "screen" ||
              source === "window" ||
              source === "tab" ||
              source === "application"
            ) {
              engageTimedShield(
                "Desktop/tab video capture blocked by Bharat Vision Security Policy.",
                4500
              );
              throw new DOMException(
                "Desktop screen video capture is not allowed.",
                "NotAllowedError"
              );
            }
          }
          return origUserMedia(constraints);
        };

        try {
          Object.defineProperty(mediaDevices, "getUserMedia", {
            configurable: true,
            writable: true,
            value: guardedGetUserMedia,
          });
        } catch {
          try {
            mediaDevices.getUserMedia = guardedGetUserMedia;
          } catch {
            // Non-writable mediaDevices
          }
        }
      }
    }

    // 3. Exempt brief OS file-picker dialog clicks (<input type="file">) from full-screen blur trap
    const handlePointerClickCapture = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const fileInput =
        target.tagName === "INPUT" && (target as HTMLInputElement).type === "file"
          ? target
          : target.closest('input[type="file"]');
      if (fileInput) {
        filePickerExemptUntilRef.current = Date.now() + 15000;
      }
    };

    // 4. Visibility, App Switcher & Focus Loss Protection
    const handleVisibilityChange = () => {
      if (pathname === "/login") return;
      if (!privacyScreenGuard && !isSensitiveRoute) return;
      if (document.visibilityState === "hidden") {
        if (Date.now() < filePickerExemptUntilRef.current && !isSensitiveRoute) return;
        triggerSecurityShield("Tab hidden / App switcher preview protected.");
      } else if (document.visibilityState === "visible" && lockCooldownSec === 0) {
        if (document.hasFocus()) {
          clearSecurityShield();
        }
      }
    };

    const handlePageHide = () => {
      if (pathname === "/login") return;
      if (!privacyScreenGuard && !isSensitiveRoute) return;
      triggerSecurityShield("Session backgrounded — screen redacted.");
    };

    const handleWindowBlur = () => {
      if (pathname === "/login" || !privacyScreenGuard) return;
      if (Date.now() < filePickerExemptUntilRef.current && !isSensitiveRoute) return;
      if (privacyStrictAppBlur || isSensitiveRoute) {
        triggerSecurityShield(
          "Window focus lost — screenshot, snipping & screen-share preview shielded."
        );
      }
    };

    const handleWindowFocus = () => {
      filePickerExemptUntilRef.current = 0;
      if (lockCooldownSec === 0 && !lockTimerRef.current) {
        clearSecurityShield();
      } else if (lockCooldownSec === 0) {
        clearSecurityShield();
      }
    };

    // 5. Screenshot, Screen Recording & Print Shortcut Interception (Capture Phase)
    const handleKeyGuard = (e: KeyboardEvent) => {
      if (!privacyScreenGuard && !isSensitiveRoute) return;

      const keyLower = (e.key || "").toLowerCase();
      const isPrintScreen =
        e.key === "PrintScreen" || e.code === "PrintScreen" || e.keyCode === 44;
      const isWinSnip = (e.metaKey || e.ctrlKey) && e.shiftKey && keyLower === "s";
      const isWinGameBarRec =
        (e.metaKey && e.altKey && keyLower === "r") ||
        (e.metaKey && !e.ctrlKey && !e.shiftKey && keyLower === "g");
      const isMacCapture =
        e.metaKey && e.shiftKey && ["3", "4", "5", "6"].includes(keyLower);
      const isPrintShortcut = (e.ctrlKey || e.metaKey) && keyLower === "p";
      const isSaveOrSource =
        (e.ctrlKey || e.metaKey) && !e.shiftKey && ["s", "u"].includes(keyLower);
      const isInspectDevTools =
        isSensitiveRoute &&
        (e.key === "F12" ||
          ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(keyLower)));

      if (
        isPrintScreen ||
        isWinSnip ||
        isWinGameBarRec ||
        isMacCapture ||
        isPrintShortcut ||
        isSaveOrSource ||
        isInspectDevTools
      ) {
        e.preventDefault();
        e.stopPropagation();

        if (isPrintScreen && navigator.clipboard?.writeText) {
          navigator.clipboard
            .writeText("Blocked by Bharat Vision Security Policy.")
            .catch(() => {});
        }

        const reason = isWinGameBarRec
          ? "Screen recording shortcut blocked."
          : isPrintShortcut
          ? "Print / PDF screen capture blocked."
          : isInspectDevTools
          ? "DOM inspection disabled on protected pass view."
          : "Screenshot capture attempt blocked.";

        engageTimedShield(reason, 4000);
      }
    };

    // 6. Block Print Dialog & Picture-in-Picture
    const handleBeforePrint = () => {
      engageTimedShield("Print / Save-to-PDF capture blocked by Security Policy.", 4000);
    };

    const handleEnterPiP = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      if (document.pictureInPictureElement && document.exitPictureInPicture) {
        document.exitPictureInPicture().catch(() => {});
      }
      engageTimedShield("Picture-in-Picture video detachment blocked.", 3500);
    };

    // 7. Block right-click & drag extraction on protected zones / sensitive routes
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const inProtected = Boolean(target?.closest(".bv-protected-surface"));
      if (inProtected || (privacyScreenGuard && isSensitiveRoute)) {
        e.preventDefault();
      }
    };

    const handleDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest(".bv-protected-surface") || isSensitiveRoute) {
        e.preventDefault();
      }
    };

    const handleCopy = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const isEditable =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable ||
        Boolean(target.closest(".select-text"));
      if (isEditable) return;

      if (target.closest(".bv-protected-surface") || (privacyScreenGuard && isSensitiveRoute)) {
        e.preventDefault();
        engageTimedShield("Copying protected pass/ticket data is restricted.", 2500);
      }
    };

    window.addEventListener("click", handlePointerClickCapture, true);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("keydown", handleKeyGuard, true);
    window.addEventListener("keyup", handleKeyGuard, true);
    window.addEventListener("beforeprint", handleBeforePrint);
    document.addEventListener("enterpictureinpicture", handleEnterPiP, true);
    document.addEventListener("contextmenu", handleContextMenu, true);
    document.addEventListener("dragstart", handleDragStart, true);
    document.addEventListener("copy", handleCopy, true);
    window.addEventListener("resize", updateScreenTopology);

    return () => {
      window.removeEventListener("click", handlePointerClickCapture, true);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener("keydown", handleKeyGuard, true);
      window.removeEventListener("keyup", handleKeyGuard, true);
      window.removeEventListener("beforeprint", handleBeforePrint);
      document.removeEventListener("enterpictureinpicture", handleEnterPiP, true);
      document.removeEventListener("contextmenu", handleContextMenu, true);
      document.removeEventListener("dragstart", handleDragStart, true);
      document.removeEventListener("copy", handleCopy, true);
      window.removeEventListener("resize", updateScreenTopology);
      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
      if (cooldownIntervalRef.current) clearInterval(cooldownIntervalRef.current);
    };
  }, [
    pathname,
    privacyScreenGuard,
    privacyStrictAppBlur,
    isSensitiveRoute,
    lockCooldownSec,
    triggerSecurityShield,
    clearSecurityShield,
  ]);

  if (!isSecurityShieldActive) {
    // Non-blocking multi-display awareness pill on sensitive routes only
    if (isExtendedScreen && isSensitiveRoute && privacyScreenGuard) {
      return (
        <div className="fixed bottom-20 md:bottom-4 right-4 z-[95] pointer-events-none">
          <div className="bg-slate-900/90 text-amber-300 border border-amber-500/40 px-3 py-1.5 rounded-full shadow-lg text-[10px] font-bold flex items-center gap-1.5 backdrop-blur-md">
            <EyeOff size={12} className="text-amber-400 shrink-0" />
            <span>External Display Active · Forensic Watermark Enforced</span>
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/98 backdrop-blur-2xl flex flex-col items-center justify-center p-6 text-center select-none bv-protected-surface"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="max-w-sm w-full bg-slate-900 border border-red-500/40 rounded-3xl p-6 shadow-2xl shadow-red-950/50 flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl bg-red-500/15 border border-red-500/40 flex items-center justify-center mb-4 relative">
          <ShieldAlert size={34} className="text-red-500 animate-pulse" />
          <Lock size={14} className="text-amber-400 absolute -bottom-1 -right-1 bg-slate-900 rounded-full p-0.5" />
        </div>

        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-red-400 bg-red-950/60 px-3 py-1 rounded-full border border-red-500/30 mb-3">
          Security Shield Enforced
        </span>

        <h2 className="text-xl font-black text-white mb-2">
          Screen Capture & Video Sharing Blocked
        </h2>

        <p className="text-xs text-slate-300 leading-relaxed mb-5">
          {securityShieldReason ||
            "Screenshots, screen recording, printing, and live video sharing are disabled to protect your transit passes and identity."}
        </p>

        <div className="w-full bg-slate-950/80 border border-slate-800 rounded-2xl p-3 mb-5 text-left space-y-1.5">
          <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-400">
            <ShieldCheck size={14} className="shrink-0" />
            <span>Display-Capture & Video-Share APIs Locked</span>
          </div>
          <p className="text-[10px] text-slate-400 pl-5">
            Sensitive QR payloads, NCMC numbers, and passes are redacted while protected mode is triggered.
          </p>
        </div>

        <button
          type="button"
          disabled={lockCooldownSec > 0}
          onClick={() => {
            if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
            setLockCooldownSec(0);
            clearSecurityShield();
          }}
          className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 text-white font-black text-xs transition-all cursor-pointer disabled:cursor-not-allowed active:scale-95"
        >
          {lockCooldownSec > 0
            ? `Locked for Security (${lockCooldownSec}s)...`
            : "Resume Protected Session"}
        </button>
      </div>
    </div>
  );
}
