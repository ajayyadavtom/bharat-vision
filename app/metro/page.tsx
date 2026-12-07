"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import { 
  TrainFront, 
  MapPin, 
  Clock, 
  ArrowRightLeft, 
  Sparkles, 
  CheckCircle2, 
  Ticket, 
  Wallet, 
  ChevronDown, 
  ChevronUp, 
  ChevronLeft,
  ChevronRight,
  Navigation, 
  Search, 
  X, 
  Compass,
  Users,
  QrCode,
  Plus,
  Minus,
  ShieldCheck,
  RefreshCcw
} from "lucide-react";
import QRCode from "react-qr-code";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore, TransitTicketRecord } from "@/lib/store";
import metroData from "@/data/namma_metro.json";
import { calculateMetroTrip, MetroStationNode } from "@/lib/metroRouter";
import ProtectedContentShield from "@/components/ProtectedContentShield";

// Dynamic import of Leaflet Metro Map (Client-side only)
const MetroMap = dynamic(() => import("@/components/MetroMap"), { 
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-slate-100 dark:bg-slate-900 animate-pulse rounded-3xl flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 font-bold">
      <TrainFront className="text-purple-500 animate-bounce mr-2" size={20} />
      Loading Namma Metro Map...
    </div>
  )
});

type LineFilterKey = "All" | "Purple" | "Green" | "Yellow" | "Blue" | "Pink";

export default function MetroScreen() {
  const { walletBalance, deductBalance, fetchUserData, activeTickets, addActiveTickets, markTicketValidated } = useAppStore();
  const ALL_STATIONS: MetroStationNode[] = metroData.stations;

  // Real BMRCL Lines
  const purpleStations = useMemo(
    () => ALL_STATIONS.filter((s) => s.lines.includes("Purple")),
    [ALL_STATIONS]
  );
  const greenStations = useMemo(
    () => ALL_STATIONS.filter((s) => s.lines.includes("Green")),
    [ALL_STATIONS]
  );
  const yellowStations = useMemo(
    () => ALL_STATIONS.filter((s) => s.lines.includes("Yellow")),
    [ALL_STATIONS]
  );
  const blueStations = useMemo(
    () => ALL_STATIONS.filter((s) => s.lines.includes("Blue")),
    [ALL_STATIONS]
  );
  const pinkStations = useMemo(
    () => ALL_STATIONS.filter((s) => s.lines.includes("Pink")),
    [ALL_STATIONS]
  );

  const [activeLineFilter, setActiveLineFilter] = useState<LineFilterKey>("All");
  const [origin, setOrigin] = useState<string>("indiranagar");
  const [destination, setDestination] = useState<string>("majestic");
  const [stationSearch, setStationSearch] = useState<string>("");
  const [bookedToken, setBookedToken] = useState<string | null>(null);
  const [ticketQuantity, setTicketQuantity] = useState<number>(1);
  const [activeTokenList, setActiveTokenList] = useState<TransitTicketRecord[]>([]);
  const [selectedPaxIndex, setSelectedPaxIndex] = useState<number>(0);
  const [showStationList, setShowStationList] = useState(false);

  // Real-Time BMRCL GTFS Timetable & Live Departure State
  const [liveGtfsPlan, setLiveGtfsPlan] = useState<any>(null);
  const [isFetchingGtfsPlan, setIsFetchingGtfsPlan] = useState<boolean>(false);
  const [countdownSecs, setCountdownSecs] = useState<number | null>(null);

  // Line filter pill horizontal scroll, touch-pan, and drag compatibility
  const lineTabsRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const isPointerDownRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);
  const hasDraggedRef = useRef(false);

  const checkLineTabsScroll = useCallback(() => {
    const el = lineTabsRef.current;
    if (!el) return;
    const hasLeft = el.scrollLeft > 4;
    const hasRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setCanScrollLeft(hasLeft);
    setCanScrollRight(hasRight);
  }, []);

  useEffect(() => {
    const el = lineTabsRef.current;
    if (!el) return;
    checkLineTabsScroll();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        checkLineTabsScroll();
      });
      ro.observe(el);
    }

    const raf = requestAnimationFrame(checkLineTabsScroll);
    const timer = setTimeout(checkLineTabsScroll, 200);

    el.addEventListener("scroll", checkLineTabsScroll, { passive: true });
    window.addEventListener("resize", checkLineTabsScroll);
    return () => {
      if (ro) ro.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      el.removeEventListener("scroll", checkLineTabsScroll);
      window.removeEventListener("resize", checkLineTabsScroll);
    };
  }, [checkLineTabsScroll]);

  // Automatically scroll selected line filter into view (e.g. Pink Line)
  useEffect(() => {
    const el = lineTabsRef.current;
    if (!el) return;
    const selectedBtn = el.querySelector(`[data-line-filter="${activeLineFilter}"]`) as HTMLElement;
    if (selectedBtn) {
      selectedBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [activeLineFilter]);

  const scrollLineTabs = (direction: "left" | "right") => {
    const el = lineTabsRef.current;
    if (!el) return;
    const amount = direction === "left" ? -160 : 160;
    el.scrollBy({ left: amount, behavior: "smooth" });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = lineTabsRef.current;
    if (!el) return;
    isPointerDownRef.current = true;
    hasDraggedRef.current = false;
    startXRef.current = e.clientX;
    scrollLeftRef.current = el.scrollLeft;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    const el = lineTabsRef.current;
    if (!el) return;
    const deltaX = e.clientX - startXRef.current;
    if (Math.abs(deltaX) > 4) {
      hasDraggedRef.current = true;
    }
    el.scrollLeft = scrollLeftRef.current - deltaX;
  };

  const handlePointerUp = () => {
    isPointerDownRef.current = false;
  };

  useEffect(() => {
    fetchUserData();
  }, [fetchUserData]);

  const originStation = ALL_STATIONS.find((s) => s.id === origin) || ALL_STATIONS[0];
  const destStation = ALL_STATIONS.find((s) => s.id === destination) || ALL_STATIONS[1];

  // Fetch real-time BMRCL GTFS timetable whenever origin or destination changes
  useEffect(() => {
    let isCurrent = true;
    async function fetchPlan() {
      if (!originStation || !destStation || originStation.id === destStation.id) {
        setLiveGtfsPlan(null);
        setCountdownSecs(null);
        return;
      }
      setIsFetchingGtfsPlan(true);
      try {
        const res = await fetch(
          `/api/metro/plan?fromStation=${encodeURIComponent(originStation.id)}&toStation=${encodeURIComponent(destStation.id)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.success && isCurrent) {
          setLiveGtfsPlan(data);
          if (data.nextTrain?.countdownSeconds !== undefined) {
            setCountdownSecs(data.nextTrain.countdownSeconds);
          }
        }
      } catch (err) {
        console.warn("Failed to fetch GTFS metro plan:", err);
      } finally {
        if (isCurrent) setIsFetchingGtfsPlan(false);
      }
    }

    fetchPlan();
    return () => {
      isCurrent = false;
    };
  }, [originStation, destStation]);

  // Real-time ticking countdown timer (ticks every second down to 0)
  useEffect(() => {
    if (countdownSecs === null || countdownSecs <= 0) return;
    const interval = setInterval(() => {
      setCountdownSecs((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [countdownSecs]);

  // Filter stations based on active tab and optional search query
  const displayStations = useMemo(() => {
    let pool = ALL_STATIONS;
    if (activeLineFilter === "Purple") pool = purpleStations;
    else if (activeLineFilter === "Green") pool = greenStations;
    else if (activeLineFilter === "Yellow") pool = yellowStations;
    else if (activeLineFilter === "Blue") pool = blueStations;
    else if (activeLineFilter === "Pink") pool = pinkStations;

    if (stationSearch.trim()) {
      const q = stationSearch.toLowerCase().trim();
      return pool.filter((s) => s.name.toLowerCase().includes(q) || s.lines.some((l) => l.toLowerCase().includes(q)));
    }
    return pool;
  }, [activeLineFilter, purpleStations, greenStations, yellowStations, blueStations, pinkStations, ALL_STATIONS, stationSearch]);

  // Authentic BMRCL Journey & Fare Engine with real curved track geometry
  const trip = useMemo(() => {
    if (!originStation || !destStation || originStation.id === destStation.id) {
      return { 
        fare: 0, 
        duration: 0, 
        stops: 0, 
        interchange: false, 
        path: [] as MetroStationNode[],
        transferInfo: null as { station: MetroStationNode; fromLine: string; toLine: string } | null,
        mainLine: "",
        coordinates: [] as [number, number][],
      };
    }

    const calculated = calculateMetroTrip(originStation.id, destStation.id);
    if (calculated) {
      return {
        fare: calculated.fare,
        duration: calculated.durationMinutes,
        stops: calculated.stops,
        interchange: calculated.interchange,
        path: calculated.path,
        transferInfo: calculated.transferInfo,
        mainLine: calculated.mainLine,
        coordinates: calculated.coordinates,
      };
    }

    // Fallback if disconnected
    const distKm = Math.sqrt(
      Math.pow((destStation.lat - originStation.lat) * 111, 2) +
      Math.pow((destStation.lon - originStation.lon) * 111 * Math.cos(destStation.lat * (Math.PI / 180)), 2)
    );
    const stops = Math.max(1, Math.min(35, Math.round(distKm / 1.15)));
    const interchange = !originStation.lines.some((l) => destStation.lines.includes(l));

    let fare = 10;
    if (stops <= 1) fare = 10;
    else if (stops <= 3) fare = 15;
    else if (stops <= 5) fare = 20;
    else if (stops <= 7) fare = 25;
    else if (stops <= 10) fare = 30;
    else if (stops <= 13) fare = 35;
    else if (stops <= 16) fare = 40;
    else if (stops <= 19) fare = 45;
    else if (stops <= 23) fare = 50;
    else fare = 60;

    const duration = Math.round(stops * 2.3 + (interchange ? 5 : 2));
    const path = [originStation, destStation];

    return {
      fare,
      duration,
      stops,
      interchange,
      path,
      transferInfo: null,
      mainLine: originStation.lines[0],
      coordinates: [
        [originStation.lat, originStation.lon],
        [destStation.lat, destStation.lon],
      ] as [number, number][],
    };
  }, [originStation, destStation]);

  const totalFare = trip.fare * ticketQuantity;

  const handleBuyToken = () => {
    if (walletBalance < totalFare) {
      alert(
        `Insufficient balance! Your wallet has ₹${walletBalance.toFixed(2)}, but the total fare for ${ticketQuantity} passenger${ticketQuantity > 1 ? "s" : ""} is ₹${totalFare} (₹${trip.fare} × ${ticketQuantity}). Please add money from the Home screen.`
      );
      return;
    }
    deductBalance(totalFare);

    const now = Date.now();
    const newTokens: TransitTicketRecord[] = [];

    for (let i = 0; i < ticketQuantity; i++) {
      const tokenId = `NMM-${Math.floor(100000 + Math.random() * 900000)}`;
      newTokens.push({
        id: tokenId,
        category: "metro",
        type: `Namma Metro QR Token (${trip.mainLine || "Purple"} Line)`,
        network: "BMRCL Namma Metro",
        origin: originStation.name,
        destination: destStation.name,
        route: `${originStation.name} ➔ ${destStation.name} (${trip.stops} Stations)`,
        ticketId: tokenId,
        fare: trip.fare,
        quantity: ticketQuantity,
        passengerIndex: i + 1,
        dateString: `Today, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
        timestamp: now,
        status: "Active",
        qrPayload: `BMRCL-TOKEN:${tokenId}:${originStation.id}:${destStation.id}:PAX${i + 1}:${now}`,
        expiryTimestamp: now + 120 * 60 * 1000,
      });
    }

    addActiveTickets(newTokens);
    setActiveTokenList(newTokens);
    setSelectedPaxIndex(0);
    setBookedToken(newTokens[0].id);
  };

  const handleValidateCurrentToken = (tokenId: string) => {
    markTicketValidated(tokenId);
    setActiveTokenList((prev) =>
      prev.map((t) => (t.id === tokenId ? { ...t, status: "Validated" } : t))
    );
  };

  const lineFilters: {
    key: LineFilterKey;
    label: string;
    count: number;
    dotColor: string;
    activeClass: string;
  }[] = [
    {
      key: "All",
      label: "All Lines",
      count: ALL_STATIONS.length,
      dotColor: "",
      activeClass: "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 shadow-md",
    },
    {
      key: "Purple",
      label: "Purple",
      count: purpleStations.length,
      dotColor: "bg-purple-500",
      activeClass: "bg-purple-600 text-white shadow-md shadow-purple-600/30",
    },
    {
      key: "Green",
      label: "Green",
      count: greenStations.length,
      dotColor: "bg-emerald-500",
      activeClass: "bg-emerald-600 text-white shadow-md shadow-emerald-600/30",
    },
    {
      key: "Yellow",
      label: "Yellow",
      count: yellowStations.length,
      dotColor: "bg-amber-400",
      activeClass: "bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/30",
    },
    {
      key: "Blue",
      label: "Blue",
      count: blueStations.length,
      dotColor: "bg-blue-500",
      activeClass: "bg-blue-600 text-white shadow-md shadow-blue-600/30",
    },
    {
      key: "Pink",
      label: "Pink",
      count: pinkStations.length,
      dotColor: "bg-pink-500",
      activeClass: "bg-pink-600 text-white shadow-md shadow-pink-600/30",
    },
  ];

  const popularStations = [
    { id: "majestic", name: "Majestic" },
    { id: "indiranagar", name: "Indiranagar" },
    { id: "mg-road", name: "MG Road" },
    { id: "whitefield", name: "Whitefield" },
    { id: "electronic-city-i", name: "Electronic City" },
    { id: "central-silkboard", name: "Silk Board" },
    { id: "yeshwanthpur", name: "Yeshwanthpur" },
    { id: "jayanagar", name: "Jayanagar" },
  ];

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 h-full overflow-y-auto lg:overflow-hidden no-scrollbar pb-[120px] lg:pb-0 bg-slate-50 dark:bg-surface-black relative max-w-[1720px] mx-auto w-full px-4 lg:px-8 xl:px-12 py-3 lg:py-4 gap-4 lg:gap-6 text-slate-900 dark:text-slate-100">
      
      {/* LEFT COLUMN: Controls, Line Filters, Journey Planner, Trip Details & Summary */}
      <div className="flex flex-col lg:col-span-5 xl:col-span-5 lg:h-full lg:overflow-y-auto no-scrollbar gap-3.5 lg:pr-2 lg:pb-6 [&>*]:shrink-0">

        {/* Header & Live Wallet Display */}
        <div className="order-1 lg:order-none mb-2 p-4 pt-6 lg:p-0 flex justify-between items-start gap-2 shrink-0">
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <h2 className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase tracking-widest font-black">
                Official BMRCL Network
              </h2>
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <TrainFront className="text-purple-600 dark:text-purple-400" size={26} /> Namma Metro
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              121 Stations · 5 Lines · Official GeoJSON Routing
            </p>
          </div>

          {/* Live Wallet Badge */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-2xl flex items-center gap-2.5 shadow-sm shrink-0">
            <div className="bg-emerald-50 dark:bg-emerald-950/60 p-1.5 rounded-xl">
              <Wallet size={15} className="text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <span className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold block leading-none">Wallet</span>
              <span className="text-slate-900 dark:text-white font-black text-xs leading-none">₹{walletBalance.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Official Line Toggle Tabs (Horizontal Touch Pan, Mouse Wheel & Drag, Chevron Controls) */}
        <div className="order-2 lg:order-none px-4 lg:px-0 shrink-0 relative">
          <div className="relative flex items-center bg-white dark:bg-slate-900/90 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs group">
            {/* Left Scroll Chevron Button */}
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollLineTabs("left")}
                aria-label="Scroll left to see earlier metro lines"
                className="w-7 h-7 mr-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-purple-600 transition-all cursor-pointer shrink-0"
              >
                <ChevronLeft size={16} />
              </button>
            )}

            <div
              ref={lineTabsRef}
              onWheel={(e) => {
                if (e.deltaY !== 0) {
                  e.currentTarget.scrollLeft += e.deltaY;
                }
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ touchAction: "pan-x pan-y", WebkitOverflowScrolling: "touch" }}
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full p-0.5 select-none cursor-grab active:cursor-grabbing"
            >
              {lineFilters.map((filter) => {
                const isSelected = activeLineFilter === filter.key;
                return (
                  <button
                    key={filter.key}
                    data-line-filter={filter.key}
                    type="button"
                    onClick={() => {
                      if (hasDraggedRef.current) return;
                      setActiveLineFilter(filter.key);
                    }}
                    className={`py-2 px-3.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? filter.activeClass
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {filter.dotColor && <span className={`w-2 h-2 rounded-full ${filter.dotColor}`} />}
                    <span>{filter.label} ({filter.count})</span>
                  </button>
                );
              })}
            </div>

            {/* Right Scroll Chevron Button - Always accessible to scroll directly to Pink Line */}
            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollLineTabs("right")}
                aria-label="Scroll right to see Pink line"
                className="w-7 h-7 ml-1 rounded-xl bg-pink-500 hover:bg-pink-600 text-white shadow-md flex items-center justify-center transition-all cursor-pointer shadow-pink-500/30 animate-pulse shrink-0"
                title="Scroll right to see Pink Line (13)"
              >
                <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Station Selector Card */}
        <div className="order-4 lg:order-none px-4 lg:px-0 bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm shrink-0">
          <div className="flex justify-between items-center mb-3">
          <h3 className="text-xs uppercase tracking-wider font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Compass size={14} className="text-purple-500" /> Plan Journey
          </h3>
          <button 
            type="button"
            onClick={() => { setOrigin(destination); setDestination(origin); }}
            className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 active:rotate-180 transition-transform hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            title="Swap Origin and Destination"
          >
            <ArrowRightLeft size={14} />
          </button>
        </div>

        {/* Quick Search Input */}
        <div className="relative mb-3">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search size={14} />
          </div>
          <input
            type="text"
            value={stationSearch}
            onChange={(e) => setStationSearch(e.target.value)}
            placeholder="Search all 121 stations..."
            className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:border-purple-500 transition-colors text-slate-900 dark:text-white placeholder:text-slate-400"
          />
          {stationSearch && (
            <button
              type="button"
              onClick={() => setStationSearch("")}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Popular Stations Shortcuts */}
        <div 
          onWheel={(e) => {
            if (e.deltaY !== 0) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
          style={{ touchAction: "pan-x pan-y", WebkitOverflowScrolling: "touch" }}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-3"
        >
          <span className="text-[10px] text-slate-400 uppercase font-black shrink-0 mr-1">Quick:</span>
          {popularStations.map((pop) => (
            <button
              key={pop.id}
              type="button"
              onClick={() => {
                if (origin !== pop.id) setDestination(pop.id);
                else setOrigin(pop.id);
              }}
              className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-purple-100 dark:hover:bg-purple-950/60 text-slate-700 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 shrink-0 transition-colors cursor-pointer"
            >
              {pop.name}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3">
          {/* Origin Dropdown */}
          <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200 dark:border-slate-800/80">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
              <MapPin size={16} className="text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <label className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black block leading-tight">
                From Station (Boarding)
              </label>
              <select 
                value={origin} 
                onChange={(e) => setOrigin(e.target.value)}
                className="bg-transparent text-slate-900 dark:text-white text-sm outline-none w-full font-bold truncate cursor-pointer"
              >
                {displayStations.map((s) => (
                  <option key={`origin-${s.id}`} value={s.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {s.lines.includes("Purple") ? "🟣" : s.lines.includes("Green") ? "🟢" : s.lines.includes("Yellow") ? "🟡" : s.lines.includes("Blue") ? "🔵" : "🌸"} {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Destination Dropdown */}
          <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200 dark:border-slate-800/80">
            <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/60 flex items-center justify-center shrink-0">
              <TrainFront size={16} className="text-purple-600 dark:text-purple-400" />
            </div>
            <div className="flex-1 min-w-0">
              <label className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black block leading-tight">
                To Station (Destination)
              </label>
              <select 
                value={destination} 
                onChange={(e) => setDestination(e.target.value)}
                className="bg-transparent text-slate-900 dark:text-white text-sm outline-none w-full font-bold truncate cursor-pointer"
              >
                {displayStations.map((s) => (
                  <option key={`dest-${s.id}`} value={s.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {s.lines.includes("Purple") ? "🟣" : s.lines.includes("Green") ? "🟢" : s.lines.includes("Yellow") ? "🟡" : s.lines.includes("Blue") ? "🔵" : "🌸"} {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Calculated Trip Details */}
      {originStation && destStation && originStation.id !== destStation.id && (
        <motion.div 
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="order-5 lg:order-none px-4 lg:px-0 shrink-0"
        >
          <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">

            {/* Real-Time GTFS Departure Countdown Board */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-purple-500/40 shadow-sm mb-4 text-white">
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="flex h-2.5 w-2.5 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                  </span>
                  <span className="text-[10px] font-black tracking-wider uppercase text-emerald-400">
                    Live Next Metro Countdown
                  </span>
                </div>
                <span className="text-[10px] text-purple-300 font-mono font-bold bg-purple-950/80 px-2 py-0.5 rounded-md border border-purple-800/60">
                  {liveGtfsPlan?.nextTrain?.platform || "Platform 1"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">
                    Boarding at {originStation.name}
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                      {countdownSecs !== null
                        ? countdownSecs > 60
                          ? `${Math.floor(countdownSecs / 60)}m ${String(countdownSecs % 60).padStart(2, "0")}s`
                          : `${countdownSecs}s`
                        : isFetchingGtfsPlan
                        ? "Syncing..."
                        : "Arriving soon"}
                    </span>
                    {liveGtfsPlan?.nextTrain?.nextDepartureTime && (
                      <span className="text-xs text-purple-300 font-bold">
                        ({liveGtfsPlan.nextTrain.nextDepartureTime} IST)
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Towards <strong className="text-white">{liveGtfsPlan?.nextTrain?.headsign || destStation.name}</strong>
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[9px] text-slate-400 uppercase font-black block">GTFS Schedule</span>
                  <span className="text-xs font-black text-emerald-400 bg-emerald-950/80 border border-emerald-500/40 px-2.5 py-1 rounded-xl inline-block mt-0.5">
                    {liveGtfsPlan?.nextTrain?.isOperating ? "● Revenue Service" : "Closed"}
                  </span>
                </div>
              </div>

              {/* Upcoming Trains Timetable */}
              {liveGtfsPlan?.nextTrain?.upcomingDepartures && liveGtfsPlan.nextTrain.upcomingDepartures.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-slate-800/80">
                  <span className="text-[9px] text-slate-400 uppercase font-black block mb-1.5">
                    Upcoming Timetable Trains:
                  </span>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {liveGtfsPlan.nextTrain.upcomingDepartures.slice(0, 4).map((dep: any, idx: number) => {
                      const time = typeof dep === "string" ? dep : dep.time;
                      const countdown = typeof dep === "object" && dep.countdownSec ? `(+${Math.round(dep.countdownSec / 60)}m)` : "";
                      return (
                        <div key={`gtfs-dep-${idx}`} className="bg-slate-900 border border-slate-800 px-2.5 py-1 rounded-xl text-[10px] font-mono shrink-0 flex items-center gap-1">
                          <Clock size={11} className="text-purple-400" />
                          <span className="text-white font-bold">{time}</span>
                          <span className="text-purple-300 text-[9px]">{countdown}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

          {/* Fare & Metrics Grid */}
          <div className="grid grid-cols-3 gap-2 text-center border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-black">Official Fare</span>
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">₹{liveGtfsPlan?.fare?.token || trip.fare}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-black">Est. Travel</span>
              <span className="text-2xl font-black text-slate-900 dark:text-white flex items-center justify-center gap-1">
                <Clock size={16} className="text-slate-400" /> {liveGtfsPlan?.route?.estimatedDurationMinutes || trip.duration}m
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-black">Total Stops</span>
              <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400">{liveGtfsPlan?.route?.stopsCount || trip.stops}</span>
            </div>
          </div>

          {/* Interchange Advisory Banner */}
          {trip.interchange && trip.transferInfo ? (
            <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-3.5 rounded-2xl text-amber-800 dark:text-amber-300 text-xs font-semibold mb-4 flex items-start gap-2.5">
              <Sparkles size={16} className="text-amber-500 shrink-0 mt-0.5" />
              <div>
                <strong className="text-amber-900 dark:text-amber-200 block font-bold">
                  Interchange at {trip.transferInfo.station.name}:
                </strong>
                <span className="text-[11px] text-amber-800/90 dark:text-amber-300/90">
                  Switch from <strong>{trip.transferInfo.fromLine} Line</strong> to <strong>{trip.transferInfo.toLine} Line</strong> at <strong>{trip.transferInfo.station.name}</strong>.
                </span>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-2.5 rounded-2xl text-emerald-800 dark:text-emerald-300 text-xs font-semibold mb-4 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Direct single-train journey. No line transfer needed.</span>
            </div>
          )}

          {/* Expandable Station-by-Station Route View */}
          <div className="mb-4 bg-slate-50 dark:bg-slate-950 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowStationList(!showStationList)}
              className="w-full flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Navigation size={14} className="text-emerald-600 dark:text-emerald-400" />
                <span>Station-by-Station Route ({trip.path.length} Stations)</span>
              </span>
              {showStationList ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            <AnimatePresence>
              {showStationList && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 max-h-64 overflow-y-auto pr-1"
                >
                  {trip.path.map((station, idx) => {
                    const isStart = idx === 0;
                    const isEnd = idx === trip.path.length - 1;
                    const isTransfer = trip.transferInfo?.station.id === station.id;

                    const dotColor = station.lines.includes("Purple")
                      ? "bg-purple-500"
                      : station.lines.includes("Green")
                      ? "bg-emerald-500"
                      : station.lines.includes("Yellow")
                      ? "bg-amber-400"
                      : station.lines.includes("Blue")
                      ? "bg-blue-500"
                      : "bg-pink-500";

                    return (
                      <div key={`path-${station.id}-${idx}`} className="flex items-center gap-2.5 text-xs py-0.5">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isTransfer ? "bg-amber-400 ring-2 ring-amber-500/50 animate-pulse" : dotColor}`} />
                        <div className="flex-1 min-w-0 flex items-center gap-1.5 truncate">
                          <span className={`truncate ${
                            isStart || isEnd ? "font-black text-slate-900 dark:text-white" :
                            isTransfer ? "font-bold text-amber-600 dark:text-amber-300" : "text-slate-600 dark:text-slate-300"
                          }`}>
                            {station.name}
                          </span>
                          {isStart && (
                            <span className="text-[9px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-1.5 py-0.5 rounded">
                              Board
                            </span>
                          )}
                          {isEnd && (
                            <span className="text-[9px] font-black bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 px-1.5 py-0.5 rounded">
                              Alight
                            </span>
                          )}
                          {isTransfer && (
                            <span className="text-[9px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                              🔀 Transfer: {trip.transferInfo?.toLine} Line
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">#{idx + 1}</span>
                      </div>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Passenger Quantity & Ticket Booking Panel */}
          {!bookedToken ? (
            <div className="space-y-3">
              {/* Passenger Counter */}
              <div className="bg-slate-50 dark:bg-slate-950 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                    <Users size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black block">Passenger Count</span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {ticketQuantity} {ticketQuantity > 1 ? "Passengers" : "Passenger"} · ₹{trip.fare} each
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTicketQuantity(Math.max(1, ticketQuantity - 1))}
                    disabled={ticketQuantity <= 1}
                    className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 disabled:opacity-30 active:scale-95 transition-all cursor-pointer shadow-xs"
                    title="Decrease passengers"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="w-6 text-center font-black text-sm text-slate-900 dark:text-white">
                    {ticketQuantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTicketQuantity(Math.min(6, ticketQuantity + 1))}
                    disabled={ticketQuantity >= 6}
                    className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 disabled:opacity-30 active:scale-95 transition-all cursor-pointer shadow-xs"
                    title="Increase passengers (Max 6)"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              {/* Quick Pax Badges */}
              <div className="flex items-center justify-between gap-1.5 px-0.5">
                {[1, 2, 3, 4, 6].map((count) => (
                  <button
                    key={`pax-${count}`}
                    type="button"
                    onClick={() => setTicketQuantity(count)}
                    className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition-all border ${
                      ticketQuantity === count
                        ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {count} Pax
                  </button>
                ))}
              </div>

              {/* Buy Tokens CTA */}
              <button
                type="button"
                onClick={handleBuyToken}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-3.5 rounded-2xl shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                <Ticket size={18} /> Buy {ticketQuantity} Metro {ticketQuantity > 1 ? "QR Tokens" : "QR Token"} (₹{totalFare})
              </button>
            </div>
          ) : (
            /* Multi-Ticket Active QR Tokens Visualizer */
            <div className="bg-slate-50 dark:bg-slate-950/80 border border-emerald-300 dark:border-emerald-500/40 p-4 rounded-3xl flex flex-col items-center gap-3">
              {/* Header with Ticket Counter & Status */}
              <div className="w-full flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <CheckCircle2 size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white">
                      Active Metro Tokens ({activeTokenList.length})
                    </h4>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      BMRCL AFC Gate QR · 120m Validity
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setBookedToken(null);
                    setTicketQuantity(1);
                  }}
                  className="text-[10px] font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Book More
                </button>
              </div>

              {/* Multi-Passenger Tab Pills if quantity > 1 */}
              {activeTokenList.length > 1 && (
                <div className="w-full flex gap-1.5 overflow-x-auto no-scrollbar py-1">
                  {activeTokenList.map((token, idx) => {
                    const isSelected = idx === selectedPaxIndex;
                    const isValidated = token.status === "Validated";
                    return (
                      <button
                        key={token.id}
                        type="button"
                        onClick={() => setSelectedPaxIndex(idx)}
                        className={`flex-1 min-w-[75px] py-1.5 px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all border ${
                          isSelected
                            ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                            : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800"
                        }`}
                      >
                        <span>Pax {idx + 1}</span>
                        {isValidated ? (
                          <span className="w-2 h-2 rounded-full bg-emerald-400" title="Validated" />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Active" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Selected Token Details & Live QR Code */}
              {(() => {
                const curToken = activeTokenList[selectedPaxIndex] || activeTokenList[0];
                if (!curToken) return null;
                const isValidated = curToken.status === "Validated";

                return (
                  <ProtectedContentShield
                    label="Metro QR Token"
                    watermarkId={curToken.id.slice(-6)}
                    strict
                    className="w-full rounded-2xl"
                  >
                  <div className="w-full flex flex-col items-center bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs">
                    <div className="w-full flex items-center justify-between mb-3 text-xs">
                      <span className="font-bold text-slate-500 dark:text-slate-400">
                        Passenger {selectedPaxIndex + 1} of {activeTokenList.length}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                          isValidated
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800"
                            : "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800"
                        }`}
                      >
                        {isValidated ? "✓ Exit Gate Validated" : "● Scan at Entry Gate"}
                      </span>
                    </div>

                    {/* QR Code Container */}
                    <div className="bg-white p-3 rounded-2xl border-2 border-slate-200 dark:border-slate-700 shadow-sm mb-3 flex items-center justify-center">
                      <QRCode
                        value={curToken.qrPayload || `BMRCL-TOKEN:${curToken.id}:${curToken.origin}:${curToken.destination}`}
                        size={160}
                        level="M"
                      />
                    </div>

                    {/* Token ID pill */}
                    <p className="text-xs font-mono font-black tracking-widest text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1 rounded-xl border border-emerald-300 dark:border-emerald-500/30 mb-2">
                      {curToken.id}
                    </p>

                    <p className="text-xs font-bold text-slate-900 dark:text-white text-center">
                      {curToken.origin} ➔ {curToken.destination}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 text-center mt-0.5">
                      Fare: ₹{curToken.fare} · Saved to Ride History
                    </p>

                    {/* Simulation AFC Gate action */}
                    {!isValidated ? (
                      <button
                        type="button"
                        onClick={() => handleValidateCurrentToken(curToken.id)}
                        className="mt-3 w-full bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 font-bold py-2 rounded-xl text-xs active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <ShieldCheck size={14} /> Simulate Tap & Validate at Gate
                      </button>
                    ) : (
                      <div className="mt-3 w-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 py-1.5 rounded-xl text-center text-[11px] font-bold border border-emerald-200 dark:border-emerald-800">
                        Gate Passed Successfully
                      </div>
                    )}
                  </div>
                  </ProtectedContentShield>
                );
              })()}
            </div>
          )}
          </div>
        </motion.div>
      )}

      {/* Official 5-Line Network Summary Cards */}
      <div className="order-6 lg:order-none px-4 lg:px-0 mb-6 lg:mb-2 shrink-0">
        <div className="flex items-center justify-between mb-2 px-1">
          <h3 className="text-xs uppercase tracking-wider font-black text-slate-700 dark:text-slate-300">
            Namma Metro Lines Overview
          </h3>
          {activeLineFilter !== "All" && (
            <button
              type="button"
              onClick={() => setActiveLineFilter("All")}
              className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Reset to All Lines
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {/* Purple Line */}
          <div 
            onClick={() => {
              setActiveLineFilter("Purple");
              const el = document.getElementById("interactive-metro-map");
              if (el && typeof window !== "undefined" && window.innerWidth < 1024) {
                el.scrollIntoView({ behavior: "smooth" });
              }
            }}
            className={`p-3 rounded-2xl border transition-all cursor-pointer ${
              activeLineFilter === "Purple"
                ? "bg-purple-50 dark:bg-purple-950/40 border-purple-500 ring-2 ring-purple-500/30 shadow-md"
                : "bg-white dark:bg-slate-900 border-purple-200 dark:border-purple-500/30 shadow-xs hover:border-purple-500"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-purple-700 dark:text-purple-400 font-black text-xs">
                <span className="w-2 h-2 rounded-full bg-purple-500" />
                <span>Purple Line</span>
              </div>
              {activeLineFilter === "Purple" && (
                <span className="text-[9px] font-bold bg-purple-600 text-white px-1.5 py-0.2 rounded-full">Active</span>
              )}
            </div>
            <p className="text-[10px] text-slate-700 dark:text-slate-300 font-semibold truncate" title="Whitefield ⇄ Challaghatta">Whitefield ⇄ Challaghatta</p>
            <span className="text-[9px] text-slate-500 dark:text-slate-400 block mt-1">{purpleStations.length} Stations · 43.5 km</span>
          </div>

          {/* Green Line */}
          <div 
            onClick={() => {
              setActiveLineFilter("Green");
              const el = document.getElementById("interactive-metro-map");
              if (el && typeof window !== "undefined" && window.innerWidth < 1024) {
                el.scrollIntoView({ behavior: "smooth" });
              }
            }}
            className={`p-3 rounded-2xl border transition-all cursor-pointer ${
              activeLineFilter === "Green"
                ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/30 shadow-md"
                : "bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-500/30 shadow-xs hover:border-emerald-500"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-black text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Green Line</span>
              </div>
              {activeLineFilter === "Green" && (
                <span className="text-[9px] font-bold bg-emerald-600 text-white px-1.5 py-0.2 rounded-full">Active</span>
              )}
            </div>
            <p className="text-[10px] text-slate-700 dark:text-slate-300 font-semibold truncate" title="Madavara (BIEC) ⇄ Silk Institute">Madavara (BIEC) ⇄ Silk Institute</p>
            <span className="text-[9px] text-slate-500 dark:text-slate-400 block mt-1">{greenStations.length} Stations · 33.5 km</span>
          </div>

          {/* Yellow Line */}
          <div 
            onClick={() => {
              setActiveLineFilter("Yellow");
              const el = document.getElementById("interactive-metro-map");
              if (el && typeof window !== "undefined" && window.innerWidth < 1024) {
                el.scrollIntoView({ behavior: "smooth" });
              }
            }}
            className={`p-3 rounded-2xl border transition-all cursor-pointer ${
              activeLineFilter === "Yellow"
                ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/30 shadow-md"
                : "bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-500/30 shadow-xs hover:border-amber-500"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-black text-xs">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>Yellow Line</span>
              </div>
              {activeLineFilter === "Yellow" && (
                <span className="text-[9px] font-bold bg-amber-500 text-slate-950 px-1.5 py-0.2 rounded-full">Active</span>
              )}
            </div>
            <p className="text-[10px] text-slate-700 dark:text-slate-300 font-semibold truncate" title="RV Road ⇄ Bommasandra">RV Road ⇄ Bommasandra</p>
            <span className="text-[9px] text-slate-500 dark:text-slate-400 block mt-1">{yellowStations.length} Stations · 19.1 km</span>
          </div>

          {/* Blue Line */}
          <div 
            onClick={() => {
              setActiveLineFilter("Blue");
              const el = document.getElementById("interactive-metro-map");
              if (el && typeof window !== "undefined" && window.innerWidth < 1024) {
                el.scrollIntoView({ behavior: "smooth" });
              }
            }}
            className={`p-3 rounded-2xl border transition-all cursor-pointer ${
              activeLineFilter === "Blue"
                ? "bg-blue-50 dark:bg-blue-950/40 border-blue-500 ring-2 ring-blue-500/30 shadow-md"
                : "bg-white dark:bg-slate-900 border-blue-200 dark:border-blue-500/30 shadow-xs hover:border-blue-500"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-black text-xs">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span>Blue Line (ORR)</span>
              </div>
              {activeLineFilter === "Blue" && (
                <span className="text-[9px] font-bold bg-blue-600 text-white px-1.5 py-0.2 rounded-full">Active</span>
              )}
            </div>
            <p className="text-[10px] text-slate-700 dark:text-slate-300 font-semibold truncate" title="Silk Board ⇄ KR Puram / Airport">Silk Board ⇄ KR Puram / Airport</p>
            <span className="text-[9px] text-slate-500 dark:text-slate-400 block mt-1">{blueStations.length} Stations · 56.8 km</span>
          </div>

          {/* Pink Line */}
          <div 
            onClick={() => {
              setActiveLineFilter("Pink");
              const el = document.getElementById("interactive-metro-map");
              if (el && typeof window !== "undefined" && window.innerWidth < 1024) {
                el.scrollIntoView({ behavior: "smooth" });
              }
            }}
            className={`col-span-2 p-3 rounded-2xl border transition-all cursor-pointer ${
              activeLineFilter === "Pink"
                ? "bg-pink-50 dark:bg-pink-950/40 border-pink-500 ring-2 ring-pink-500/30 shadow-md"
                : "bg-white dark:bg-slate-900 border-pink-200 dark:border-pink-500/30 shadow-xs hover:border-pink-500"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-pink-700 dark:text-pink-400 font-black text-xs">
                <span className="w-2 h-2 rounded-full bg-pink-500" />
                <span>Pink Line</span>
              </div>
              {activeLineFilter === "Pink" && (
                <span className="text-[9px] font-bold bg-pink-600 text-white px-1.5 py-0.2 rounded-full">Active</span>
              )}
            </div>
            <p className="text-[10px] text-slate-700 dark:text-slate-300 font-semibold truncate" title="Kalena Agrahara ⇄ Nagawara">Kalena Agrahara ⇄ Nagawara</p>
            <span className="text-[9px] text-slate-500 dark:text-slate-400 block mt-1">{pinkStations.length} Stations · 21.4 km</span>
          </div>
        </div>
      </div>

      </div>

      {/* RIGHT COLUMN: Interactive Namma Metro Network Map with Live Moving Trains */}
      <div className="flex flex-col lg:col-span-7 xl:col-span-7 h-[420px] sm:h-[500px] lg:h-full min-h-[380px] my-2 lg:my-0">
        <div className="flex items-center justify-between mb-1.5 px-1 shrink-0">
          <span className="text-[11px] font-black uppercase text-purple-700 dark:text-purple-300 tracking-wider flex items-center gap-1.5">
            <MapPin size={13} className="text-purple-600 dark:text-purple-400" /> Interactive Metro Map
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">
            Live Moving Trains · Tap stations to set From/To
          </span>
        </div>
        <div id="interactive-metro-map" className="w-full h-full bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-lg relative flex-1">
          <MetroMap
            originStationId={origin}
            destStationId={destination}
            routePath={trip.coordinates}
            onSelectOrigin={(id) => setOrigin(id)}
            onSelectDestination={(id) => setDestination(id)}
            activeLineFilter={activeLineFilter}
            onSelectLineFilter={(line) => setActiveLineFilter(line as LineFilterKey)}
          />
        </div>
      </div>

    </div>
  );
}