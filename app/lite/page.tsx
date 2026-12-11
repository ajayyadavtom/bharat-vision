"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import QRCode from "react-qr-code";
import { BatteryWarning, WifiOff, ShieldAlert, Zap, ArrowLeft } from "lucide-react";
import Link from "next/link";

import { useAppStore } from "@/lib/store";
import ProtectedContentShield from "@/components/ProtectedContentShield";

const emptySubscribe = () => () => {};

export default function UltraLiteModeScreen() {
  const { userName } = useAppStore();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [tick, setTick] = useState<number>(() => Math.floor(Date.now() / 30000));
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const syncNetwork = () => setIsOnline(navigator.onLine);
    const initTimer = setTimeout(syncNetwork, 0);
    window.addEventListener("online", syncNetwork);
    window.addEventListener("offline", syncNetwork);

    const interval = setInterval(() => {
      setTick(Math.floor(Date.now() / 30000));
    }, 30000);

    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
      window.removeEventListener("online", syncNetwork);
      window.removeEventListener("offline", syncNetwork);
    };
  }, []);

  const displayUser = !userName || userName.toLowerCase() === "guest" ? "COMMUTER" : userName.toUpperCase();
  const qrPayload = mounted ? `BV-LITE-${displayUser}-${tick}-OFFLINE` : "";
  const timeStr = mounted ? new Date(tick * 30000).toLocaleTimeString("en-IN", { hour12: false }) : "--:--:--";

  const triggerLiteSos = () => {
    window.location.href = `sms:112?body=SOS%20EMERGENCY!%20Commuter%20requires%20immediate%20assistance.%20Sent%20via%20Bharat%20Vision%20Ultra-Lite%20Offline%20Protocol.`;
  };

  return (
    <div className="h-[100dvh] md:h-full overflow-y-auto no-scrollbar bg-black text-white px-4 py-8 pb-32 md:max-w-2xl md:mx-auto md:w-full md:py-10 font-mono flex flex-col gap-6 selection:bg-white selection:text-black [&>*]:shrink-0">
      {/* High-Contrast Header */}
      <div className="border-b-4 border-white pb-4 flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-widest text-white">Ultra-Lite</h1>
          <h2 className="text-base font-bold uppercase mt-1 text-amber-300">Low-Power Safe Mode</h2>
        </div>
        <Link
          href="/"
          className="bg-white text-black px-3 py-2 font-bold text-xs uppercase flex items-center gap-1 hover:bg-slate-200 transition-colors"
        >
          <ArrowLeft size={15} /> Exit
        </Link>
      </div>

      {/* System Status Blocks */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-black border-2 border-yellow-400 p-4">
          <div className="flex items-center gap-2 text-yellow-400 mb-2">
            <BatteryWarning size={20} />
            <span className="font-bold text-xs uppercase">Power Saver</span>
          </div>
          <p className="text-xl font-black text-white">ACTIVE</p>
          <p className="text-[10px] text-slate-300 uppercase mt-1">Animations: OFF</p>
        </div>

        <div className="bg-black border-2 border-red-500 p-4">
          <div className="flex items-center gap-2 text-red-400 mb-2">
            <WifiOff size={20} />
            <span className="font-bold text-xs uppercase">Network</span>
          </div>
          <p className="text-xl font-black text-white">{mounted ? (isOnline ? "LOW DATA" : "OFFLINE") : "SAFE"}</p>
          <p className="text-[10px] text-slate-300 uppercase mt-1">Map & GPS: OFF</p>
        </div>
      </div>

      {/* Static Offline QR Ticket */}
      <ProtectedContentShield label="Offline Transit Pass" watermarkId="LITE-QR" strict>
        <div className="bg-white text-black p-6 flex flex-col items-center justify-center border-4 border-slate-300">
          <div className="flex items-center gap-2 mb-4 w-full justify-center border-b-2 border-black pb-2">
            <Zap size={20} />
            <h3 className="font-black text-lg uppercase tracking-widest">Offline Pass</h3>
          </div>

          <div className="bg-white p-2">
            {qrPayload ? (
              <QRCode value={qrPayload} size={200} level="L" fgColor="#000000" bgColor="#FFFFFF" />
            ) : (
              <div className="w-[200px] h-[200px] flex items-center justify-center bg-slate-200">
                <span className="text-xs font-bold uppercase">Generating...</span>
              </div>
            )}
          </div>

          <div className="w-full mt-4 flex justify-between items-center text-xs font-bold uppercase">
            <span>{!userName || userName.toLowerCase() === "guest" ? "Commuter" : userName}</span>
            <span>{timeStr}</span>
          </div>
        </div>
      </ProtectedContentShield>

      {/* High-Contrast SOS Button */}
      <button
        type="button"
        onClick={triggerLiteSos}
        className="w-full bg-red-600 hover:bg-red-700 text-white font-black uppercase tracking-widest py-5 border-4 border-red-800 mt-auto flex items-center justify-center gap-3 active:scale-95 transition-transform cursor-pointer"
      >
        <ShieldAlert size={24} />
        SMS 112 SOS
      </button>
    </div>
  );
}
