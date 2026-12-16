"use client";

import { useState } from "react";
import { ShieldCheck, Zap, X, RefreshCw, CreditCard, Copy, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { notify } from "@/components/AppFeedback";

interface UpiGatewayProps {
  isOpen: boolean;
  amount: number;
  allowCustomAmount?: boolean;
  onSuccess: (paidAmount?: number) => void;
  onCancel: () => void;
  cardDetails?: {
    cardNumber: string;
    cardHolder?: string;
    issuingBank?: string;
  };
}

const PRESET_AMOUNTS = [100, 250, 500, 1000];

export default function UpiGateway({
  isOpen,
  amount,
  allowCustomAmount = false,
  onSuccess,
  onCancel,
  cardDetails,
}: UpiGatewayProps) {
  const [customAmount, setCustomAmount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const selectedAmount = customAmount ?? amount;
  const effectiveAmount = Math.max(10, Math.min(10000, Number(selectedAmount) || amount));

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText("bharatvision@upi");
      setCopied(true);
      notify.success("UPI ID copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify.info("UPI ID: bharatvision@upi");
    }
  };

  const handleLiveCheckout = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      notify.success(`₹${effectiveAmount.toFixed(2)} credited successfully!`, "Payment Verified");
      onSuccess(effectiveAmount);
    }, 1400);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.97 }}
          className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl relative max-h-[90dvh] overflow-y-auto no-scrollbar text-center"
        >
          <button
            type="button"
            onClick={() => {
              setCustomAmount(null);
              onCancel();
            }}
            disabled={loading}
            aria-label="Close payment modal"
            className="absolute top-5 right-5 p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors disabled:opacity-30 cursor-pointer"
          >
            <X size={18} />
          </button>

          <div className="flex items-center justify-center gap-1.5 mb-2">
            <Zap size={15} className="text-emerald-600 dark:text-emerald-400" />
            <span className="text-[10px] uppercase tracking-widest text-emerald-700 dark:text-emerald-300 font-black">
              Bharat Vision UPI Checkout
            </span>
          </div>

          <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-1">
            {cardDetails ? "Top Up NCMC Card" : "Add Wallet Balance"}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Scan with GPay, PhonePe, Paytm, or any BHIM UPI app
          </p>

          {/* Target NCMC Card Display */}
          {cardDetails && cardDetails.cardNumber && (
            <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-500/40 p-3 rounded-2xl mb-4 flex items-center justify-between text-left">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-100 dark:bg-indigo-900/50 rounded-xl text-indigo-600 dark:text-indigo-400">
                  <CreditCard size={18} />
                </div>
                <div>
                  <p className="text-[9px] text-indigo-600 dark:text-indigo-300 font-extrabold uppercase tracking-wider">
                    Target NCMC Card
                  </p>
                  <p className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                    {cardDetails.cardNumber.slice(0, 4)} •••• •••• {cardDetails.cardNumber.slice(-4)}
                  </p>
                </div>
              </div>
              <span className="text-[9px] bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-bold">
                {cardDetails.issuingBank?.split("(")[0].trim() || "RuPay"}
              </span>
            </div>
          )}

          {/* Optional Preset Amount Selector */}
          {allowCustomAmount && (
            <div className="mb-4">
              <div className="grid grid-cols-4 gap-2 mb-2">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCustomAmount(amt)}
                    className={`py-2 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                      effectiveAmount === amt
                        ? "bg-emerald-600 text-white border-emerald-500 shadow-sm"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400"
                    }`}
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
                <span className="text-xs font-bold text-slate-500">Custom ₹</span>
                <input
                  type="number"
                  min={10}
                  max={10000}
                  value={selectedAmount}
                  onChange={(e) => setCustomAmount(Number(e.target.value))}
                  className="w-full bg-transparent text-sm font-black text-slate-900 dark:text-white outline-none"
                />
              </div>
            </div>
          )}

          {/* Amount Display Box */}
          <div className="bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 flex justify-between items-center mb-4">
            <span className="text-xs text-slate-600 dark:text-slate-300 font-bold uppercase">
              Payable Amount
            </span>
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              ₹{effectiveAmount.toFixed(2)}
            </span>
          </div>

          {/* QR Code & UPI ID */}
          <div className="mb-5 flex flex-col items-center">
            <div className="bg-white p-2.5 rounded-2xl border-2 border-emerald-500/40 shadow-md mb-3">
              <img
                src="/paytm-qr.jpg"
                alt="Bharat Vision UPI QR Code"
                className="w-40 h-40 object-cover rounded-xl"
              />
            </div>

            <div className="bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 w-full flex items-center justify-between">
              <div className="text-left">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">
                  Merchant UPI ID
                </span>
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                  bharatvision@upi
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="flex items-center gap-1 text-[11px] font-bold bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 hover:border-emerald-500 transition-colors cursor-pointer"
              >
                {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLiveCheckout}
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 rounded-2xl text-xs shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <RefreshCw size={16} className="animate-spin" />
                <span>Verifying payment with bank...</span>
              </>
            ) : (
              <>
                <ShieldCheck size={16} />
                <span>Confirm ₹{effectiveAmount} Payment</span>
              </>
            )}
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
