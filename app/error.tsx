"use client";

import { useEffect } from "react";
import { RefreshCcw, ShieldAlert, LogIn } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App runtime error:", error);

    // Auto-clear stale Service Worker caches once on chunk mismatch errors
    const msg = error?.message || "";
    if (
      (msg.includes("ChunkLoadError") || msg.includes("Loading chunk") || msg.includes("dynamically imported module")) &&
      typeof window !== "undefined"
    ) {
      try {
        const alreadyRetried = sessionStorage.getItem("bv-chunk-retried");
        if (!alreadyRetried) {
          sessionStorage.setItem("bv-chunk-retried", "true");
          if ("caches" in window && window.caches) {
            window.caches.keys().then((names) => Promise.all(names.map((n) => window.caches.delete(n)))).finally(() => {
              globalThis.location.reload();
            });
          } else {
            globalThis.location.reload();
          }
        }
      } catch {
        globalThis.location.reload();
      }
    }
  }, [error]);

  const handleHardReset = async () => {
    try {
      if ("caches" in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {}
    window.location.href = "/login";
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-sm w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center text-amber-600 dark:text-amber-400 mb-4">
          <ShieldAlert size={28} />
        </div>
        <h2 className="text-lg font-black text-slate-900 dark:text-white mb-1.5">
          Session Refresh Needed
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 mb-5 leading-relaxed">
          A temporary script or cache hiccup prevented this view from loading.
        </p>
        <div className="w-full flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => reset()}
            className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCcw size={15} /> Try Again
          </button>
          <button
            type="button"
            onClick={handleHardReset}
            className="w-full py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn size={15} /> Clear Cache & Open Login
          </button>
        </div>
      </div>
    </div>
  );
}
