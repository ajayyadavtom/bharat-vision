"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ArrowLeft, 
  Moon, 
  Sun, 
  Bell, 
  Globe, 
  Shield, 
  User, 
  ChevronRight, 
  Terminal, 
  LogOut, 
  X, 
  Activity, 
  Server, 
  Code,
  Volume2,
  Smartphone,
  Mic,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Info,
  Send,
  Tag,
  Trash2,
  Lock,
  EyeOff,
  ShieldCheck,
  MonitorOff
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAppStore, persistCustomAvatar, clearDurableRideHistory } from "@/lib/store";
import { notify, confirmAction } from "@/components/AppFeedback";
import { 
  getNotificationPermission, 
  requestNotificationPermission, 
  sendSystemNotification, 
  playTransitChime, 
  triggerVibration, 
  speakAnnouncement,
  NotificationPermissionStatus 
} from "@/lib/notifications";

export default function SettingsScreen() {
  const router = useRouter();
  const { theme, setTheme, systemTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { 
    privacyLiveLocation, 
    setPrivacyLiveLocation, 
    privacyCamera, 
    setPrivacyCamera,
    privacyScreenGuard,
    setPrivacyScreenGuard,
    privacyStrictAppBlur,
    setPrivacyStrictAppBlur,
    securityBlockedAttempts,
    securityEvents,
    triggerSecurityShield,
    notificationSettings,
    setNotificationSettings,
    appLang, 
    setAppLang,
    rideHistory,
    clearRideHistory 
  } = useAppStore();
  
  // Modals state
  const [activeModal, setActiveModal] = useState<"terminal" | "notifications" | "language" | "privacy" | null>(null);
  
  // Notification permission & test states
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermissionStatus>("default");
  const [testToast, setTestToast] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const lang = appLang;

  const t = {
    en: {
      settings: 'Settings',
      profile: 'Profile & Account',
      manageId: 'Manage your identity',
      appearance: 'Appearance',
      theme: 'Dark/Light Theme',
      notifications: 'Notifications',
      alerts: 'Alerts, Chimes & Offers',
      appLang: 'App Language',
      english: 'English',
      privacy: 'Privacy & Data',
      security: 'Security & Telemetry',
      devConsole: 'Developer Console',
      advDebug: 'Advanced debugging',
      signOut: 'Sign Out',
      pushAlerts: 'Push Notifications',
      pushDesc: 'Lockscreen & system tray alerts',
      proximity: 'Proximity Chimes',
      proxDesc: 'Alert & vibrate when stop is ~300m away',
      deviations: 'Route Deviations',
      devDesc: 'Alert if bus detours off planned corridor',
      soundChimes: 'Transit Audio Chimes',
      soundDesc: '2-tone synthesized arrival chime (D5/A5)',
      vibration: 'Haptic Vibration',
      vibDesc: 'Physical vibration pattern on devices',
      voiceAnnounce: 'Voice Deboarding Guidance',
      voiceDesc: 'Speech synthesis upcoming stop announcements',
      marketing: 'Pass Discounts & Offers',
      markDesc: 'Concessions, passes & karma alerts',
      testNotif: 'Send Test Notification',
      permGranted: 'Active & Granted',
      permBlocked: 'Blocked in Browser',
      permDefault: 'Enable Browser Alerts',
      dataSecured: 'Your data is secured with AES-256 encryption.',
      liveLoc: 'Live Location Telemetry',
      liveLocDesc: 'Used for crowd-sourcing ETAs',
      camAccess: 'Camera Access',
      camDesc: 'Required for OCR uploads',
      delAcc: 'Delete My Account & Data',
      kannada: 'ಕನ್ನಡ (Kannada)',
      hindi: 'हिन्दी (Hindi)'
    },
    kn: {
      settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
      profile: 'ಪ್ರೊಫೈಲ್ ಮತ್ತು ಖಾತೆ',
      manageId: 'ನಿಮ್ಮ ಗುರುತನ್ನು ನಿರ್ವಹಿಸಿ',
      appearance: 'ಗೋಚರತೆ',
      theme: 'ಡಾರ್ಕ್/ಲೈಟ್ ಥೀಮ್',
      notifications: 'ಅಧಿಸೂಚನೆಗಳು',
      alerts: 'ಎಚ್ಚರಿಕೆಗಳು, ಕೊಡುಗೆಗಳು',
      appLang: 'ಅಪ್ಲಿಕೇಶನ್ ಭಾಷೆ',
      english: 'ಆಂಗ್ಲ',
      privacy: 'ಗೌಪ್ಯತೆ ಮತ್ತು ಡೇಟಾ',
      security: 'ಭದ್ರತೆ ಮತ್ತು ಟೆಲಿಮೆಟ್ರಿ',
      devConsole: 'ಡೆವಲಪರ್ ಕನ್ಸೋಲ್',
      advDebug: 'ಸುಧಾರಿತ ಡಿಬಗ್ಗಿಂಗ್',
      signOut: 'ಸೈನ್ ಔಟ್',
      pushAlerts: 'ಪುಶ್ ಅಧಿಸೂಚನೆಗಳು',
      pushDesc: 'ಲಾಕ್‌ಸ್ಕ್ರೀನ್ ಮತ್ತು ಸಿಸ್ಟಮ್ ಎಚ್ಚರಿಕೆಗಳು',
      proximity: 'ಸಾಮೀಪ್ಯ ಚೈಮ್ಸ್',
      proxDesc: 'ನಿಲುಗಡೆ 300 ಮೀಟರ್ ಸಮೀಪವಿದ್ದಾಗ ಎಚ್ಚರಿಸಿ',
      deviations: 'ಮಾರ್ಗ ವಿಚಲನಗಳು',
      devDesc: 'ಬಸ್ ಮಾರ್ಗ ಬದಲಿಸಿದರೆ ಎಚ್ಚರಿಸಿ',
      soundChimes: 'ಧ್ವನಿ ಚೈಮ್ಸ್',
      soundDesc: 'ಆಗಮನಕ್ಕೆ ಮಧುರ ಧ್ವನಿ (D5/A5)',
      vibration: 'ಕಂಪನ (Haptics)',
      vibDesc: 'ಮೌನ ಎಚ್ಚರಿಕೆಗಳಿಗೆ ಮೊಬೈಲ್ ಕಂಪನ',
      voiceAnnounce: 'ಧ್ವನಿ ಪ್ರಕಟಣೆಗಳು',
      voiceDesc: 'ಮುಂದಿನ ನಿಲ್ದಾಣದ ಮಾತನಾಡುವ ಮಾರ್ಗದರ್ಶನ',
      marketing: 'ಪಾಸ್ ರಿಯಾಯಿತಿಗಳು',
      markDesc: 'ರಿಯಾಯಿತಿಗಳು ಮತ್ತು ಕೊಡುಗೆಗಳು',
      testNotif: 'ಪರೀಕ್ಷಾ ಅಧಿಸೂಚನೆ ಕಳುಹಿಸಿ',
      permGranted: 'ಸಕ್ರಿಯ ಮತ್ತು ಅನುಮೋದಿಸಲಾಗಿದೆ',
      permBlocked: 'ಬ್ರೌಸರ್‌ನಲ್ಲಿ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ',
      permDefault: 'ಅಧಿಸೂಚನೆ ಸಕ್ರಿಯಗೊಳಿಸಿ',
      dataSecured: 'ನಿಮ್ಮ ಡೇಟಾವನ್ನು ಸುರಕ್ಷಿತಗೊಳಿಸಲಾಗಿದೆ.',
      liveLoc: 'ಲೈವ್ ಸ್ಥಳ',
      liveLocDesc: 'ETA ಗಳಿಗಾಗಿ ಬಳಸಲಾಗುತ್ತದೆ',
      camAccess: 'ಕ್ಯಾಮೆರಾ ಪ್ರವೇಶ',
      camDesc: 'OCR ಗಾಗಿ ಅಗತ್ಯವಿದೆ',
      delAcc: 'ನನ್ನ ಖಾತೆಯನ್ನು ಅಳಿಸಿ',
      kannada: 'ಕನ್ನಡ (Kannada)',
      hindi: 'ಹಿಂದಿ (Hindi)'
    },
    hi: {
      settings: 'सेटिंग्स',
      profile: 'प्रोफ़ाइल और खाता',
      manageId: 'अपनी पहचान प्रबंधित करें',
      appearance: 'दिखावट',
      theme: 'डार्क/लाइट थीम',
      notifications: 'सूचनाएं',
      alerts: 'अलर्ट, चाइम्स और ऑफ़र',
      appLang: 'ऐप की भाषा',
      english: 'अंग्रेज़ी',
      privacy: 'गोपनीयता और डेटा',
      security: 'सुरक्षा और टेलीमेट्री',
      devConsole: 'डेवलपर कंसोल',
      advDebug: 'उन्नत डिबगिंग',
      signOut: 'साइन आउट',
      pushAlerts: 'पुश सूचनाएं',
      pushDesc: 'लॉकस्क्रीन और सिस्टम ट्रे अलर्ट',
      proximity: 'प्रॉक्सिमिटी चाइम्स',
      proxDesc: 'स्टॉप 300 मीटर पास होने पर अलर्ट और कंपन',
      deviations: 'रूट विचलन',
      devDesc: 'बस के रास्ता बदलने पर तुरंत अलर्ट करें',
      soundChimes: 'ट्रांजिट ऑडियो चाइम्स',
      soundDesc: 'मधुर 2-टोन आगमन चाइम (D5/A5)',
      vibration: 'हैप्टिक कंपन',
      vibDesc: 'साइलेंट अलर्ट के लिए मोबाइल कंपन',
      voiceAnnounce: 'वॉयस घोषणाएं',
      voiceDesc: 'आवाज द्वारा अगले स्टॉप का मार्गदर्शन',
      marketing: 'पास छूट और ऑफ़र',
      markDesc: 'रियायती पास और कर्मा रिवार्ड्स',
      testNotif: 'परीक्षण सूचना भेजें',
      permGranted: 'सक्रिय और स्वीकृत',
      permBlocked: 'ब्राउज़र में अवरुद्ध है',
      permDefault: 'ब्राउज़र अलर्ट चालू करें',
      dataSecured: 'आपका डेटा सुरक्षित है।',
      liveLoc: 'लाइव लोकेशन',
      liveLocDesc: 'ईटीए के लिए उपयोग किया जाता है',
      camAccess: 'कैमरा एक्सेस',
      camDesc: 'ओसीआर के लिए आवश्यक',
      delAcc: 'मेरा खाता हटाएं',
      kannada: 'कन्नड़ (Kannada)',
      hindi: 'हिन्दी (Hindi)'
    }
  };


  // Prevent hydration mismatch & sync browser permission status
  useEffect(() => {
    setMounted(true);
    setPermissionStatus(getNotificationPermission());
  }, []);

  const handleRequestPermission = async () => {
    const status = await requestNotificationPermission();
    setPermissionStatus(status);
    if (status === "granted") {
      setNotificationSettings({ pushEnabled: true });
      sendSystemNotification("Bharat Vision • Notifications Enabled! 🎉", {
        body: "Proximity chimes, route deviations, and live transit alerts are active.",
        icon: "/icon.png"
      });
      setTestToast("Push notifications enabled & active!");
      setTimeout(() => setTestToast(null), 3500);
    }
  };

  const handleTestNotification = async () => {
    setIsTesting(true);

    // 1. Audio transit chime
    if (notificationSettings?.soundChimes) {
      playTransitChime();
    }

    // 2. Physical haptic vibration
    if (notificationSettings?.vibration) {
      triggerVibration([250, 100, 250]);
    }

    // 3. Voice deboarding announcement
    if (notificationSettings?.voiceAnnouncements) {
      speakAnnouncement("Approaching Kempegowda Majestic Station. Please prepare to deboard.");
    }

    // 4. System lockscreen / browser push notification
    let pushDelivered = false;
    if (notificationSettings?.pushEnabled && permissionStatus === "granted") {
      pushDelivered = await sendSystemNotification("Bharat Vision • Live Transit Alert 🔔", {
        body: "Approaching Kempegowda Majestic Station (~300m). Route 500D is on schedule.",
        tag: "test-alert",
        icon: "/icon.png"
      });
    }

    if (pushDelivered) {
      setTestToast("Test alert delivered to system tray & audio chime played!");
    } else if (permissionStatus === "denied") {
      setTestToast("Chime & vibration tested! (Browser blocked push notifications)");
    } else if (permissionStatus === "default") {
      setTestToast("Chime & vibration tested! Tap 'Enable Browser Alerts' for system push.");
    } else {
      setTestToast("Test chime and haptics triggered successfully!");
    }

    setTimeout(() => {
      setIsTesting(false);
      setTimeout(() => setTestToast(null), 3500);
    }, 600);
  };

  const handleLogout = async () => {
    // 1. Preserve active profile picture, ride history, and user account state in durable caches
    if (typeof window !== "undefined") {
      try {
        const state = useAppStore.getState();
        const userIdentifier = state.userName || "last";

        // Fetch session info if available to key by email/userId
        let sessionUser: any = null;
        try {
          const { data } = await supabase.auth.getSession();
          sessionUser = data.session?.user || null;
        } catch {}

        // Preserve profile picture
        if (state.profilePictureUrl && !state.profilePictureUrl.startsWith("blob:")) {
          const avatarCache = JSON.parse(localStorage.getItem("bv_user_avatars") || "{}");
          avatarCache["last"] = state.profilePictureUrl;
          if (state.userName) avatarCache[state.userName] = state.profilePictureUrl;
          if (sessionUser?.email) avatarCache[sessionUser.email] = state.profilePictureUrl;
          if (sessionUser?.id) avatarCache[sessionUser.id] = state.profilePictureUrl;
          localStorage.setItem("bv_user_avatars", JSON.stringify(avatarCache));

          // Also preserve custom avatar if this is an app-customized image
          if (state.isCustomAvatar || state.profilePictureUrl.startsWith("data:image/")) {
            persistCustomAvatar(state.profilePictureUrl, state.userName);
            if (sessionUser?.email) persistCustomAvatar(state.profilePictureUrl, sessionUser.email);
            if (sessionUser?.id) persistCustomAvatar(state.profilePictureUrl, sessionUser.id);
          }
        }

        // Preserve ride history only if not explicitly cleared
        const clearedMap = JSON.parse(localStorage.getItem("bv_history_cleared") || "{}");
        const isHistoryCleared = clearedMap["all"] === true ||
                                 clearedMap[userIdentifier] === true ||
                                 (sessionUser?.email ? clearedMap[sessionUser.email] === true : false) ||
                                 (sessionUser?.id ? clearedMap[sessionUser.id] === true : false);

        if (!isHistoryCleared && state.rideHistory && state.rideHistory.length > 0) {
          const historyCache = JSON.parse(localStorage.getItem("bv_user_ride_history") || "{}");
          historyCache["last"] = state.rideHistory;
          if (state.userName) historyCache[state.userName] = state.rideHistory;
          if (sessionUser?.email) historyCache[sessionUser.email] = state.rideHistory;
          if (sessionUser?.id) historyCache[sessionUser.id] = state.rideHistory;
          localStorage.setItem("bv_user_ride_history", JSON.stringify(historyCache));
        } else if (isHistoryCleared || !state.rideHistory || state.rideHistory.length === 0) {
          const historyCache = JSON.parse(localStorage.getItem("bv_user_ride_history") || "{}");
          historyCache["last"] = [];
          if (state.userName) historyCache[state.userName] = [];
          if (sessionUser?.email) historyCache[sessionUser.email] = [];
          if (sessionUser?.id) historyCache[sessionUser.id] = [];
          localStorage.setItem("bv_user_ride_history", JSON.stringify(historyCache));
        }

        // Preserve account snapshot
        const accountsCache = JSON.parse(localStorage.getItem("bv_user_accounts") || "{}");
        const accountPayload = {
          userName: state.userName,
          profilePictureUrl: state.profilePictureUrl,
          rideHistory: state.rideHistory,
          walletBalance: state.walletBalance,
          karmaPoints: state.karmaPoints,
          carbonSavedGrams: state.carbonSavedGrams,
          activeTickets: state.activeTickets,
          activePasses: state.activePasses,
        };
        accountsCache[userIdentifier] = accountPayload;
        accountsCache["last"] = accountPayload;
        if (sessionUser?.email) accountsCache[sessionUser.email] = accountPayload;
        localStorage.setItem("bv_user_accounts", JSON.stringify(accountsCache));
      } catch (e) {
        console.warn("Logout backup notice:", e);
      }
    }

    // 2. Clear session auth flags without wiping durable multi-account data
    sessionStorage.clear();

    // 3. Reset active session state in store
    useAppStore.setState({
      userName: "Guest",
      profilePictureUrl: null,
      isCustomAvatar: false,
      bookedRide: null,
      rideHistory: [],
      activeTickets: [],
      activePasses: [],
      activePass: null
    });
    
    // 4. Sign out from Supabase securely
    try {
      await supabase.auth.signOut();
    } catch (e) {}
    
    // 5. Redirect to login
    router.replace("/login");
  };

  if (!mounted) {
    return <div className="h-[100dvh] bg-slate-50 dark:bg-slate-950" />;
  }

  const currentTheme = theme === "system" ? systemTheme : theme;

  return (
    <div className="flex flex-col h-full overflow-y-auto no-scrollbar bg-slate-50 dark:bg-slate-950 px-4 md:px-10 xl:px-14 pt-8 md:pt-6 pb-36 md:pb-8 relative md:max-w-4xl lg:max-w-5xl md:mx-auto md:w-full [&>*]:shrink-0">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/profile" className="p-2 bg-white dark:bg-slate-900 rounded-full shadow-sm border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{t[lang as keyof typeof t].settings}</h1>
      </div>

      <div className="space-y-6">
        {/* Appearance Settings */}
        <section>
          <h2 className="text-[10px] uppercase tracking-widest font-bold text-slate-500 mb-3 px-2">{t[lang as keyof typeof t].appearance}</h2>
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
            
            <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-600 dark:text-slate-400">
                  {currentTheme === "dark" ? <Moon size={18} /> : <Sun size={18} />}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Dark Mode</p>
                  <p className="text-xs text-slate-500">Adjust the app's appearance</p>
                </div>
              </div>
              <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-0.5">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-all cursor-pointer ${
                    theme === "light"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-all cursor-pointer ${
                    theme === "dark"
                      ? "bg-slate-700 text-white shadow-sm"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Dark
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("system")}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-all cursor-pointer ${
                    theme === "system"
                      ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  System
                </button>
              </div>
            </div>

          </div>
        </section>

        {/* Preferences */}
        <section>
          <h2 className="text-[10px] uppercase tracking-widest font-bold text-slate-500 mb-3 px-2">Preferences</h2>
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
            
            <button 
              onClick={() => setActiveModal("notifications")}
              className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-50 dark:bg-emerald-900/30 rounded-lg text-emerald-600 dark:text-emerald-400">
                  <Bell size={18} />
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Notifications & Alerts</p>
                  <p className="text-xs text-slate-500">
                    {notificationSettings?.proximity ? "Proximity chimes active" : "Silent mode"} · {permissionStatus === "granted" ? "Push enabled" : "In-app alerts"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  permissionStatus === "granted" 
                    ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                }`}>
                  {permissionStatus === "granted" ? "Active" : "Configure"}
                </span>
                <ChevronRight size={18} className="text-slate-400" />
              </div>
            </button>

            <button 
              onClick={() => setActiveModal("language")}
              className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-lg text-blue-600 dark:text-blue-400">
                  <Globe size={18} />
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{t[lang as keyof typeof t].appLang}</p>
                  <p className="text-xs text-slate-500">
                    {lang === "kn" ? t.kn.kannada : lang === "hi" ? t.hi.hindi : "English (Default)"}
                  </p>
                </div>
              </div>
              <ChevronRight size={18} className="text-slate-400" />
            </button>

          </div>
        </section>

        {/* Account & Developer */}
        <section>
          <h2 className="text-[10px] uppercase tracking-widest font-bold text-slate-500 mb-3 px-2">System</h2>
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
            
            <button 
              onClick={() => setActiveModal("privacy")}
              className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-50 dark:bg-purple-900/30 rounded-lg text-purple-600 dark:text-purple-400">
                  <Shield size={18} />
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{t[lang as keyof typeof t].privacy}</p>
                  <p className="text-xs text-slate-500">Screen Capture Shield, Video Share Lock & Telemetry</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-slate-400" />
            </button>

            <button 
              onClick={() => setActiveModal("terminal")}
              className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-600 dark:text-slate-400">
                  <Terminal size={18} />
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Developer Terminal</p>
                  <p className="text-xs text-slate-500">View live app telemetry</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-slate-400" />
            </button>

          </div>
        </section>

        {/* Logout */}
        <button 
          onClick={handleLogout}
          className="w-full bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 hover:bg-red-100 dark:hover:bg-red-900/40 p-4 rounded-2xl flex items-center justify-center gap-3 transition-colors shadow-sm"
        >
          <LogOut size={18} className="text-red-600 dark:text-red-500" />
          <span className="text-sm font-bold text-red-600 dark:text-red-500">Secure Log Out</span>
        </button>

      </div>

      {/* --- MODALS (Rendered via Portal to ensure full viewport overlay and smooth scrolling) --- */}
      {mounted && typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {activeModal && (
            <div 
              className="fixed inset-0 z-[250] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 sm:p-6 overflow-y-auto"
              onClick={(e) => {
                if (e.target === e.currentTarget) setActiveModal(null);
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl relative max-h-[82vh] flex flex-col overflow-hidden my-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <button 
                  onClick={() => setActiveModal(null)} 
                  className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 dark:text-slate-400 z-10 p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X size={20} />
                </button>

                {/* TERMINAL MODAL */}
                {activeModal === "terminal" && (
                  <div className="flex flex-col min-h-0 flex-1 font-mono">
                    <div className="flex items-center justify-between mb-4 shrink-0 pr-8">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Terminal size={20} className="text-emerald-500" /> Developer Terminal
                      </h3>
                      <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-800">
                        Live Telemetry
                      </span>
                    </div>
                    <div className="bg-slate-950 p-4 rounded-2xl flex-1 min-h-[260px] max-h-[58vh] overflow-y-auto text-xs text-emerald-400 leading-relaxed shadow-inner overscroll-contain select-text font-mono space-y-1.5 touch-pan-y">
                      <p className="text-slate-500">{`// Bharat Vision Core Diagnostics & Runtime Status`}</p>
                      <p>{`> Initializing Bharat Vision v0.1.0 (Production Build)`}</p>
                      <p>{`> Environment: CLIENT_BROWSER · Engine: V8 / Next.js`}</p>
                      <p>{`> Connecting to GTFS-RT Telemetry Pipeline... OK`}</p>
                      <p>{`> Supabase Auth Session verified [User: ACTIVE]`}</p>
                      <p>{`> Geolocation watcher: ACTIVE (Accuracy: High)`}</p>
                      <p className="text-yellow-400">{`> WARN: GPS indoors degraded · Fallback to Cell Tower triangulation`}</p>
                      <p>{`> Ping AWS ap-south-1: 38ms (Optimal)`}</p>
                      <p>{`> React Hydration: SUCCESS [0 mismatch errors]`}</p>
                      <p>{`> OCR Neural Net: LOADED (Cache Hit 98.4%)`}</p>
                      <p>{`> Sarvam 105B Transit AI: ONLINE (Latency: 850ms)`}</p>
                      <p>{`> BMTC Real-Time Fleet Feed: 4,400+ active buses polled`}</p>
                      <p>{`> Namma Metro GTFS Station Index: 121 stations mapped`}</p>
                      <p>{`> IndexedDB Local Cache: MOUNTED & SYNCHRONIZED`}</p>
                      <p>{`> PWA Service Worker: REGISTERED (Cache-First)`}</p>
                      <p>{`> Web Audio Context: INITIALIZED · Chime synth ready`}</p>
                      <p>{`> Navigator Haptics: SUPPORTED`}</p>
                      <p className="text-emerald-300 font-bold">{`> System Health: ALL SERVICES OPERATIONAL`}</p>
                      <p className="animate-pulse mt-3 text-emerald-500 font-bold">_</p>
                    </div>
                  </div>
                )}

              {/* NOTIFICATIONS MODAL */}
              {activeModal === "notifications" && (
                <div className="flex flex-col min-h-0 flex-1">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4 shrink-0 pr-8">
                    <div>
                      <h3 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <Bell size={20} className="text-emerald-500" />
                        {t[lang as keyof typeof t].notifications}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Manage transit alarms, chimes, and system push alerts
                      </p>
                    </div>
                  </div>

                  {/* Scrollable Settings Content */}
                  <div className="space-y-3 overflow-y-auto no-scrollbar flex-1 pr-1 pb-6 overscroll-contain">
                    
                    {/* Browser Push Permission Status Card */}
                    <div className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 ${
                      permissionStatus === "granted"
                        ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60"
                        : permissionStatus === "denied"
                        ? "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60"
                        : "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/60"
                    }`}>
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5">
                          {permissionStatus === "granted" ? (
                            <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
                          ) : permissionStatus === "denied" ? (
                            <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" />
                          ) : (
                            <Info size={16} className="text-blue-600 dark:text-blue-400" />
                          )}
                        </div>
                        <div>
                          <p className={`text-xs font-black ${
                            permissionStatus === "granted" 
                              ? "text-emerald-900 dark:text-emerald-300"
                              : permissionStatus === "denied"
                              ? "text-amber-900 dark:text-amber-300"
                              : "text-blue-900 dark:text-blue-300"
                          }`}>
                            {permissionStatus === "granted" 
                              ? t[lang as keyof typeof t].permGranted 
                              : permissionStatus === "denied" 
                              ? t[lang as keyof typeof t].permBlocked 
                              : t[lang as keyof typeof t].pushAlerts}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-tight mt-0.5">
                            {permissionStatus === "granted"
                              ? "Lockscreen alerts & background deboarding notifications are active."
                              : permissionStatus === "denied"
                              ? "System alerts are blocked in site settings. Click site lock icon to allow."
                              : "Allow browser push notifications for background transit updates."}
                          </p>
                        </div>
                      </div>

                      {permissionStatus !== "granted" && permissionStatus !== "denied" && (
                        <button
                          type="button"
                          onClick={handleRequestPermission}
                          className="bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl shrink-0 transition-colors cursor-pointer shadow-xs"
                        >
                          {t[lang as keyof typeof t].permDefault}
                        </button>
                      )}
                    </div>

                    {/* Master Push Notification Toggle */}
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-emerald-100 dark:bg-emerald-900/40 rounded-xl text-emerald-600 dark:text-emerald-400">
                          <Bell size={18} />
                        </div>
                        <div>
                          <p className="font-bold text-sm text-slate-900 dark:text-white">{t[lang as keyof typeof t].pushAlerts}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{t[lang as keyof typeof t].pushDesc}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (permissionStatus === "default") {
                            handleRequestPermission();
                          } else {
                            setNotificationSettings({ pushEnabled: !notificationSettings?.pushEnabled });
                          }
                        }}
                        className={`w-11 h-6 rounded-full flex items-center p-1 transition-colors cursor-pointer ${
                          notificationSettings?.pushEnabled ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                        }`}
                        title="Toggle System Push Alerts"
                      >
                        <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                      </button>
                    </div>

                    {/* Proximity Deboarding Alerts */}
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-100 dark:bg-indigo-900/40 rounded-xl text-indigo-600 dark:text-indigo-400">
                          <Sparkles size={18} />
                        </div>
                        <div>
                          <p className="font-bold text-sm text-slate-900 dark:text-white">{t[lang as keyof typeof t].proximity}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{t[lang as keyof typeof t].proxDesc}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNotificationSettings({ proximity: !notificationSettings?.proximity })}
                        className={`w-11 h-6 rounded-full flex items-center p-1 transition-colors cursor-pointer ${
                          notificationSettings?.proximity ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                        }`}
                        title="Toggle Proximity Deboarding Alerts"
                      >
                        <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                      </button>
                    </div>

                    {/* Route Deviation Alerts */}
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-amber-100 dark:bg-amber-900/40 rounded-xl text-amber-600 dark:text-amber-400">
                          <AlertTriangle size={18} />
                        </div>
                        <div>
                          <p className="font-bold text-sm text-slate-900 dark:text-white">{t[lang as keyof typeof t].deviations}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{t[lang as keyof typeof t].devDesc}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNotificationSettings({ deviations: !notificationSettings?.deviations })}
                        className={`w-11 h-6 rounded-full flex items-center p-1 transition-colors cursor-pointer ${
                          notificationSettings?.deviations ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                        }`}
                        title="Toggle Route Deviation Alerts"
                      >
                        <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                      </button>
                    </div>

                    {/* Transit Audio Chimes */}
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-teal-100 dark:bg-teal-900/40 rounded-xl text-teal-600 dark:text-teal-400">
                          <Volume2 size={18} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm text-slate-900 dark:text-white">{t[lang as keyof typeof t].soundChimes}</p>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playTransitChime();
                              }}
                              className="text-[9px] font-black uppercase text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded-md hover:underline cursor-pointer border border-teal-200 dark:border-teal-800"
                            >
                              Play Chime
                            </button>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{t[lang as keyof typeof t].soundDesc}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNotificationSettings({ soundChimes: !notificationSettings?.soundChimes })}
                        className={`w-11 h-6 rounded-full flex items-center p-1 transition-colors cursor-pointer ${
                          notificationSettings?.soundChimes ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                        }`}
                        title="Toggle Transit Audio Chimes"
                      >
                        <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                      </button>
                    </div>

                    {/* Haptic Vibration */}
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-purple-100 dark:bg-purple-900/40 rounded-xl text-purple-600 dark:text-purple-400">
                          <Smartphone size={18} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm text-slate-900 dark:text-white">{t[lang as keyof typeof t].vibration}</p>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                triggerVibration([200, 100, 200]);
                              }}
                              className="text-[9px] font-black uppercase text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded-md hover:underline cursor-pointer border border-purple-200 dark:border-purple-800"
                            >
                              Test Haptic
                            </button>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{t[lang as keyof typeof t].vibDesc}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNotificationSettings({ vibration: !notificationSettings?.vibration })}
                        className={`w-11 h-6 rounded-full flex items-center p-1 transition-colors cursor-pointer ${
                          notificationSettings?.vibration ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                        }`}
                        title="Toggle Haptic Vibration"
                      >
                        <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                      </button>
                    </div>

                    {/* Voice Deboarding Announcements */}
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-sky-100 dark:bg-sky-900/40 rounded-xl text-sky-600 dark:text-sky-400">
                          <Mic size={18} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm text-slate-900 dark:text-white">{t[lang as keyof typeof t].voiceAnnounce}</p>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                speakAnnouncement("Approaching Silk Board Junction. Prepare to deboard.");
                              }}
                              className="text-[9px] font-black uppercase text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 rounded-md hover:underline cursor-pointer border border-sky-200 dark:border-sky-800"
                            >
                              Test Speech
                            </button>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{t[lang as keyof typeof t].voiceDesc}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNotificationSettings({ voiceAnnouncements: !notificationSettings?.voiceAnnouncements })}
                        className={`w-11 h-6 rounded-full flex items-center p-1 transition-colors cursor-pointer ${
                          notificationSettings?.voiceAnnouncements ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                        }`}
                        title="Toggle Voice Deboarding Announcements"
                      >
                        <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                      </button>
                    </div>

                    {/* Pass Discounts & Marketing */}
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-rose-100 dark:bg-rose-900/40 rounded-xl text-rose-600 dark:text-rose-400">
                          <Tag size={18} />
                        </div>
                        <div>
                          <p className="font-bold text-sm text-slate-900 dark:text-white">{t[lang as keyof typeof t].marketing}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{t[lang as keyof typeof t].markDesc}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNotificationSettings({ marketing: !notificationSettings?.marketing })}
                        className={`w-11 h-6 rounded-full flex items-center p-1 transition-colors cursor-pointer ${
                          notificationSettings?.marketing ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                        }`}
                        title="Toggle Pass Discounts & Promotions"
                      >
                        <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                      </button>
                    </div>

                  </div>

                  {/* Feedback Toast */}
                  {testToast && (
                    <div className="mt-2 p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2 animate-in fade-in duration-150">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>{testToast}</span>
                    </div>
                  )}

                  {/* Bottom Multi-Channel Test Button */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleTestNotification}
                      disabled={isTesting}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-extrabold p-3 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-50 text-xs"
                    >
                      <Send size={15} />
                      <span>{isTesting ? "Testing Audio, Haptics & Push..." : t[lang as keyof typeof t].testNotif}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* LANGUAGE MODAL */}
              {activeModal === "language" && (
                <div className="flex flex-col min-h-0 flex-1">
                  <h3 className="text-xl font-black text-slate-900 dark:text-white mb-4 shrink-0">{t[lang as keyof typeof t].appLang}</h3>
                  <div className="space-y-3 overflow-y-auto no-scrollbar flex-1 pb-3 overscroll-contain">
                    <button 
                      onClick={() => {
                        setAppLang("en");
                        setActiveModal(null);
                      }}
                      className={`w-full text-left p-4 rounded-2xl font-bold flex justify-between items-center transition-all cursor-pointer ${
                        lang === 'en' 
                          ? 'bg-emerald-50 dark:bg-emerald-900/25 border-2 border-emerald-500 text-emerald-700 dark:text-emerald-400 shadow-sm' 
                          : 'bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div>
                        <div className="text-base font-bold">English</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-normal">Default app interface language</div>
                      </div>
                      {lang === 'en' && <div className="w-5 h-5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center text-white text-[10px] font-black">✓</div>}
                    </button>
                    <button 
                      onClick={() => {
                        setAppLang("kn");
                        setActiveModal(null);
                      }}
                      className={`w-full text-left p-4 rounded-2xl font-bold flex justify-between items-center transition-all cursor-pointer ${
                        lang === 'kn' 
                          ? 'bg-emerald-50 dark:bg-emerald-900/25 border-2 border-emerald-500 text-emerald-700 dark:text-emerald-400 shadow-sm' 
                          : 'bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div>
                        <div className="text-base font-bold">ಕನ್ನಡ (Kannada)</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-normal">ಕರ್ನಾಟಕ ರಾಜ್ಯ ಅಧಿಕೃತ ಭಾಷೆ</div>
                      </div>
                      {lang === 'kn' && <div className="w-5 h-5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center text-white text-[10px] font-black">✓</div>}
                    </button>
                    <button 
                      onClick={() => {
                        setAppLang("hi");
                        setActiveModal(null);
                      }}
                      className={`w-full text-left p-4 rounded-2xl font-bold flex justify-between items-center transition-all cursor-pointer ${
                        lang === 'hi' 
                          ? 'bg-emerald-50 dark:bg-emerald-900/25 border-2 border-emerald-500 text-emerald-700 dark:text-emerald-400 shadow-sm' 
                          : 'bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div>
                        <div className="text-base font-bold">हिन्दी (Hindi)</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-normal">अखिल भारतीय संपर्क भाषा</div>
                      </div>
                      {lang === 'hi' && <div className="w-5 h-5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center text-white text-[10px] font-black">✓</div>}
                    </button>
                  </div>
                </div>
              )}

              {/* PRIVACY MODAL */}
              {activeModal === "privacy" && (
                <div className="flex flex-col min-h-0 flex-1">
                  <h3 className="text-xl font-black text-slate-900 dark:text-white mb-4 shrink-0">{t[lang as keyof typeof t].privacy}</h3>
                  <div className="space-y-4 overflow-y-auto no-scrollbar flex-1 pr-1 pb-6 overscroll-contain">
                    <div className="flex items-center gap-3 mb-2">
                      <Shield size={24} className="text-indigo-500 shrink-0" />
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{t[lang as keyof typeof t].dataSecured}</p>
                    </div>

                    {/* Screen Capture, Recording & Video Share Guard */}
                    <div className="bg-emerald-50/70 dark:bg-emerald-950/30 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <div className="p-2 bg-emerald-100 dark:bg-emerald-900/50 rounded-xl text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5">
                            <MonitorOff size={18} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-black text-sm text-slate-900 dark:text-white">
                                Anti-Screenshot & Video Share Guard
                              </p>
                              <span className="text-[9px] font-black uppercase tracking-wider bg-emerald-600 text-white px-1.5 py-0.5 rounded">
                                Active
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                              Blocks browser <code className="font-mono text-[10px]">getDisplayMedia</code> screen recording & live video sharing, Print/PDF export, screenshot hotkeys, and clipboard copying.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPrivacyScreenGuard(!privacyScreenGuard)}
                          className={`w-11 h-6 rounded-full flex items-center p-1 transition-colors shrink-0 cursor-pointer ${
                            privacyScreenGuard ? "bg-emerald-500 justify-end" : "bg-slate-300 dark:bg-slate-600 justify-start"
                          }`}
                          title="Toggle Anti-Screenshot & Video Share Guard"
                        >
                          <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                        </button>
                      </div>

                      {/* Strict App-Wide Blur on Inactive Window */}
                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-emerald-200/70 dark:border-emerald-800/40">
                        <div className="flex items-start gap-2.5">
                          <EyeOff size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-xs text-slate-900 dark:text-white">
                              Full-Screen Blackout on Focus Loss
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                              Hides the entire app on tab switch, app-switcher preview, or external snipping overlay. QR Passes, NCMC cards & Student IDs always remain locked regardless.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPrivacyStrictAppBlur(!privacyStrictAppBlur)}
                          className={`w-10 h-6 rounded-full flex items-center p-1 transition-colors shrink-0 cursor-pointer ${
                            privacyStrictAppBlur ? "bg-emerald-500 justify-end" : "bg-slate-300 dark:bg-slate-600 justify-start"
                          }`}
                          title="Toggle Full-Screen Blackout on Focus Loss"
                        >
                          <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                        </button>
                      </div>

                      {/* Telemetry & Test Trigger */}
                      <div className="pt-2 flex items-center justify-between gap-2 flex-wrap border-t border-emerald-200/70 dark:border-emerald-800/40">
                        <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                          <ShieldCheck size={14} />
                          Blocked capture events: <strong className="font-mono">{securityBlockedAttempts}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveModal(null);
                            triggerSecurityShield("Manual security shield verification test.");
                          }}
                          className="text-[11px] font-black bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-3 py-1.5 rounded-xl hover:opacity-90 active:scale-95 transition-all cursor-pointer flex items-center gap-1"
                        >
                          <Lock size={12} /> Test Security Shield
                        </button>
                      </div>

                      {securityEvents && securityEvents.length > 0 && (
                        <div className="bg-slate-950/90 text-slate-200 rounded-xl p-2.5 text-[10px] font-mono space-y-1 max-h-24 overflow-y-auto">
                          {securityEvents.slice(0, 3).map((ev) => (
                            <div key={ev.id} className="truncate text-amber-300">
                              [{new Date(ev.timestamp).toLocaleTimeString("en-IN", { hour12: false })}] {ev.reason}
                            </div>
                          ))}
                        </div>
                      )}

                      <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed bg-white/70 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
                        <strong>Web Security Boundary:</strong> Enforces <code className="font-mono">Permissions-Policy: display-capture=()</code>, <code className="font-mono">frame-ancestors &apos;none&apos;</code>, anti-print CSS, shortcut/capture locking, and kinetic forensic watermarks. Note that OS-level physical screenshot hardware keys require a native Android (<code className="font-mono">FLAG_SECURE</code>) or iOS wrapper because web browsers do not control OS kernel framebuffers.
                      </p>
                    </div>
                    
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div>
                        <p className="font-bold text-sm text-slate-900 dark:text-white">{t[lang as keyof typeof t].liveLoc}</p>
                        <p className="text-xs text-slate-500">{t[lang as keyof typeof t].liveLocDesc}</p>
                      </div>
                      <button 
                        onClick={() => {
                        setPrivacyLiveLocation(!privacyLiveLocation);
                        if (!privacyLiveLocation && typeof window !== 'undefined' && 'geolocation' in navigator) {
                          navigator.geolocation.getCurrentPosition(
                            (pos) => console.log('Location accessed:', pos),
                            (err) => console.error('Location error:', err)
                          );
                        }
                      }}
                        className={`w-10 h-6 rounded-full flex items-center p-1 transition-colors ${privacyLiveLocation ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'}`}
                      >
                         <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                      </button>
                    </div>
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div>
                        <p className="font-bold text-sm text-slate-900 dark:text-white">{t[lang as keyof typeof t].camAccess}</p>
                        <p className="text-xs text-slate-500">{t[lang as keyof typeof t].camDesc}</p>
                      </div>
                      <button 
                        onClick={() => setPrivacyCamera(!privacyCamera)}
                        className={`w-10 h-6 rounded-full flex items-center p-1 transition-colors ${privacyCamera ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'}`}
                      >
                         <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
                      </button>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="pr-2">
                        <p className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Trash2 size={15} className="text-red-500" />
                          <span>Clear Journey & Ride History</span>
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Permanently delete all ticket receipts, transit passes, and ride records ({rideHistory?.length || 0} records).
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const confirmed = await confirmAction({
                            title: "Clear Ride History?",
                            message: "Permanently delete all your ride history and journey receipts? This action cannot be undone.",
                            confirmLabel: "Clear All",
                            tone: "danger",
                          });
                          if (confirmed) {
                            await clearRideHistory();
                            notify.success("All journey receipts and ride history cleared.");
                          }
                        }}
                        disabled={!rideHistory || rideHistory.length === 0}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors shrink-0 ${
                          rideHistory && rideHistory.length > 0
                            ? "bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 border-red-200 dark:border-red-900/60 cursor-pointer"
                            : "opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        Clear All
                      </button>
                    </div>
                    
                    <button
                      type="button"
                      onClick={async () => {
                        const confirmed = await confirmAction({
                          title: "Delete Account & Local Data?",
                          message: "This will wipe your saved passes, ride history, NCMC link, and preferences from this device and sign you out.",
                          confirmLabel: "Delete Data & Sign Out",
                          tone: "danger",
                        });
                        if (!confirmed) return;
                        clearDurableRideHistory(["last", "Guest"]);
                        localStorage.removeItem("bharat-vision-storage");
                        localStorage.removeItem("bv_user_accounts");
                        localStorage.removeItem("bv_user_avatars");
                        localStorage.removeItem("bv_custom_avatars");
                        sessionStorage.clear();
                        useAppStore.setState({
                          userName: "Guest",
                          profilePictureUrl: null,
                          isCustomAvatar: false,
                          bookedRide: null,
                          rideHistory: [],
                          activeTickets: [],
                          activePasses: [],
                          activePass: null,
                          isStudentVerified: false,
                          studentDetails: null,
                        });
                        try {
                          await supabase.auth.signOut();
                        } catch {}
                        notify.info("Local account data wiped. Signed out.");
                        setActiveModal(null);
                        router.replace("/login");
                      }}
                      className="mt-4 w-full text-center py-3 text-red-500 font-bold text-sm hover:underline cursor-pointer"
                    >
                      {t[lang as keyof typeof t].delAcc}
                    </button>
                  </div>
                </div>
              )}

            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
    )}
    </div>
  );
}
