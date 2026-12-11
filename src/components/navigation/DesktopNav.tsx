"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  Home, 
  Map as MapIcon, 
  QrCode, 
  MessageCircle, 
  ShieldAlert, 
  TrainFront, 
  Wallet, 
  Sun, 
  Moon, 
  Plus, 
  Crosshair, 
  User, 
  Bus,
  Settings,
  Navigation,
  Compass,
  Grid,
  ChevronDown
} from "lucide-react";
import { useTheme } from "next-themes";
import { useAppStore } from "@/lib/store";
import { getCityData, CITIES } from "@/lib/cityData";
import { requestBrowserLocation, reverseGeocodeCoordinates } from "@/lib/location";
import UpiGateway from "@/components/UpiGateway";

export default function DesktopNav() {
  const pathname = usePathname();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const {
    userName,
    walletBalance,
    currentCity,
    setCurrentCity,
    addMoney,
    profilePictureUrl,
    userLocation,
    setUserLocation,
  } = useAppStore();

  const cityData = getCityData(currentCity);
  const [mounted, setMounted] = useState(false);
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsLocationName, setGpsLocationName] = useState<string | null>(null);
  const [profileImgError, setProfileImgError] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  useEffect(() => {
    setProfileImgError(false);
  }, [profilePictureUrl]);

  // Client-side hydration safeguard
  useEffect(() => {
    setMounted(true);
  }, []);

  if (pathname === "/login") {
    return null;
  }

  const navLinks = [
    { name: "Home", shortName: "Home", href: "/", icon: Home },
    { name: "Live Track", shortName: "Track", href: "/track", icon: MapIcon },
    { name: "Navigation", shortName: "Nav", href: "/map", icon: Navigation },
    { name: "Namma Metro", shortName: "Metro", href: "/metro", icon: TrainFront },
    { name: "Pass & NCMC", shortName: "Pass", href: "/pass", icon: QrCode },
    { name: "SafeKeep", shortName: "Safety", href: "/safety", icon: ShieldAlert },
    { name: "Vanara AI", shortName: "Vanara AI", href: "/chat", icon: MessageCircle, isVanara: true },
  ];

  const handleAcquireLocation = async () => {
    try {
      setIsLocating(true);
      const coords = await requestBrowserLocation();
      const geoInfo = await reverseGeocodeCoordinates(coords.latitude, coords.longitude);
      const locName = geoInfo.locality || geoInfo.city || "Live Location";
      setGpsLocationName(locName);
      setUserLocation({
        coords: [coords.latitude, coords.longitude],
        locality: locName,
        city: geoInfo.city || "Bengaluru",
        isRealGps: coords.isRealGps,
        timestamp: Date.now(),
      });
    } catch (e) {
      console.warn("GPS acquire error:", e);
    } finally {
      setIsLocating(false);
    }
  };

  const handlePaymentSuccess = (paidAmount?: number) => {
    addMoney(paidAmount || 500);
    setIsTopUpOpen(false);
  };

  return (
    <>
      <header className="hidden md:flex sticky top-0 z-[110] w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-xs select-none">
        <div className="max-w-[1720px] mx-auto w-full px-3 sm:px-4 lg:px-6 xl:px-8 h-16 flex items-center justify-between gap-2 lg:gap-3 xl:gap-4">
          
          {/* Brand Identity & City Selection */}
          <div className="flex items-center gap-2 lg:gap-3 xl:gap-4 shrink-0">
            <Link href="/" className="flex items-center gap-2 group shrink-0">
              <div className="w-8 h-8 lg:w-9 lg:h-9 xl:w-10 xl:h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform shrink-0">
                <Bus size={18} className="text-white" />
              </div>
              <div className="flex flex-col shrink-0">
                <span className="font-black text-xs lg:text-sm xl:text-base tracking-tight text-slate-900 dark:text-white leading-none whitespace-nowrap">
                  BHARAT <span className="text-emerald-600 dark:text-emerald-400">VISION</span>
                </span>
              </div>
            </Link>

            {/* City & Live GPS Selector */}
            <div className="hidden lg:block h-5 w-px bg-slate-200 dark:bg-slate-800 shrink-0" />
            <div className="flex items-center gap-1 lg:gap-1.5 bg-slate-100 dark:bg-slate-800/80 px-1.5 lg:px-2 xl:px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700/60 shrink-0">
              <select
                value={userLocation?.isRealGps ? "gps" : currentCity}
                onChange={(e) => {
                  if (e.target.value === "gps") {
                    handleAcquireLocation();
                  } else {
                    setCurrentCity(e.target.value);
                  }
                }}
                className="text-xs font-bold text-slate-700 dark:text-slate-200 bg-transparent outline-none cursor-pointer pr-1 max-w-[80px] lg:max-w-[95px] xl:max-w-[130px] truncate"
              >
                {userLocation && (
                  <option value="gps" className="bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 font-bold">
                    📍 {userLocation.locality} ({userLocation.isRealGps ? "Live GPS" : "Live"})
                  </option>
                )}
                {Object.values(CITIES).map((c) => (
                  <option key={c.id} value={c.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {c.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleAcquireLocation}
                disabled={isLocating}
                title={userLocation?.locality ? `Live: ${userLocation.locality} (Click to refresh)` : "Detect Live Location"}
                className={`transition-all cursor-pointer shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded-lg active:scale-95 ${
                  isLocating
                    ? "text-amber-500 bg-amber-500/10"
                    : userLocation
                    ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                    : "text-slate-400 hover:text-emerald-500 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                }`}
              >
                <Crosshair size={13} className={isLocating ? "animate-spin text-emerald-500" : (userLocation ? "text-emerald-500" : "")} />
                <span className="hidden 2xl:inline text-[10px] font-extrabold tracking-tight">
                  {isLocating ? "Locating..." : userLocation ? (userLocation.isRealGps ? "GPS Active" : "Live") : "Detect"}
                </span>
              </button>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="flex items-center gap-0.5 lg:gap-1 xl:gap-1.5 flex-1 min-w-0 overflow-x-auto no-scrollbar py-1">
            <div className="flex items-center gap-0.5 lg:gap-1 xl:gap-1.5 mx-auto">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`flex items-center gap-1 lg:gap-1.5 px-1.5 lg:px-2 xl:px-2.5 py-1.5 rounded-xl text-[11px] lg:text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                      isActive
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {item.isVanara ? (
                      <img
                        src="/vanara-logo.png"
                        alt="Vanara AI"
                        className={`w-4 h-4 object-contain dark:invert shrink-0 ${isActive ? "opacity-100" : "opacity-70"}`}
                      />
                    ) : (
                      <Icon size={14} className="shrink-0" />
                    )}
                    <span>
                      <span className="hidden 2xl:inline">{item.name}</span>
                      <span className="inline 2xl:hidden">{item.shortName}</span>
                    </span>
                  </Link>
                );
              })}

              {/* Suite Overflow Dropdown for Secondary Tools */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMoreOpen((v) => !v)}
                  className="flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-all whitespace-nowrap cursor-pointer"
                >
                  <Grid size={13} />
                  <span>Suite</span>
                  <ChevronDown size={12} className={`transition-transform ${isMoreOpen ? "rotate-180" : ""}`} />
                </button>

                {isMoreOpen && (
                  <>
                    <div className="fixed inset-0 z-[115]" onClick={() => setIsMoreOpen(false)} />
                    <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2 z-[120] grid grid-cols-1 gap-0.5">
                      {[
                        { label: "Route Planner", sub: "Multi-modal bus guide", href: "/route" },
                        { label: "3D Live Radar", sub: "Mapbox fleet view", href: "/live" },
                        { label: "Auto & Cab (ONDC)", sub: "First/last mile rides", href: "/auto" },
                        { label: "NCMC Card Hub", sub: "RuPay card & NFC sync", href: "/ncmc" },
                        { label: "Civic Leaderboard", sub: "Karma ranks & rewards", href: "/leaderboard" },
                        { label: "Bus Lens Scanner", sub: "LED board assistant", href: "/lens" },
                        { label: "AR Wayfinder", sub: "Platform camera HUD", href: "/ar-nav" },
                        { label: "Ultra-Lite Mode", sub: "Zero-network fallback", href: "/lite" },
                        { label: "Transit Analytics", sub: "Surge & AC-150 stops", href: "/forecasting" },
                        { label: "Depot Command", sub: "Relief bus dispatch", href: "/depot" },
                        { label: "Conductor ETM", sub: "Pass & cash sync", href: "/conductor" },
                      ].map((entry) => (
                        <Link
                          key={entry.href}
                          href={entry.href}
                          onClick={() => setIsMoreOpen(false)}
                          className={`flex items-center justify-between px-3 py-2 rounded-xl text-left transition-colors ${
                            pathname === entry.href
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
                          }`}
                        >
                          <span className="text-xs font-bold">{entry.label}</span>
                          <span className="text-[10px] text-slate-400 font-medium">{entry.sub}</span>
                        </Link>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </nav>

          {/* Desktop User Telemetry & Actions */}
          <div className="flex items-center gap-1.5 lg:gap-2 xl:gap-2.5 shrink-0">
            {/* Wallet Widget */}
            <div className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 pl-2 lg:pl-2.5 pr-1 py-1 rounded-xl shrink-0">
              <Wallet size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="text-left shrink-0">
                <span className="text-[11px] font-black text-emerald-800 dark:text-emerald-200 block leading-none whitespace-nowrap">
                  ₹{(walletBalance || 0).toFixed(2)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsTopUpOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-1.5 lg:px-2 py-0.5 text-[10px] font-black tracking-tight transition-colors flex items-center gap-0.5 cursor-pointer shadow-xs active:scale-95 shrink-0 whitespace-nowrap"
              >
                <Plus size={11} /> Top Up
              </button>
            </div>

            {/* Dark / Light Theme Toggle */}
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer border border-slate-200 dark:border-slate-700 shrink-0"
              title="Toggle Theme"
            >
              {mounted && resolvedTheme === "dark" ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} className="text-slate-700 dark:text-slate-300" />}
            </button>

            {/* Settings & Notifications Link */}
            <Link
              href="/settings"
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors border shrink-0 ${
                pathname === "/settings"
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                  : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
              }`}
              title="Settings & Notifications"
            >
              <Settings size={15} />
            </Link>

            {/* User Profile Avatar Link */}
            <Link
              href="/profile"
              className="flex items-center gap-1.5 lg:gap-2 pl-0.5 group shrink-0"
              title="View Profile & Transit Pass"
            >
              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 border-2 border-emerald-500/40 overflow-hidden flex items-center justify-center group-hover:border-emerald-500 transition-colors shrink-0 shadow-xs">
                {profilePictureUrl && !profileImgError ? (
                  <img
                    src={profilePictureUrl}
                    alt={userName || "User"}
                    referrerPolicy="no-referrer"
                    crossOrigin="anonymous"
                    className="w-full h-full object-cover"
                    onError={() => setProfileImgError(true)}
                  />
                ) : (
                  <User size={16} className="text-slate-600 dark:text-slate-300" />
                )}
              </div>
              <span className="hidden lg:inline text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors whitespace-nowrap">
                {userName ? (userName.toLowerCase() === "guest" ? "Commuter" : userName.split(" ")[0]) : "Commuter"}
              </span>
            </Link>
          </div>

        </div>
      </header>

      {/* Top Up UPI Gateway Modal */}
      {isTopUpOpen && (
        <UpiGateway
          isOpen={isTopUpOpen}
          amount={500}
          allowCustomAmount
          onSuccess={handlePaymentSuccess}
          onCancel={() => setIsTopUpOpen(false)}
        />
      )}
    </>
  );
}
