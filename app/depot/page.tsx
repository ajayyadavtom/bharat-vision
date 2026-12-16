"use client";

import { useState } from "react";
import { Users, Radio, CheckCircle2, TrendingUp, ShieldAlert, RefreshCw, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";

interface CorridorTelemetry {
  route: string;
  corridor: string;
  activeBuses: number;
  passengerCount: number;
  surgeStatus: "Normal" | "Elevated Surge" | "Critical Overflow";
}

export default function DepotDashboard() {
  const [corridors, setCorridors] = useState<CorridorTelemetry[]>([
    { route: "500D", corridor: "Hebbal ⇄ Silk Board", activeBuses: 14, passengerCount: 1180, surgeStatus: "Critical Overflow" },
    { route: "250", corridor: "Yelahanka ⇄ Majestic", activeBuses: 8, passengerCount: 650, surgeStatus: "Elevated Surge" },
    { route: "335E", corridor: "ITPL ⇄ Majestic", activeBuses: 12, passengerCount: 420, surgeStatus: "Normal" },
    { route: "401K", corridor: "Yelahanka ⇄ Yeshwanthpur", activeBuses: 6, passengerCount: 290, surgeStatus: "Normal" },
  ]);

  const [dispatchedLogs, setDispatchedLogs] = useState<string[]>([]);
  const [loadingRoute, setLoadingRoute] = useState<string | null>(null);

  const handleDispatchReliefBus = (route: string) => {
    setLoadingRoute(route);
    setTimeout(() => {
      setCorridors(prev =>
        prev.map(c => c.route === route ? { ...c, surgeStatus: "Normal", passengerCount: Math.round(c.passengerCount * 0.7) } : c)
      );
      setDispatchedLogs(prev => [`[${new Date().toLocaleTimeString()}] Relief feeder bus dispatched for Route ${route}. ETM conductors notified.`, ...prev]);
      setLoadingRoute(null);
    }, 1200);
  };

  const totalActiveBuses = corridors.reduce((sum, c) => sum + c.activeBuses, 0);
  const totalPassengers = corridors.reduce((sum, c) => sum + c.passengerCount, 0);
  const surgeZonesCount = corridors.filter((c) => c.surgeStatus !== "Normal").length;

  return (
    <div className="flex flex-col h-full overflow-y-auto no-scrollbar pb-8 bg-slate-50 dark:bg-slate-950 px-4 pt-6 md:max-w-4xl lg:max-w-5xl md:mx-auto md:w-full md:px-10 xl:px-14 [&>*]:shrink-0">
      
      {/* Header */}
      <div className="mb-6 flex justify-between items-start gap-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-xs shrink-0" aria-label="Back to Home">
            <ArrowLeft size={18} className="text-slate-700 dark:text-slate-200" />
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
              <h1 className="text-[10px] uppercase tracking-widest text-red-600 dark:text-red-400 font-bold">Depot Command Center</h1>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">Surge Telemetry</h2>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl shadow-xs text-right">
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase block">System Status</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-black text-xs flex items-center gap-1">
            <Radio size={12} className="animate-pulse" /> Live Feed Active
          </span>
        </div>
      </div>

      {/* Overview Metrics Cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-6">
        <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between shadow-xs min-w-0">
          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase truncate">Active Fleet</p>
          <p className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white mt-2">{totalActiveBuses} Buses</p>
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-1">Operational</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between shadow-xs min-w-0">
          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase truncate">Total Pax</p>
          <p className="text-lg sm:text-2xl font-black text-teal-700 dark:text-teal-400 mt-2">{totalPassengers.toLocaleString("en-IN")}</p>
          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold mt-1">Peak Load</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between shadow-xs min-w-0">
          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase truncate">Surge Zones</p>
          <p className={`text-lg sm:text-2xl font-black mt-2 ${surgeZonesCount > 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}>
            {surgeZonesCount} {surgeZonesCount === 1 ? "Route" : "Routes"}
          </p>
          <span className={`text-[10px] font-bold mt-1 ${surgeZonesCount > 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}>
            {surgeZonesCount > 0 ? "Action Needed" : "All Clear"}
          </span>
        </div>
      </div>

      {/* Corridor Surge Monitoring List */}
      <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
        <TrendingUp size={18} className="text-teal-600 dark:text-brand-accent" /> Corridor Density & Relief Dispatch
      </h3>

      <div className="flex flex-col gap-4 mb-6">
        {corridors.map((corridor, idx) => (
          <motion.div 
            key={idx}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-4 rounded-2xl border backdrop-blur-md transition-all ${
              corridor.surgeStatus === "Critical Overflow" 
                ? "bg-red-50/70 dark:bg-red-950/20 border-red-300 dark:border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.15)]" 
                : corridor.surgeStatus === "Elevated Surge"
                ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-500/40"
                : "bg-surface-dark border-slate-200 dark:border-surface-dark"
            }`}
          >
            <div className="flex justify-between items-start mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="bg-teal-100 text-teal-800 dark:bg-brand-dark dark:text-brand-accent font-black text-xs px-2 py-0.5 rounded border border-teal-300 dark:border-brand-base">
                    Route {corridor.route}
                  </span>
                  <span className="text-xs text-slate-700 dark:text-gray-300 font-semibold">{corridor.corridor}</span>
                </div>
              </div>
              <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full border ${
                corridor.surgeStatus === "Critical Overflow" 
                  ? "bg-red-100 text-red-700 border-red-300 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500" 
                  : corridor.surgeStatus === "Elevated Surge"
                  ? "bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500"
                  : "bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500"
              }`}>
                {corridor.surgeStatus}
              </span>
            </div>

            <div className="flex justify-between items-center bg-surface-black p-3 rounded-xl border border-slate-200 dark:border-surface-dark mb-3">
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-gray-300">
                <Users size={14} className="text-teal-600 dark:text-brand-accent" />
                <span>Passenger Load: <strong className="text-slate-900 dark:text-white">{corridor.passengerCount} pax</strong></span>
              </div>
              <div className="text-xs text-slate-600 dark:text-gray-400">
                Active Fleet: <strong className="text-slate-900 dark:text-white">{corridor.activeBuses} units</strong>
              </div>
            </div>

            {corridor.surgeStatus !== "Normal" && (
              <button
                onClick={() => handleDispatchReliefBus(corridor.route)}
                disabled={loadingRoute === corridor.route}
                className="w-full bg-red-500 text-white font-bold py-2.5 rounded-xl text-xs shadow-lg active:scale-95 transition-transform flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loadingRoute === corridor.route ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Broadcasting ETM Chime & Dispatching...</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert size={14} />
                    <span>Trigger Conductor ETM Chime & Dispatch Relief Bus</span>
                  </>
                )}
              </button>
            )}
          </motion.div>
        ))}
      </div>

      {/* Dispatched Audit Logs */}
      {dispatchedLogs.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-2">Command Audit Logs</h3>
          <div className="bg-surface-dark p-4 rounded-2xl border border-slate-200 dark:border-surface-dark flex flex-col gap-2 font-mono text-[11px]">
            {dispatchedLogs.map((log, index) => (
              <div key={index} className="text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                <CheckCircle2 size={12} />
                <span>{log}</span>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}