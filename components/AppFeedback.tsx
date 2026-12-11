"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from "lucide-react";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
  durationMs?: number;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
}

interface ConfirmRequest extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

type ToastListener = (toast: ToastItem) => void;
type ConfirmListener = (req: ConfirmRequest) => void;

const toastListeners = new Set<ToastListener>();
const confirmListeners = new Set<ConfirmListener>();

function emitToast(toast: Omit<ToastItem, "id">) {
  const item: ToastItem = {
    ...toast,
    id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  };
  toastListeners.forEach((fn) => fn(item));
}

export const notify = {
  success: (message: string, title?: string, durationMs = 3600) =>
    emitToast({ message, title, variant: "success", durationMs }),
  error: (message: string, title?: string, durationMs = 4500) =>
    emitToast({ message, title, variant: "error", durationMs }),
  warning: (message: string, title?: string, durationMs = 4000) =>
    emitToast({ message, title, variant: "warning", durationMs }),
  info: (message: string, title?: string, durationMs = 3500) =>
    emitToast({ message, title, variant: "info", durationMs }),
};

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  if (confirmListeners.size === 0 && typeof window !== "undefined") {
    return Promise.resolve(window.confirm(`${options.title}\n\n${options.message}`));
  }
  return new Promise<boolean>((resolve) => {
    confirmListeners.forEach((fn) => fn({ ...options, resolve }));
  });
}

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    bg: string;
    border: string;
    iconColor: string;
    Icon: React.ComponentType<{ size?: number; className?: string }>;
  }
> = {
  success: {
    bg: "bg-white/95 dark:bg-slate-900/95",
    border: "border-emerald-300 dark:border-emerald-500/40",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    Icon: CheckCircle2,
  },
  error: {
    bg: "bg-white/95 dark:bg-slate-900/95",
    border: "border-red-300 dark:border-red-500/40",
    iconColor: "text-red-600 dark:text-red-400",
    Icon: XCircle,
  },
  warning: {
    bg: "bg-white/95 dark:bg-slate-900/95",
    border: "border-amber-300 dark:border-amber-500/40",
    iconColor: "text-amber-600 dark:text-amber-400",
    Icon: AlertTriangle,
  },
  info: {
    bg: "bg-white/95 dark:bg-slate-900/95",
    border: "border-sky-300 dark:border-sky-500/40",
    iconColor: "text-sky-600 dark:text-sky-400",
    Icon: Info,
  },
};

export default function AppFeedbackHost() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);

  useEffect(() => {
    const onToast: ToastListener = (toast) => {
      setToasts((prev) => [...prev.slice(-3), toast]);
      const timeout = toast.durationMs ?? 3600;
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, timeout);
    };

    const onConfirm: ConfirmListener = (req) => {
      setConfirmReq(req);
    };

    toastListeners.add(onToast);
    confirmListeners.add(onConfirm);

    return () => {
      toastListeners.delete(onToast);
      confirmListeners.delete(onConfirm);
    };
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleConfirmChoice = (accepted: boolean) => {
    if (!confirmReq) return;
    confirmReq.resolve(accepted);
    setConfirmReq(null);
  };

  return (
    <>
      {/* Non-blocking Toast Viewport */}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 left-4 md:left-auto md:w-96 z-[9998] flex flex-col gap-2 pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const style = VARIANT_STYLES[toast.variant];
            const Icon = style.Icon;
            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: -16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className={`pointer-events-auto ${style.bg} backdrop-blur-xl border ${style.border} rounded-2xl p-3.5 shadow-xl flex items-start gap-3`}
              >
                <Icon size={18} className={`${style.iconColor} shrink-0 mt-0.5`} />
                <div className="flex-1 min-w-0">
                  {toast.title && (
                    <p className="text-xs font-black text-slate-900 dark:text-white leading-tight mb-0.5">
                      {toast.title}
                    </p>
                  )}
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-200 leading-snug break-words">
                    {toast.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-0.5 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <X size={14} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Professional In-App Confirmation Modal */}
      <AnimatePresence>
        {confirmReq && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              role="dialog"
              aria-modal="true"
              className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl"
            >
              <div className="flex items-start gap-3 mb-3">
                <div
                  className={`p-2.5 rounded-2xl shrink-0 ${
                    confirmReq.tone === "danger"
                      ? "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400"
                      : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug">
                    {confirmReq.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {confirmReq.message}
                  </p>
                </div>
              </div>

              <div className="flex gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => handleConfirmChoice(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                >
                  {confirmReq.cancelLabel || "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmChoice(true)}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-black text-white shadow-md transition-all active:scale-95 cursor-pointer ${
                    confirmReq.tone === "danger"
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  {confirmReq.confirmLabel || "Confirm"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
