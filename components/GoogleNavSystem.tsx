"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import {
  Compass,
  MapPin,
  ArrowRightLeft,
  Locate,
  Volume2,
  VolumeX,
  X,
  Car,
  Bike,
  Bus,
  Footprints,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Play,
  Check,
  CornerUpRight,
  CornerUpLeft,
  ArrowUp,
  RotateCcw,
  Radio,
  ArrowLeft,
  Plus,
  Minus,
  Loader2,
  Navigation,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MAPBOX_PUBLIC_TOKEN,
  MAPBOX_STYLES,
  MapboxStyleOption,
  fetchDetailedRoute,
  DetailedRouteResult,
  formatNavDistance,
  formatNavDuration,
  searchMapPlaces,
  PlaceSuggestion,
} from "@/lib/mapbox";
import { requestBrowserLocation, reverseGeocodeCoordinates } from "@/lib/location";
import { searchBmtcStops, findNearestStop } from "@/lib/busNavigation";
import Link from "next/link";

// Custom Leaflet Markers
const getStartGpsIcon = () => {
  if (typeof window === "undefined" || !L.divIcon) return undefined as any;
  return L.divIcon({
    className: "google-nav-origin-marker",
    html: `
      <div style="position: relative; width: 26px; height: 26px; display: flex; align-items: center; justify-content: center;">
        <div style="position: absolute; inset: -4px; background: rgba(59, 130, 246, 0.35); border-radius: 50%; animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
        <div style="width: 22px; height: 22px; background: #2563eb; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 10px rgba(37,99,235,0.8); display: flex; align-items: center; justify-content: center;">
          <div style="width: 7px; height: 7px; background: #ffffff; border-radius: 50%;"></div>
        </div>
      </div>
    `,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
};

const getDestPinIcon = () => {
  if (typeof window === "undefined" || !L.divIcon) return undefined as any;
  return L.divIcon({
    className: "google-nav-dest-marker",
    html: `
      <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer;">
        <div style="width: 28px; height: 28px; background: #dc2626; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 2.5px solid #ffffff; box-shadow: 0 2px 10px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center;">
          <div style="transform: rotate(45deg); font-size: 13px; line-height: 1; color: #ffffff; font-weight: 900;">★</div>
        </div>
        <div style="width: 8px; height: 3px; background: rgba(0,0,0,0.3); border-radius: 50%; margin-top: 2px;"></div>
      </div>
    `,
    iconSize: [28, 36],
    iconAnchor: [14, 34],
  });
};

// Popular Transit & Destination Hubs in Bengaluru
const POPULAR_HUBS: PlaceSuggestion[] = [
  { id: "hub-majestic", name: "Kempegowda Bus Station (Majestic)", subtitle: "Central Transit Hub", lat: 12.9781, lon: 77.5695, source: "hub" },
  { id: "hub-silk", name: "Central Silk Board Junction", subtitle: "ORR / Hosur Rd", lat: 12.9172, lon: 77.6228, source: "hub" },
  { id: "hub-whitefield", name: "Whitefield ITPL Gate", subtitle: "ITPL Main Rd", lat: 12.9863, lon: 77.7335, source: "hub" },
  { id: "hub-ecity", name: "Electronic City Phase 1", subtitle: "Infosys / Hosur Rd", lat: 12.8452, lon: 77.6602, source: "hub" },
  { id: "hub-kia", name: "Kempegowda International Airport", subtitle: "Devanahalli", lat: 13.1986, lon: 77.7066, source: "hub" },
  { id: "hub-indiranagar", name: "Indiranagar 100ft Road", subtitle: "Metro & Commercial Hub", lat: 12.9784, lon: 77.6408, source: "hub" },
  { id: "hub-koramangala", name: "Koramangala Sony World Signal", subtitle: "4th Block", lat: 12.9352, lon: 77.6245, source: "hub" },
  { id: "hub-hebbal", name: "Hebbal Flyover Junction", subtitle: "North ORR Hub", lat: 13.0358, lon: 77.597, source: "hub" },
  { id: "hub-ypr", name: "Yeshwanthpur Railway Station", subtitle: "Tumkur Rd", lat: 13.0232, lon: 77.5502, source: "hub" },
  { id: "hub-jayanagar", name: "Jayanagar 4th Block", subtitle: "South Bengaluru", lat: 12.9299, lon: 77.5833, source: "hub" },
  { id: "hub-mgroad", name: "MG Road Metro Station", subtitle: "Central Business District", lat: 12.9756, lon: 77.6066, source: "hub" },
];

// Component to handle camera bounds, step focus, resize invalidation & user pan unlock
function MapCameraController({
  routeCoords,
  isNavigating,
  userPos,
  followUser,
  focusPoint,
  sidebarOpen,
  onUserPan,
}: {
  routeCoords: [number, number][] | null;
  isNavigating: boolean;
  userPos: [number, number] | null;
  followUser: boolean;
  focusPoint: [number, number] | null;
  sidebarOpen: boolean;
  onUserPan: () => void;
}) {
  const map = useMap();
  const prevNavRef = useRef(false);

  // Ensure Leaflet recalculates tile bounds whenever desktop sidebar toggles or window resizes
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize({ animate: true });
    }, 280);
    return () => clearTimeout(timer);
  }, [sidebarOpen, isNavigating, map]);

  useEffect(() => {
    const onResize = () => map.invalidateSize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [map]);

  useMapEvents({
    dragstart() {
      onUserPan();
    },
  });

  useEffect(() => {
    if (focusPoint) {
      map.flyTo(focusPoint, 16, { animate: true, duration: 0.8 });
    }
  }, [focusPoint, map]);

  useEffect(() => {
    if (isNavigating && userPos && (followUser || !prevNavRef.current)) {
      map.flyTo(userPos, 17, { animate: true, duration: 1.0 });
      prevNavRef.current = true;
    } else if (!isNavigating && routeCoords && routeCoords.length > 1) {
      try {
        const bounds = L.latLngBounds(routeCoords.map((c) => L.latLng(c[0], c[1])));
        map.fitBounds(bounds, { padding: [55, 55], maxZoom: 16, animate: true });
      } catch {
        // Ignore bounds error on tiny routes
      }
      prevNavRef.current = false;
    }
  }, [routeCoords, isNavigating, userPos, followUser, map]);

  return null;
}

// Map Click Handler for Setting Custom Destination
function MapClickHandler({
  onSelectDestCoords,
}: {
  onSelectDestCoords: (coords: [number, number]) => void;
}) {
  useMapEvents({
    click(e) {
      onSelectDestCoords([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

// Laptop/Desktop + Mobile Interactive Zoom & Locate Controls inside MapContainer
function MapControlButtons({
  hasUserPos,
  followUser,
  isNavigating,
  onLocateClick,
}: {
  hasUserPos: boolean;
  followUser: boolean;
  isNavigating: boolean;
  onLocateClick: () => void;
}) {
  const map = useMap();
  const [zoomLevel, setZoomLevel] = useState(() => Math.round(map.getZoom()));

  useMapEvents({
    zoomend() {
      setZoomLevel(Math.round(map.getZoom()));
    },
  });

  return (
    <div
      className={`absolute right-3 md:right-4 z-[450] flex flex-col items-center gap-2 transition-all ${
        isNavigating ? "bottom-[168px] md:bottom-6" : "bottom-[225px] md:bottom-6"
      }`}
    >
      {/* Zoom In / Out Stack */}
      <div className="flex flex-col bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            map.zoomIn();
          }}
          className="w-10 h-9 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-colors cursor-pointer"
          title="Zoom In"
          aria-label="Zoom In"
        >
          <Plus size={17} />
        </button>
        <div className="text-[9px] font-black text-center text-slate-400 border-y border-slate-100 dark:border-slate-800 py-0.5 select-none pointer-events-none">
          {zoomLevel}x
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            map.zoomOut();
          }}
          className="w-10 h-9 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-colors cursor-pointer"
          title="Zoom Out"
          aria-label="Zoom Out"
        >
          <Minus size={17} />
        </button>
      </div>

      {/* GPS Center / Follow Me Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onLocateClick();
        }}
        className={`w-10 h-10 rounded-full border shadow-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer backdrop-blur-md ${
          followUser && hasUserPos
            ? "bg-blue-600 text-white border-blue-500 shadow-blue-600/30"
            : "bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
        }`}
        title="Center on My Live Location"
        aria-label="Center on My Live Location"
      >
        <Locate size={18} />
      </button>
    </div>
  );
}

export default function GoogleNavSystem({
  initialOrigin,
  initialDestination,
  onBack,
  headerAction,
}: {
  initialOrigin?: { name: string; coords: [number, number] };
  initialDestination?: { name: string; coords: [number, number] };
  onBack?: () => void;
  headerAction?: React.ReactNode;
}) {
  // Live GPS state
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const [liveLocality, setLiveLocality] = useState<string>("Locating...");
  const [isGpsActive, setIsGpsActive] = useState(false);
  const [followUser, setFollowUser] = useState(true);
  const [focusPoint, setFocusPoint] = useState<[number, number] | null>(null);

  // Origin & Destination state
  const [originName, setOriginName] = useState(initialOrigin?.name || "Your Location");
  const [originCoords, setOriginCoords] = useState<[number, number] | null>(
    initialOrigin?.coords || null
  );
  const [isOriginLive, setIsOriginLive] = useState(!initialOrigin);

  const [destName, setDestName] = useState(
    initialDestination?.name || "Kempegowda Bus Station (Majestic)"
  );
  const [destCoords, setDestCoords] = useState<[number, number]>(
    initialDestination?.coords || [12.9781, 77.5695]
  );

  // Mode: Driving / Two-Wheeler / Transit / Walking
  const [travelMode, setTravelMode] = useState<
    "driving" | "two_wheeler" | "transit" | "walking"
  >("driving");

  // Autocomplete Suggestions
  const [originSuggestions, setOriginSuggestions] = useState<PlaceSuggestion[]>([]);
  const [destSuggestions, setDestSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [activeInputFocus, setActiveInputFocus] = useState<
    "origin" | "destination" | null
  >(null);

  // Route calculation & Navigation Data
  const [routeResult, setRouteResult] = useState<DetailedRouteResult | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);

  // UI & Navigation HUD Mode
  const [isNavigating, setIsNavigating] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [showMobileStepsSheet, setShowMobileStepsSheet] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  // Map Appearance & Layer Controls
  const [styleKey, setStyleKey] = useState<string>("navigation");
  const [isStyleMenuOpen, setIsStyleMenuOpen] = useState(false);
  const [tileError, setTileError] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const geocodeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isOriginLiveRef = useRef(isOriginLive);
  const userPosRef = useRef<[number, number] | null>(null);
  useEffect(() => {
    isOriginLiveRef.current = isOriginLive;
  }, [isOriginLive]);
  useEffect(() => {
    userPosRef.current = userPos;
  }, [userPos]);

  // Pre-fill Origin / Destination from URL query params (?origin=...&dest=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const originParam = params.get("origin");
    const destParam = params.get("dest");
    if (originParam) {
      const matchOrigin = POPULAR_HUBS.find(
        (h) =>
          h.name.toLowerCase().includes(originParam.toLowerCase()) ||
          h.id.toLowerCase() === originParam.toLowerCase()
      );
      if (matchOrigin) {
        isOriginLiveRef.current = false;
        setIsOriginLive(false);
        setOriginName(matchOrigin.name);
        setOriginCoords([matchOrigin.lat, matchOrigin.lon]);
      }
    }
    if (destParam) {
      const matchDest = POPULAR_HUBS.find(
        (h) =>
          h.name.toLowerCase().includes(destParam.toLowerCase()) ||
          h.id.toLowerCase() === destParam.toLowerCase()
      );
      if (matchDest) {
        setDestName(matchDest.name);
        setDestCoords([matchDest.lat, matchDest.lon]);
      }
    }
  }, []);

  const hasMapboxToken = Boolean(MAPBOX_PUBLIC_TOKEN && MAPBOX_PUBLIC_TOKEN.trim() !== "");
  const activeStyle: MapboxStyleOption =
    MAPBOX_STYLES[styleKey] || MAPBOX_STYLES.navigation;

  // Detect and watch live GPS location
  const syncLiveLocation = useCallback(async () => {
    try {
      const coords = await requestBrowserLocation();
      const pos: [number, number] = [coords.latitude, coords.longitude];
      setUserPos(pos);
      setIsGpsActive(coords.isRealGps);

      const geo = await reverseGeocodeCoordinates(coords.latitude, coords.longitude);
      setLiveLocality(geo.locality);

      if (isOriginLiveRef.current) {
        setOriginCoords(pos);
        setOriginName(`Your Location (${geo.locality})`);
      }
    } catch (err) {
      console.warn("GPS sync error, using default Bengaluru coordinates:", err);
      const fallback: [number, number] = [12.9172, 77.6228];
      setUserPos(fallback);
      setLiveLocality("Central Silk Board");
      if (isOriginLiveRef.current) {
        setOriginCoords(fallback);
        setOriginName("Your Location (Silk Board)");
      }
    }
  }, []);

  // Initial GPS detection & continuous watch
  useEffect(() => {
    syncLiveLocation();

    if (typeof window !== "undefined" && navigator.geolocation) {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const newPos: [number, number] = [pos.coords.latitude, pos.coords.longitude];
          setUserPos(newPos);
          setIsGpsActive(true);
        },
        (err) => console.warn("Watch position error:", err),
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }
  }, [syncLiveLocation]);

  // Close search dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      const inDesktop =
        searchContainerRef.current && searchContainerRef.current.contains(target);
      const inMobile =
        mobileSearchRef.current && mobileSearchRef.current.contains(target);
      if (!inDesktop && !inMobile) {
        setActiveInputFocus(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch Route whenever Origin, Destination or Travel Mode changes (without spamming on GPS watch ticks)
  const calculateRoute = useCallback(
    async (fromCoords?: [number, number], toCoords?: [number, number]) => {
      const start = fromCoords || originCoords || userPosRef.current;
      const end = toCoords || destCoords;

      if (!start || !end) return;

      setIsLoadingRoute(true);
      try {
        const profile =
          travelMode === "walking"
            ? "walking"
            : travelMode === "two_wheeler"
            ? "cycling"
            : "driving";
        const result = await fetchDetailedRoute(start, end, profile);
        if (result) {
          setRouteResult(result);
          setCurrentStepIndex(0);
        }
      } catch (e) {
        console.warn("Route calculation failed:", e);
      } finally {
        setIsLoadingRoute(false);
      }
    },
    [originCoords, destCoords, travelMode]
  );

  // Trigger recalculation only on explicit origin/dest/mode changes
  useEffect(() => {
    if ((originCoords || userPosRef.current) && destCoords) {
      calculateRoute();
    }
  }, [originCoords, destCoords, travelMode, calculateRoute]);

  // Combined local + live geocoding search
  const runUnifiedSearch = useCallback(
    (query: string, targetField: "origin" | "destination") => {
      const trimmed = query.trim();
      const setTarget =
        targetField === "origin" ? setOriginSuggestions : setDestSuggestions;

      if (!trimmed) {
        setTarget(POPULAR_HUBS.slice(0, 6));
        return;
      }

      const lower = trimmed.toLowerCase();
      const hubMatches = POPULAR_HUBS.filter(
        (h) =>
          h.name.toLowerCase().includes(lower) ||
          (h.subtitle || "").toLowerCase().includes(lower)
      );
      const stopMatches: PlaceSuggestion[] = searchBmtcStops(trimmed, 4).map((s) => ({
        id: `stop-${s.id}`,
        name: s.name,
        subtitle: "BMTC Stop",
        lat: s.lat,
        lon: s.lon,
        source: "stop",
      }));

      const immediate = [...hubMatches, ...stopMatches].slice(0, 6);
      setTarget(immediate);

      if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
      if (trimmed.length >= 3) {
        setIsSearchingPlaces(true);
        geocodeTimerRef.current = setTimeout(async () => {
          try {
            const remote = await searchMapPlaces(
              trimmed,
              userPos || [12.9716, 77.5946],
              4
            );
            const seen = new Set(immediate.map((i) => i.name.toLowerCase()));
            const merged = [
              ...immediate,
              ...remote.filter((r) => !seen.has(r.name.toLowerCase())),
            ].slice(0, 7);
            setTarget(merged);
          } finally {
            setIsSearchingPlaces(false);
          }
        }, 260);
      }
    },
    [userPos]
  );

  // Handle Origin Input
  const handleOriginChange = (val: string) => {
    setOriginName(val);
    if (
      val.toLowerCase().includes("live") ||
      val.toLowerCase().includes("your location") ||
      val.toLowerCase().includes("current")
    ) {
      setIsOriginLive(true);
      setOriginCoords(userPos);
      setOriginSuggestions([]);
    } else {
      setIsOriginLive(false);
      runUnifiedSearch(val, "origin");
    }
  };

  // Handle Destination Input
  const handleDestChange = (val: string) => {
    setDestName(val);
    runUnifiedSearch(val, "destination");
  };

  // Select Place Suggestion
  const handlePickPlace = (
    place: PlaceSuggestion,
    field: "origin" | "destination"
  ) => {
    const coords: [number, number] = [place.lat, place.lon];
    setActiveInputFocus(null);
    if (field === "origin") {
      setOriginName(place.name);
      setOriginCoords(coords);
      setIsOriginLive(false);
      calculateRoute(coords, destCoords);
    } else {
      setDestName(place.name);
      setDestCoords(coords);
      calculateRoute(originCoords || userPos || undefined, coords);
    }
  };

  // Handle Enter key in inputs (pick top suggestion or geocode immediately)
  const handleInputKeyDown = async (
    e: React.KeyboardEvent<HTMLInputElement>,
    field: "origin" | "destination"
  ) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const list = field === "origin" ? originSuggestions : destSuggestions;
    if (list.length > 0) {
      handlePickPlace(list[0], field);
      return;
    }
    const query = field === "origin" ? originName : destName;
    if (query.trim().length >= 2) {
      setIsSearchingPlaces(true);
      const places = await searchMapPlaces(
        query,
        userPos || [12.9716, 77.5946],
        1
      );
      setIsSearchingPlaces(false);
      if (places.length > 0) {
        handlePickPlace(places[0], field);
      }
    }
  };

  // Swap Origin and Destination
  const handleSwap = () => {
    const prevOriginName = originName;
    const prevOriginCoords = originCoords || userPos;
    const prevDestName = destName;
    const prevDestCoords = destCoords;

    if (!prevOriginCoords || !prevDestCoords) return;

    setOriginName(prevDestName);
    setOriginCoords(prevDestCoords);
    setIsOriginLive(false);

    setDestName(prevOriginName);
    setDestCoords(prevOriginCoords);

    calculateRoute(prevDestCoords, prevOriginCoords);
  };

  // Set Origin directly to Live Location
  const handleUseLiveLocation = () => {
    setIsOriginLive(true);
    setActiveInputFocus(null);
    setOriginName(`Your Location (${liveLocality})`);
    if (userPos) {
      setOriginCoords(userPos);
      calculateRoute(userPos, destCoords);
    } else {
      syncLiveLocation();
    }
  };

  // Handle Tap on Map to Set Destination
  const handleMapClickDest = (coords: [number, number]) => {
    setDestCoords(coords);
    const nearest = findNearestStop(coords[0], coords[1]);
    const label = `Near ${nearest.name} (${coords[0].toFixed(3)}, ${coords[1].toFixed(3)})`;
    setDestName(label);
    calculateRoute(originCoords || userPos || undefined, coords);
  };

  // Turn-by-Turn Voice Prompt Announcer
  const speakVoiceInstruction = (text: string) => {
    if (
      voiceEnabled &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-IN";
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Start Live Navigation HUD
  const startNavigation = () => {
    if (!routeResult || routeResult.steps.length === 0) return;
    setIsNavigating(true);
    setFollowUser(true);
    setCurrentStepIndex(0);
    const firstStep = routeResult.steps[0];
    speakVoiceInstruction(
      `Starting navigation to ${destName}. In ${formatNavDistance(
        firstStep.distanceMeters
      )}, ${firstStep.instruction}.`
    );
  };

  // Exit Navigation
  const exitNavigation = () => {
    setIsNavigating(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  // Next / Previous Step in Navigation
  const nextStep = () => {
    if (!routeResult) return;
    if (currentStepIndex < routeResult.steps.length - 1) {
      const nextIdx = currentStepIndex + 1;
      setCurrentStepIndex(nextIdx);
      const st = routeResult.steps[nextIdx];
      setFocusPoint(st.location);
      speakVoiceInstruction(
        `In ${formatNavDistance(st.distanceMeters)}, ${st.instruction}.`
      );
    } else {
      speakVoiceInstruction("You have arrived at your destination.");
    }
  };

  const prevStep = () => {
    if (!routeResult) return;
    if (currentStepIndex > 0) {
      const prevIdx = currentStepIndex - 1;
      setCurrentStepIndex(prevIdx);
      const st = routeResult.steps[prevIdx];
      setFocusPoint(st.location);
      speakVoiceInstruction(st.instruction);
    }
  };

  // Helper to render maneuver turn icon
  const renderTurnIcon = (type: string, modifier?: string, size = 22) => {
    const mod = (modifier || "").toLowerCase();
    if (type === "arrive") return <Check size={size} className="text-emerald-500" />;
    if (mod.includes("right")) return <CornerUpRight size={size} />;
    if (mod.includes("left")) return <CornerUpLeft size={size} />;
    if (mod.includes("uturn")) return <RotateCcw size={size} className="text-amber-500" />;
    return <ArrowUp size={size} />;
  };

  // Compute Estimated Arrival Time
  const estimatedArrivalTime = useMemo(() => {
    if (!routeResult) return "--:--";
    const now = new Date();
    const arrivalDate = new Date(now.getTime() + routeResult.durationSeconds * 1000);
    return arrivalDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }, [routeResult]);

  // Reusable Dual Input + Mode Switcher Block
  const renderSearchInputs = (compact = false) => (
    <div className="space-y-2.5">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="p-1.5 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Back"
            >
              <ArrowLeft size={16} />
            </button>
          ) : (
            <Link
              href="/"
              className="p-1.5 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Home"
            >
              <ArrowLeft size={16} />
            </Link>
          )}
          <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-1.5 truncate">
            <Compass size={14} className="text-blue-500 shrink-0" />
            <span className="truncate">Google Navigation</span>
          </span>
        </div>

        {/* Map Style Switcher */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setIsStyleMenuOpen((p) => !p)}
            className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <span>{activeStyle.icon}</span>
            <span>{activeStyle.label}</span>
            <ChevronDown size={11} />
          </button>
          {isStyleMenuOpen && (
            <div className="absolute top-8 right-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-1 shadow-2xl flex flex-col gap-0.5 min-w-[145px] z-[700]">
              {Object.values(MAPBOX_STYLES).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStyleKey(st.id);
                    setTileError(false);
                    setIsStyleMenuOpen(false);
                  }}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-left cursor-pointer ${
                    styleKey === st.id
                      ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>
                    {st.icon} {st.label}
                  </span>
                  {styleKey === st.id && <span>✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mode Switcher Tabs (Always show labels cleanly on laptop & larger screens) */}
      <div className="flex items-center justify-between gap-1">
        {[
          { id: "driving", label: "Drive", icon: Car },
          { id: "two_wheeler", label: "Bike", icon: Bike },
          { id: "transit", label: "Transit", icon: Bus },
          { id: "walking", label: "Walk", icon: Footprints },
        ].map((mode) => {
          const Icon = mode.icon;
          const isSelected = travelMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setTravelMode(mode.id as any)}
              className={`flex-1 py-1.5 px-2 rounded-xl flex items-center justify-center gap-1.5 text-[11px] font-black transition-all cursor-pointer ${
                isSelected
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-500/25"
                  : "text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Icon size={13} />
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>

      {/* Dual Inputs: From & To */}
      <div className="relative flex flex-col gap-2">
        <div className="absolute left-[13px] top-[26px] bottom-[26px] w-0.5 bg-slate-300 dark:bg-slate-700 z-0" />

        {/* ORIGIN */}
        <div className="flex items-center gap-2 relative z-20">
          <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-950/70 border border-blue-400 flex items-center justify-center shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
          </div>
          <div className="flex-1 min-w-0 relative">
            <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl px-2.5 py-1.5 focus-within:border-blue-500 transition-colors">
              <input
                type="text"
                value={originName}
                onChange={(e) => handleOriginChange(e.target.value)}
                onFocus={() => {
                  setActiveInputFocus("origin");
                  runUnifiedSearch(
                    isOriginLive ? "" : originName,
                    "origin"
                  );
                }}
                onKeyDown={(e) => handleInputKeyDown(e, "origin")}
                placeholder="Choose starting point or live location..."
                className="w-full bg-transparent text-xs font-bold text-slate-900 dark:text-white outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={handleUseLiveLocation}
                className={`text-[9px] font-black px-2 py-0.5 rounded-lg whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  isOriginLive
                    ? "bg-blue-600 text-white"
                    : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-100"
                }`}
                title="Use Live GPS"
              >
                <Radio size={9} className="inline mr-1" />
                Live GPS
              </button>
            </div>

            {activeInputFocus === "origin" && originSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1 z-[750] max-h-52 overflow-y-auto">
                {isSearchingPlaces && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] text-slate-400 font-semibold">
                    <Loader2 size={11} className="animate-spin" /> Searching places...
                  </div>
                )}
                {originSuggestions.map((s) => (
                  <button
                    key={`orig-${s.id}`}
                    type="button"
                    onClick={() => handlePickPlace(s, "origin")}
                    className="w-full text-left p-2 rounded-xl text-xs hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2 font-bold cursor-pointer"
                  >
                    <MapPin size={13} className="text-blue-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="truncate block text-slate-800 dark:text-slate-100">{s.name}</span>
                      {s.subtitle && (
                        <span className="truncate block text-[10px] font-medium text-slate-400">
                          {s.subtitle}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* DESTINATION */}
        <div className="flex items-center gap-2 relative z-10">
          <div className="w-7 h-7 rounded-full bg-red-100 dark:bg-red-950/70 border border-red-400 flex items-center justify-center shrink-0">
            <MapPin size={14} className="text-red-600 dark:text-red-400" />
          </div>
          <div className="flex-1 min-w-0 relative">
            <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl px-2.5 py-1.5 focus-within:border-red-500 transition-colors">
              <input
                type="text"
                value={destName}
                onChange={(e) => handleDestChange(e.target.value)}
                onFocus={() => {
                  setActiveInputFocus("destination");
                  runUnifiedSearch(destName, "destination");
                }}
                onKeyDown={(e) => handleInputKeyDown(e, "destination")}
                placeholder="Type any place, landmark or address..."
                className="w-full bg-transparent text-xs font-bold text-slate-900 dark:text-white outline-none placeholder:text-slate-400"
              />
              {destName && (
                <button
                  type="button"
                  onClick={() => {
                    setDestName("");
                    setActiveInputFocus("destination");
                    setDestSuggestions(POPULAR_HUBS.slice(0, 6));
                  }}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  title="Clear destination"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {activeInputFocus === "destination" && destSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1 z-[750] max-h-52 overflow-y-auto">
                {isSearchingPlaces && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] text-slate-400 font-semibold">
                    <Loader2 size={11} className="animate-spin" /> Searching places...
                  </div>
                )}
                {destSuggestions.map((s) => (
                  <button
                    key={`dest-${s.id}`}
                    type="button"
                    onClick={() => handlePickPlace(s, "destination")}
                    className="w-full text-left p-2 rounded-xl text-xs hover:bg-red-50 dark:hover:bg-slate-800 flex items-center gap-2 font-bold cursor-pointer"
                  >
                    <MapPin size={13} className="text-red-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="truncate block text-slate-800 dark:text-slate-100">{s.name}</span>
                      {s.subtitle && (
                        <span className="truncate block text-[10px] font-medium text-slate-400">
                          {s.subtitle}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Swap From / To */}
          <button
            type="button"
            onClick={handleSwap}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center shrink-0 transition-transform active:scale-95 shadow-xs cursor-pointer"
            title="Swap Origin & Destination"
          >
            <ArrowRightLeft size={13} />
          </button>
        </div>
      </div>

      {/* Popular Hubs Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
        <span className="text-[9px] uppercase font-bold text-slate-400 shrink-0">Popular:</span>
        {POPULAR_HUBS.slice(0, compact ? 5 : 8).map((hub) => (
          <button
            key={hub.id}
            type="button"
            onClick={() => handlePickPlace(hub, "destination")}
            className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-300 hover:text-blue-600 shrink-0 whitespace-nowrap transition-colors cursor-pointer"
          >
            {hub.name.split(" (")[0].replace(" Junction", "")}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="relative w-full h-full bg-slate-100 dark:bg-[#09090b] overflow-hidden flex flex-col md:flex-row font-sans">
      {/* ==================================================================== */}
      {/* DESKTOP & LAPTOP SIDEBAR PANEL (md: 768px and above) - ZERO OVERLAP */}
      {/* ==================================================================== */}
      {desktopSidebarOpen && !isNavigating && (
        <aside
          ref={searchContainerRef}
          className="hidden md:flex flex-col w-[350px] lg:w-[390px] xl:w-[420px] h-full shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30 shadow-xl relative"
        >
          {/* Fixed Search Header inside Sidebar */}
          <div className="relative z-20 shrink-0 p-3.5 lg:p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {renderSearchInputs(false)}
          </div>

          {/* Scrollable Route Summary & Turn-by-Turn Directions */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 lg:p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/50">
            {isLoadingRoute && (
              <div className="flex items-center justify-center gap-2 py-6 text-xs font-bold text-slate-500">
                <Loader2 size={16} className="animate-spin text-blue-500" />
                <span>Calculating fastest road route...</span>
              </div>
            )}

            {!isLoadingRoute && routeResult && (
              <>
                {/* Route Summary + Start Navigation */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                          {formatNavDuration(routeResult.durationSeconds)}
                        </span>
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          ({formatNavDistance(routeResult.distanceMeters)})
                        </span>
                      </div>
                      <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mt-0.5">
                        {routeResult.summary}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[9px] uppercase font-black text-slate-400 block">
                        ETA Arrival
                      </span>
                      <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                        {estimatedArrivalTime}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={startNavigation}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 rounded-xl shadow-md shadow-emerald-600/25 active:scale-[0.98] transition-all text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play size={14} fill="currentColor" /> Start Turn-by-Turn Navigation
                  </button>
                </div>

                {/* Full Turn-by-Turn Steps List */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-sm">
                  <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <Navigation size={13} className="text-blue-500" />
                      Directions ({routeResult.steps.length} steps)
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">
                      Click step to focus
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {routeResult.steps.map((step, idx) => (
                      <button
                        key={`desk-step-${idx}`}
                        type="button"
                        onClick={() => {
                          setFollowUser(false);
                          setFocusPoint(step.location);
                        }}
                        className="w-full text-left p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors flex items-start gap-2.5 text-xs cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5 text-slate-700 dark:text-slate-200">
                          {renderTurnIcon(step.type, step.modifier, 13)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white leading-snug">
                            {step.instruction}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                            {step.roadName} · {formatNavDistance(step.distanceMeters)}
                          </p>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0 mt-0.5">
                          {formatNavDuration(step.durationSeconds)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>
      )}

      {/* ==================================================================== */}
      {/* MAP AREA (FLEX-1 ON LAPTOP/DESKTOP, FULLSCREEN ON MOBILE) */}
      {/* ==================================================================== */}
      <div className="relative flex-1 h-full min-w-0 min-h-0 overflow-hidden">
        {/* Desktop Collapse/Expand Sidebar Toggle Tab */}
        {!isNavigating && (
          <button
            type="button"
            onClick={() => setDesktopSidebarOpen((p) => !p)}
            className="hidden md:flex items-center gap-1.5 absolute top-3 left-3 z-[500] bg-white/95 dark:bg-slate-900/95 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-2 rounded-xl shadow-lg text-xs font-bold transition-all cursor-pointer backdrop-blur-md"
            title={desktopSidebarOpen ? "Hide Route Panel" : "Show Route Panel"}
          >
            {desktopSidebarOpen ? (
              <>
                <ChevronLeft size={15} />
                <span className="hidden lg:inline">Hide Panel</span>
              </>
            ) : (
              <>
                <ChevronRight size={15} />
                <span>Directions</span>
              </>
            )}
          </button>
        )}

        {/* Optional Mode Switcher / Header Action Slot (Right side of map, zero overlap) */}
        {headerAction && (
          <div className="hidden md:block absolute top-3 right-3 z-[550]">
            {headerAction}
          </div>
        )}

        {/* MOBILE FLOATING SEARCH CARD (< md) */}
        <AnimatePresence>
          {!isNavigating && (
            <motion.div
              initial={{ opacity: 0, y: -15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="md:hidden absolute top-2.5 left-2.5 right-2.5 z-[500] pointer-events-none"
            >
              <div
                ref={mobileSearchRef}
                className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 rounded-3xl shadow-2xl p-3 pointer-events-auto"
              >
                {renderSearchInputs(true)}
                {headerAction && <div className="mt-2 flex justify-end">{headerAction}</div>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* MOBILE FLOATING ROUTE SUMMARY CARD (< md) - Cleared above BottomNav */}
        <AnimatePresence>
          {!isNavigating && routeResult && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="md:hidden absolute bottom-[82px] left-2.5 right-2.5 z-[500] pointer-events-none"
            >
              <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 rounded-3xl shadow-2xl p-3.5 pointer-events-auto">
                <div className="flex items-center justify-between mb-2.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                        {formatNavDuration(routeResult.durationSeconds)}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        ({formatNavDistance(routeResult.distanceMeters)})
                      </span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 truncate max-w-[200px]">
                      {routeResult.summary}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-[9px] uppercase font-black text-slate-400 block">
                      ETA
                    </span>
                    <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                      {estimatedArrivalTime}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={startNavigation}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 rounded-2xl shadow-lg shadow-emerald-600/30 active:scale-95 transition-all text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play size={14} fill="currentColor" /> Start Navigation
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMobileStepsSheet((p) => !p)}
                    className="px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <span>Steps ({routeResult.steps.length})</span>
                    {showMobileStepsSheet ? (
                      <ChevronDown size={13} />
                    ) : (
                      <ChevronUp size={13} />
                    )}
                  </button>
                </div>

                <AnimatePresence>
                  {showMobileStepsSheet && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2 max-h-40 overflow-y-auto pr-1"
                    >
                      {routeResult.steps.map((step, idx) => (
                        <div
                          key={`mob-step-${idx}`}
                          className="flex items-start gap-2 text-xs"
                        >
                          <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5 text-slate-600 dark:text-slate-300">
                            {renderTurnIcon(step.type, step.modifier, 12)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white leading-tight">
                              {step.instruction}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {step.roadName} · {formatNavDistance(step.distanceMeters)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ACTIVE TURN-BY-TURN NAVIGATION HUD (Both Mobile & Laptop) */}
        <AnimatePresence>
          {isNavigating && routeResult && routeResult.steps[currentStepIndex] && (
            <>
              {/* Top Green Turn Banner */}
              <motion.div
                initial={{ opacity: 0, y: -25 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -25 }}
                className="absolute top-3 left-3 right-3 md:left-4 md:top-4 md:right-auto md:w-[420px] z-[600]"
              >
                <div className="bg-[#0f5132] text-white p-3.5 md:p-4 rounded-3xl shadow-2xl border border-emerald-500/40 backdrop-blur-xl">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 shadow-inner">
                      {renderTurnIcon(
                        routeResult.steps[currentStepIndex].type,
                        routeResult.steps[currentStepIndex].modifier,
                        26
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <span className="text-xl md:text-2xl font-black text-white tracking-tight block">
                        In{" "}
                        {formatNavDistance(
                          routeResult.steps[currentStepIndex].distanceMeters
                        )}
                      </span>
                      <p className="text-xs md:text-sm font-extrabold text-emerald-100 leading-snug mt-0.5 line-clamp-2">
                        {routeResult.steps[currentStepIndex].instruction}
                      </p>
                      <p className="text-[10px] text-emerald-200/80 font-bold uppercase tracking-wider mt-1 truncate">
                        Then: {routeResult.steps[currentStepIndex].roadName}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setVoiceEnabled((p) => !p)}
                      className={`p-2 rounded-2xl backdrop-blur-md transition-all active:scale-95 cursor-pointer shrink-0 ${
                        voiceEnabled
                          ? "bg-white/25 text-white"
                          : "bg-black/30 text-emerald-200"
                      }`}
                      title="Voice directions toggle"
                    >
                      {voiceEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
                    </button>
                  </div>

                  {/* Step Controls */}
                  <div className="flex items-center justify-between pt-2 mt-2 border-t border-white/20 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={prevStep}
                      disabled={currentStepIndex === 0}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      ← Prev Turn
                    </button>
                    <span className="text-emerald-100 font-mono">
                      Step {currentStepIndex + 1} / {routeResult.steps.length}
                    </span>
                    <button
                      type="button"
                      onClick={nextStep}
                      disabled={currentStepIndex === routeResult.steps.length - 1}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      Next Turn →
                    </button>
                  </div>
                </div>
              </motion.div>

              {/* Bottom Navigation Control Bar */}
              <motion.div
                initial={{ opacity: 0, y: 25 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 25 }}
                className="absolute bottom-[82px] md:bottom-5 left-3 right-3 md:left-4 md:right-auto md:w-[420px] z-[600]"
              >
                <div className="bg-slate-900/95 text-white p-3.5 md:p-4 rounded-3xl shadow-2xl border border-slate-800 backdrop-blur-xl flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl md:text-2xl font-black text-emerald-400">
                        {formatNavDuration(routeResult.durationSeconds)}
                      </span>
                      <span className="text-xs md:text-sm font-bold text-slate-400">
                        ({formatNavDistance(routeResult.distanceMeters)})
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-300 font-bold mt-0.5">
                      <span>ETA {estimatedArrivalTime}</span>
                      <span>·</span>
                      <span className="text-emerald-400">
                        {isGpsActive ? "GPS Locked" : "Live Route"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFollowUser(true);
                        if (userPos) setFocusPoint(userPos);
                      }}
                      className="p-2.5 rounded-full bg-slate-800 hover:bg-slate-700 text-blue-400 active:scale-95 transition-all shadow-md cursor-pointer"
                      title="Re-center on Live Location"
                    >
                      <Locate size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={exitNavigation}
                      className="px-4 h-10 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center gap-1.5 font-black text-xs active:scale-95 transition-all shadow-lg shadow-rose-600/30 cursor-pointer"
                      title="Exit Navigation"
                    >
                      <X size={16} />
                      <span>Exit</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* LEAFLET MAP CANVAS */}
        <MapContainer
          center={originCoords || userPos || [12.9716, 77.5946]}
          zoom={13}
          scrollWheelZoom={true}
          doubleClickZoom={true}
          touchZoom={true}
          className="w-full h-full bg-[#09090b] z-0"
          zoomControl={false}
        >
          {/* Mapbox HD Tiles when token is available, automatic OSM fallback otherwise */}
          {hasMapboxToken && !tileError ? (
            <TileLayer
              key={`mapbox-tile-${activeStyle.styleId}`}
              attribution='&copy; <a href="https://www.mapbox.com/">Mapbox</a>'
              url={`https://api.mapbox.com/styles/v1/mapbox/${activeStyle.styleId}/tiles/256/{z}/{x}/{y}@2x?access_token=${MAPBOX_PUBLIC_TOKEN}`}
              tileSize={256}
              maxZoom={22}
              eventHandlers={{
                tileerror: () => setTileError(true),
              }}
            />
          ) : (
            <TileLayer
              key={`osm-tile-${styleKey}`}
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url={
                styleKey === "night"
                  ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                  : styleKey === "satellite"
                  ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              }
              maxZoom={19}
            />
          )}

          <MapCameraController
            routeCoords={routeResult?.coordinates || null}
            isNavigating={isNavigating}
            userPos={userPos}
            followUser={followUser}
            focusPoint={focusPoint}
            sidebarOpen={desktopSidebarOpen}
            onUserPan={() => setFollowUser(false)}
          />

          <MapClickHandler onSelectDestCoords={handleMapClickDest} />

          <MapControlButtons
            hasUserPos={Boolean(userPos)}
            followUser={followUser}
            isNavigating={isNavigating}
            onLocateClick={() => {
              setFollowUser(true);
              if (userPos) {
                setFocusPoint([userPos[0], userPos[1]]);
              } else {
                syncLiveLocation();
              }
            }}
          />

          {/* Starting Point / Live GPS Marker */}
          {(originCoords || userPos) && (
            <Marker position={originCoords || userPos!} icon={getStartGpsIcon()}>
              <Popup>
                <div className="p-1 font-sans text-xs">
                  <span className="text-[9px] uppercase font-bold text-blue-500 block">
                    Starting Point
                  </span>
                  <strong className="text-slate-800 text-sm">{originName}</strong>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Destination Marker */}
          {destCoords && (
            <Marker position={destCoords} icon={getDestPinIcon()}>
              <Popup>
                <div className="p-1 font-sans text-xs">
                  <span className="text-[9px] uppercase font-bold text-red-500 block">
                    Destination
                  </span>
                  <strong className="text-slate-800 text-sm">{destName}</strong>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Real Road Polyline Route */}
          {routeResult && routeResult.coordinates.length > 0 && (
            <>
              <Polyline
                positions={routeResult.coordinates}
                color="#0f172a"
                weight={9}
                opacity={0.75}
              />
              <Polyline
                positions={routeResult.coordinates}
                color="#1a73e8"
                weight={6}
                opacity={1}
              />
            </>
          )}
        </MapContainer>
      </div>
    </div>
  );
}
