"use client";

import { useState } from "react";
import { Search, MapPin, Navigation, Car, ArrowLeft, ShieldCheck, Zap, RotateCcw } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useAppStore } from "@/lib/store";
import { getCityData } from "@/lib/cityData";
import { notify } from "@/components/AppFeedback";

export default function AutoCabBooking() {
  const { currentCity, walletBalance, deductBalance, bookedRide, setBookedRide } = useAppStore();
  const cityData = getCityData(currentCity);
  
  const [pickup, setPickup] = useState("Current Location");
  const [dropoff, setDropoff] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [rides, setRides] = useState<any[]>([]);

  const handleSearch = () => {
    if (!dropoff) return;
    setIsSearching(true);
    setRides([]);
    
    // Simulate Beckn protocol / ONDC network search
    setTimeout(() => {
      setIsSearching(false);
      setRides([
        { id: "r1", type: "Auto Rickshaw", driver: "Ramesh K.", rating: 4.8, eta: "3 mins", fare: 45, network: "Namma Yatri (ONDC)" },
        { id: "r2", type: "Mini Cab", driver: "Suresh M.", rating: 4.6, eta: "5 mins", fare: 120, network: "Savaari (ONDC)" },
      ]);
    }, 1500);
  };

  const handleBook = (ride: any) => {
    if (walletBalance < ride.fare) {
      notify.error(`Insufficient Bharat Wallet balance (₹${walletBalance.toFixed(2)}). Fare is ₹${ride.fare}. Please top up from Home.`);
      return;
    }
    deductBalance(ride.fare);
    
    const generatedPin = Math.floor(1000 + Math.random() * 9000);
    const vehicleNumber = "KA-04-AB-" + Math.floor(1000 + Math.random() * 9000);
    const rideWithDetails = {
      ...ride,
      id: `ONDC-${Math.floor(100000 + Math.random() * 900000)}`,
      category: "auto",
      pickup: pickup || "Current Location",
      dropoff: dropoff || "Destination Point",
      origin: pickup || "Current Location",
      destination: dropoff || "Destination Point",
      route: `${pickup || "Current Location"} ➔ ${dropoff || "Destination Point"}`,
      vehicleNo: vehicleNumber,
      pin: generatedPin,
      ticketId: `PIN: ${generatedPin}`,
      fare: ride.fare,
      dateString: `Today, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
      timestamp: Date.now(),
      status: "Active"
    };
    
    setBookedRide(rideWithDetails);
    notify.success(`${ride.type} booked! Boarding PIN: ${generatedPin}`, "Ride Confirmed");
  };

  return (
    <div className="flex flex-col h-[100dvh] md:h-full overflow-y-auto no-scrollbar pb-[120px] md:pb-8 bg-slate-50 dark:bg-slate-950 px-4 md:px-10 xl:px-14 pt-8 md:pt-6 md:max-w-4xl lg:max-w-5xl md:mx-auto md:w-full [&>*]:shrink-0">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <Link
          href="/"
          className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-xs shrink-0"
          aria-label="Back to Home"
        >
          <ArrowLeft size={18} className="text-slate-700 dark:text-slate-200" />
        </Link>
        <div>
          <h2 className="text-[10px] text-amber-600 dark:text-amber-400 uppercase tracking-[0.2em] font-bold mb-0.5 flex items-center gap-1">
            <Zap size={12} /> ONDC Beckn Open Network
          </h2>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Car className="text-amber-500" size={26} /> Auto & Cab
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">First & Last Mile Connectivity in {cityData.name}</p>
        </div>
      </div>

      {/* Booking Form */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 mb-6 shadow-sm">
        <div className="flex flex-col gap-3.5">
          <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/80 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 focus-within:border-amber-500 transition-colors">
            <MapPin size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <input 
              type="text" 
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
              placeholder="Pickup Location"
              className="bg-transparent text-slate-900 dark:text-white text-sm outline-none w-full font-semibold placeholder-slate-400"
            />
          </div>
          <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/80 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 focus-within:border-amber-500 transition-colors">
            <Navigation size={18} className="text-amber-500 shrink-0" />
            <input 
              type="text" 
              value={dropoff}
              onChange={(e) => setDropoff(e.target.value)}
              placeholder="Where to?"
              className="bg-transparent text-slate-900 dark:text-white text-sm outline-none w-full font-semibold placeholder-slate-400"
            />
          </div>
          
          <button 
            onClick={handleSearch}
            disabled={!dropoff || isSearching}
            className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-3.5 rounded-2xl shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-50 cursor-pointer"
          >
            <Search size={16} />
            <span>{isSearching ? "Searching Open Network..." : "Find Rides"}</span>
          </button>
        </div>
      </div>

      {/* Results */}
      {rides.length > 0 && !bookedRide && (
        <div className="flex flex-col gap-3">
          <h3 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Available Rides</h3>
          {rides.map(ride => (
            <motion.div 
              key={ride.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-amber-400 flex items-center justify-between shadow-xs transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="bg-amber-100 dark:bg-amber-900/30 p-2.5 rounded-xl">
                  <Car size={22} className="text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{ride.type}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{ride.network} · {ride.eta} away</p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <span className="text-lg font-black text-amber-600 dark:text-amber-400">₹{ride.fare}</span>
                <button 
                  onClick={() => handleBook(ride)}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black px-4 py-1.5 rounded-xl active:scale-95 transition-all cursor-pointer"
                >
                  Book
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Active Ride */}
      {bookedRide && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-500/30 p-6 rounded-3xl flex flex-col items-center text-center gap-3 shadow-md"
        >
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-500/20 rounded-full flex items-center justify-center mb-1">
            <Car size={32} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white mb-1">Driver Assigned!</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">Your {bookedRide.type.toLowerCase()} is on the way.</p>
          </div>
          
          <div className="w-full bg-white dark:bg-slate-900 rounded-2xl p-4 flex justify-between items-center mt-1 border border-slate-200 dark:border-slate-800">
            <div className="text-left">
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Driver</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{bookedRide.driver} ★ {bookedRide.rating}</p>
              {bookedRide.vehicleNo && <p className="text-[11px] font-mono text-slate-500 mt-0.5">{bookedRide.vehicleNo}</p>}
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Boarding PIN</p>
              <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 tracking-widest">{bookedRide.pin}</p>
            </div>
          </div>
          
          <div className="flex items-center justify-between w-full mt-2 pt-3 border-t border-emerald-200/70 dark:border-emerald-800/40">
            <div className="flex items-center gap-1.5">
              <ShieldCheck size={15} className="text-emerald-500" />
              <span className="text-xs text-slate-600 dark:text-slate-400 font-semibold">Tracked via Bharat Vision</span>
            </div>
            <button
              type="button"
              onClick={() => setBookedRide(null)}
              className="flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 transition-colors cursor-pointer"
            >
              <RotateCcw size={12} /> Book Another
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
