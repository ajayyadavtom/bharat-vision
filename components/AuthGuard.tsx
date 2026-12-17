"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Zap, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAppStore, normalizeAccountKey } from "@/lib/store";

let lastHydratedUserId: string | null = null;

const safeGetStorage = (storage: "session" | "local", key: string): string | null => {
  if (typeof window === "undefined") return null;
  try {
    return storage === "session" ? window.sessionStorage.getItem(key) : window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSetStorage = (storage: "session" | "local", key: string, value: string) => {
  if (typeof window === "undefined") return;
  try {
    if (storage === "session") window.sessionStorage.setItem(key, value);
    else window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-browsing SecurityError
  }
};

const safeRemoveStorage = (storage: "session" | "local", key: string) => {
  if (typeof window === "undefined") return;
  try {
    if (storage === "session") window.sessionStorage.removeItem(key);
    else window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
};

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [redirectingToLogin, setRedirectingToLogin] = useState(false);

  useEffect(() => {
    // If already on the login page, allow rendering immediately
    if (pathname === "/login") {
      setIsAuthorized(true);
      setShowSplash(false);
      setRedirectingToLogin(false);
      return;
    }

    let isCancelled = false;

    const hydrateUserSession = (userObj: any, displayName: string) => {
      const emailKey = normalizeAccountKey(userObj.email);
      const phoneKey = normalizeAccountKey(userObj.phone);
      const primaryKey = emailKey || normalizeAccountKey(userObj.id) || phoneKey || "commuter";
      const rawProvider = userObj.app_metadata?.provider;
      const provider =
        rawProvider === "google"
          ? "google"
          : rawProvider === "phone"
            ? "phone"
            : "email";

      let oauthAvatar: string | null = null;
      if (userObj.user_metadata?.avatar_url && !userObj.user_metadata.avatar_url.startsWith("blob:")) {
        oauthAvatar = userObj.user_metadata.avatar_url;
      } else if (userObj.user_metadata?.picture && !userObj.user_metadata.picture.startsWith("blob:")) {
        oauthAvatar = userObj.user_metadata.picture;
      } else if (Array.isArray(userObj.identities)) {
        for (const identity of userObj.identities) {
          const idData = identity.identity_data;
          if (idData?.avatar_url && typeof idData.avatar_url === "string" && !idData.avatar_url.startsWith("blob:")) {
            oauthAvatar = idData.avatar_url;
            break;
          }
          if (idData?.picture && typeof idData.picture === "string" && !idData.picture.startsWith("blob:")) {
            oauthAvatar = idData.picture;
            break;
          }
        }
      }

      const storeState = useAppStore.getState();
      const aliases = [primaryKey, emailKey, userObj.id, phoneKey].filter(Boolean) as string[];
      storeState.switchAccountSession({
        accountKey: primaryKey,
        email: emailKey,
        displayName,
        provider,
        avatarUrl: oauthAvatar,
        aliases,
      });

      if (lastHydratedUserId !== userObj.id || !storeState.isInitialized) {
        lastHydratedUserId = userObj.id;
        storeState.fetchUserData().catch(() => {});
      }
    };

    const getSessionWithTimeout = async (timeoutMs = 2500) => {
      try {
        return await Promise.race([
          supabase.auth.getSession(),
          new Promise<{ data: { session: null } }>((resolve) =>
            setTimeout(() => resolve({ data: { session: null } }), timeoutMs)
          ),
        ]);
      } catch {
        return { data: { session: null } };
      }
    };

    const checkAuth = async () => {
      if (isCancelled) return;

      // 1. Check OAuth redirect errors or tokens FIRST so returning from Google OAuth always switches to that Google account
      if (typeof window !== "undefined") {
        const hash = window.location.hash || "";
        const search = window.location.search || "";
        const searchParams = new URLSearchParams(search);
        const hashParams = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : "");
        const oauthError =
          searchParams.get("error_description") ||
          searchParams.get("error") ||
          hashParams.get("error_description") ||
          hashParams.get("error");
        if (oauthError) {
          setRedirectingToLogin(true);
          setShowSplash(false);
          router.replace(`/login?oauth_error=${encodeURIComponent(oauthError)}`);
          return;
        }
        if (
          hash.includes("access_token") ||
          search.includes("code=") ||
          hash.includes("refresh_token")
        ) {
          for (let attempt = 0; attempt < 6; attempt++) {
            const { data } = await getSessionWithTimeout(2000);
            if (isCancelled) return;
            if (data?.session?.user) {
              safeRemoveStorage("session", "bv-guest");
              safeSetStorage("session", "bv-auth", "true");
              const userObj = data.session.user;
              const displayName =
                userObj.user_metadata?.full_name ||
                userObj.user_metadata?.name ||
                (userObj.email ? userObj.email.split("@")[0] : "Commuter");
              hydrateUserSession(userObj, displayName);
              try {
                window.history.replaceState({}, document.title, window.location.pathname);
              } catch {}
              setIsAuthorized(true);
              setShowSplash(false);
              return;
            }
            await new Promise((r) => setTimeout(r, 250));
          }
        }
      }

      // 2. Check fast local/session auth markers so returning users never wait on network
      const isSessionAuth =
        safeGetStorage("session", "bv-auth") || safeGetStorage("session", "bv-guest");
      if (isSessionAuth) {
        if (!isCancelled) {
          setIsAuthorized(true);
        }
        // Still hydrate Supabase profile silently if available so active Google session takes priority
        getSessionWithTimeout(2000).then(({ data }) => {
          if (!isCancelled && data?.session?.user) {
            safeRemoveStorage("session", "bv-guest");
            safeSetStorage("session", "bv-auth", "true");
            const userObj = data.session.user;
            const displayName =
              userObj.user_metadata?.full_name ||
              userObj.user_metadata?.name ||
              (userObj.email ? userObj.email.split("@")[0] : "Commuter");
            hydrateUserSession(userObj, displayName);
          }
        });
        return;
      }

      // 3. Check persistent local storage from Zustand
      try {
        const localStore = safeGetStorage("local", "bharat-vision-storage");
        if (localStore) {
          const parsed = JSON.parse(localStore);
          const storedKey = parsed?.state?.accountKey;
          const storedName = parsed?.state?.userName;
          if (storedKey || (storedName && storedName !== "Guest")) {
            if (storedKey === "guest") {
              safeSetStorage("session", "bv-guest", "true");
            } else {
              safeSetStorage("session", "bv-auth", "true");
            }
            if (!isCancelled) {
              setIsAuthorized(true);
            }
            getSessionWithTimeout(2000).then(({ data }) => {
              if (!isCancelled && data?.session?.user) {
                safeRemoveStorage("session", "bv-guest");
                safeSetStorage("session", "bv-auth", "true");
                const userObj = data.session.user;
                const displayName =
                  userObj.user_metadata?.full_name ||
                  userObj.user_metadata?.name ||
                  (userObj.email ? userObj.email.split("@")[0] : "Commuter");
                hydrateUserSession(userObj, displayName);
              }
            });
            return;
          }
        }
      } catch {}

      // 4. Check active Supabase session with strict 2.5s timeout so offline/blocked networks never hang
      const { data } = await getSessionWithTimeout(2500);
      if (isCancelled) return;

      if (data?.session?.user) {
        safeRemoveStorage("session", "bv-guest");
        safeSetStorage("session", "bv-auth", "true");
        const userObj = data.session.user;
        const displayName =
          userObj.user_metadata?.full_name ||
          userObj.user_metadata?.name ||
          (userObj.email ? userObj.email.split("@")[0] : "Commuter");
        hydrateUserSession(userObj, displayName);
        setIsAuthorized(true);
        setShowSplash(false);
        return;
      }

      // 5. Not authenticated -> redirect cleanly to /login
      setRedirectingToLogin(true);
      router.replace("/login");

      // Hard navigation fail-safe if client-side router transition stalls (e.g., stale chunk)
      setTimeout(() => {
        if (!isCancelled && typeof window !== "undefined" && window.location.pathname !== "/login") {
          window.location.replace("/login");
        }
      }, 1500);
    };

    // Real-time Supabase auth state change listener
    let authSubscription: { unsubscribe: () => void } | null = null;
    try {
      const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
        if (session?.user) {
          safeRemoveStorage("session", "bv-guest");
          safeSetStorage("session", "bv-auth", "true");
          const userObj = session.user;
          const displayName =
            userObj.user_metadata?.full_name ||
            userObj.user_metadata?.name ||
            (userObj.email ? userObj.email.split("@")[0] : "Commuter");
          hydrateUserSession(userObj, displayName);
          setIsAuthorized(true);
          setShowSplash(false);
          setRedirectingToLogin(false);
        } else if (event === "SIGNED_OUT") {
          lastHydratedUserId = null;
          safeRemoveStorage("session", "bv-auth");
          safeRemoveStorage("session", "bv-guest");
          if (pathname !== "/login") {
            setIsAuthorized(false);
            setRedirectingToLogin(true);
            router.replace("/login");
          }
        }
      });
      authSubscription = authListener?.subscription || null;
    } catch {}

    const hasSeenSplash = safeGetStorage("session", "bv-splash-seen");
    if (!hasSeenSplash && pathname === "/") {
      // Run auth check immediately in parallel so there is ZERO blank gap when splash fades
      checkAuth();
      const timer = setTimeout(() => {
        safeSetStorage("session", "bv-splash-seen", "true");
        if (!isCancelled) {
          setShowSplash(false);
        }
      }, 1400);
      return () => {
        isCancelled = true;
        clearTimeout(timer);
        authSubscription?.unsubscribe();
      };
    } else {
      setShowSplash(false);
      checkAuth();
    }

    return () => {
      isCancelled = true;
      authSubscription?.unsubscribe();
    };
  }, [pathname, router]);

  if (showSplash && pathname === "/") {
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05, filter: "blur(10px)" }}
          transition={{ duration: 0.4, ease: "easeInOut" }}
          className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-4"
        >
          <motion.div className="flex flex-col items-center text-center max-w-md">
            <motion.div className="w-20 h-20 md:w-24 md:h-24 bg-gradient-to-tr from-emerald-600 to-teal-500 rounded-3xl shadow-[0_0_50px_rgba(16,185,129,0.3)] flex items-center justify-center mb-5 relative overflow-hidden">
              <Zap size={44} className="text-white relative z-10" fill="currentColor" />
            </motion.div>
            <h1 className="text-3xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
              BHARAT <span className="text-emerald-500">VISION</span>
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm font-bold tracking-[0.3em] uppercase">
              Bengaluru Intelligent Transit Engine
            </p>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    );
  }

  // Visible branded loading / login redirect fallback — never render an empty white screen
  if (!isAuthorized && pathname !== "/login") {
    return (
      <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-gradient-to-tr from-emerald-600 to-teal-500 rounded-2xl shadow-lg flex items-center justify-center mb-4">
          <Zap size={32} className="text-white" fill="currentColor" />
        </div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight mb-1">
          BHARAT <span className="text-emerald-500">VISION</span>
        </h2>
        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 mb-5">
          <Loader2 size={14} className="animate-spin text-emerald-500" />
          <span>{redirectingToLogin ? "Opening Commuter Portal..." : "Loading Transit Hub..."}</span>
        </div>
        <a
          href="/login"
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md transition-colors"
        >
          Open Login & Guest Options
        </a>
      </div>
    );
  }

  return <>{children}</>;
}
