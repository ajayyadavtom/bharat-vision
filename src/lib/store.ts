import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// STRICT ALIAS PATH: Connects directly to your existing src/lib/supabase.ts
import { supabase } from '@/lib/supabase';

export interface ChatMessage {
  id: number;
  text: string;
  sender: "user" | "bot";
  image?: string; // Base64 image data
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
}

export interface NcmcCardInfo {
  cardNumber: string;
  cardHolder: string;
  expiryDate: string;
  issuingBank: string;
  cardBalance: number;
  isLinked: boolean;
  autoTopUp: boolean;
  cardNickName?: string;
  lastSyncedAt?: number | null;
}

export interface UserPass {
  id?: string;
  name: string;
  boundDeviceId: string;
  expiry: number;
  lastMigratedAt: number | null;
  type?: string;
  price?: number;
  isNcmc?: boolean;
  activatedAt?: number;
  network?: string;
  qrPayload?: string;
}

export interface TransitTicketRecord {
  id: string;
  category: "metro" | "bus" | "auto" | "pass";
  type: string;
  network: string;
  origin?: string;
  destination?: string;
  route?: string;
  driver?: string;
  ticketId?: string;
  fare: number;
  dateString?: string;
  timestamp: number;
  status?: "Active" | "Completed" | "Validated";
  quantity?: number;
  passengerIndex?: number;
  vehicleNo?: string;
  qrPayload?: string;
  expiryTimestamp?: number;
}

// Durable multi-account persistent storage helpers
export const isHistoryCleared = (accountKey?: string | null): boolean => {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem("bv_history_cleared");
    if (!raw) return false;
    const map = JSON.parse(raw);
    if (map["all"] === true) return true;
    if (accountKey && map[accountKey] === true) return true;
    return false;
  } catch {
    return false;
  }
};

export const setHistoryClearedFlag = (accountKeys: (string | null | undefined)[], cleared: boolean) => {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem("bv_history_cleared");
    const map = raw ? JSON.parse(raw) : {};
    for (const key of accountKeys) {
      if (key) {
        if (cleared) {
          map[key] = true;
        } else {
          delete map[key];
        }
      }
    }
    if (cleared) {
      map["last"] = true;
    } else {
      delete map["last"];
      delete map["all"];
    }
    localStorage.setItem("bv_history_cleared", JSON.stringify(map));
  } catch (e) {
    console.warn("Failed to update history cleared flag:", e);
  }
};

export const persistDurableRideHistory = (history: TransitTicketRecord[], accountKey?: string | null) => {
  if (typeof window === "undefined" || !Array.isArray(history)) return;
  try {
    const raw = localStorage.getItem("bv_user_ride_history");
    const cache = raw ? JSON.parse(raw) : {};
    cache["last"] = history;
    if (accountKey) {
      cache[accountKey] = history;
    }
    localStorage.setItem("bv_user_ride_history", JSON.stringify(cache));
    if (history.length > 0) {
      setHistoryClearedFlag([accountKey, "last"], false);
    }
  } catch (e) {
    console.warn("Failed to persist durable ride history:", e);
  }
};

export const loadDurableRideHistory = (accountKey?: string | null): TransitTicketRecord[] | null => {
  if (typeof window === "undefined") return null;
  if (isHistoryCleared(accountKey) || (accountKey === "last" && isHistoryCleared("last"))) {
    return [];
  }
  try {
    const raw = localStorage.getItem("bv_user_ride_history");
    if (!raw) return null;
    const cache = JSON.parse(raw);
    const candidate = (accountKey && cache[accountKey]) || cache["last"] || null;
    if (Array.isArray(candidate) && candidate.length > 0) {
      return candidate;
    }
  } catch {}
  return null;
};

export const clearDurableRideHistory = (accountKeys?: string | string[] | null) => {
  if (typeof window === "undefined") return;
  try {
    const keys = Array.isArray(accountKeys) ? accountKeys : accountKeys ? [accountKeys] : [];
    keys.push("last");
    setHistoryClearedFlag(keys, true);

    const raw = localStorage.getItem("bv_user_ride_history");
    const cache = raw ? JSON.parse(raw) : {};
    for (const k of keys) {
      cache[k] = [];
    }
    cache["last"] = [];
    localStorage.setItem("bv_user_ride_history", JSON.stringify(cache));

    // Also clear from accounts cache
    const accRaw = localStorage.getItem("bv_user_accounts");
    if (accRaw) {
      const accCache = JSON.parse(accRaw);
      for (const k of keys) {
        if (accCache[k]) {
          accCache[k].rideHistory = [];
        }
      }
      if (accCache["last"]) {
        accCache["last"].rideHistory = [];
      }
      localStorage.setItem("bv_user_accounts", JSON.stringify(accCache));
    }
  } catch (e) {
    console.warn("Failed to clear durable ride history:", e);
  }
};

// Durable custom avatar persistent storage (stores app-uploaded profile pictures distinctly from Google OAuth defaults)
export const persistCustomAvatar = (avatarUrl: string | null, accountKey?: string | null) => {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem("bv_custom_avatars");
    const cache = raw ? JSON.parse(raw) : {};
    if (avatarUrl && !avatarUrl.startsWith("blob:")) {
      cache["last"] = avatarUrl;
      if (accountKey) cache[accountKey] = avatarUrl;
    } else if (avatarUrl === null) {
      if (accountKey) delete cache[accountKey];
      delete cache["last"];
    }
    localStorage.setItem("bv_custom_avatars", JSON.stringify(cache));
  } catch (e) {
    console.warn("Failed to persist custom avatar:", e);
  }
};

export const loadCustomAvatar = (accountKey?: string | null): string | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("bv_custom_avatars");
    if (raw) {
      const cache = JSON.parse(raw);
      const candidate = (accountKey && cache[accountKey]) || cache["last"] || null;
      if (typeof candidate === "string" && candidate && !candidate.startsWith("blob:")) {
        return candidate;
      }
    }
    // Backward compatibility: Also check bv_user_avatars for custom data:image/ uploads
    const rawAvatars = localStorage.getItem("bv_user_avatars");
    if (rawAvatars) {
      const aCache = JSON.parse(rawAvatars);
      const candidate = (accountKey && aCache[accountKey]) || aCache["last"] || null;
      if (typeof candidate === "string" && candidate.startsWith("data:image/")) {
        persistCustomAvatar(candidate, accountKey);
        return candidate;
      }
    }
  } catch {}
  return null;
};

export interface StudentVerificationDetails {
  name: string;
  dob: string;
  college: string;
  university: string;
  studentIdNumber?: string;
  validUntil?: string;
  verifiedAt: number;
}

export interface NotificationSettings {
  pushEnabled: boolean;
  proximity: boolean;
  deviations: boolean;
  soundChimes: boolean;
  vibration: boolean;
  voiceAnnouncements: boolean;
  marketing: boolean;
}

export interface AppUserLocation {
  coords: [number, number];
  locality: string;
  name?: string;
  city: string;
  isRealGps: boolean;
  timestamp: number;
}

interface AppState {
  appLang: string;
  setAppLang: (lang: string) => void;
  userName: string;
  setUserName: (name: string) => Promise<void> | void;
  walletBalance: number;
  karmaPoints: number;
  carbonSavedGrams: number;
  isInitialized: boolean;
  currentCity: string;
  userLocation: AppUserLocation | null;
  setUserLocation: (loc: AppUserLocation | null) => void;
  
  // Persisted local UI state
  chatMessages: ChatMessage[];
  chatSessions: ChatSession[];
  activeChatId: string | null;
  bookedRide: any | null;
  rideHistory: TransitTicketRecord[];
  addRideHistory: (item: TransitTicketRecord) => void;
  clearRideHistory: () => Promise<void> | void;
  profilePictureUrl: string | null;
  isCustomAvatar: boolean;
  
  // Settings
  privacyLiveLocation: boolean;
  privacyCamera: boolean;
  privacyScreenGuard: boolean;
  privacyStrictAppBlur: boolean;
  notificationSettings: NotificationSettings;
  setNotificationSettings: (settings: Partial<NotificationSettings>) => void;

  // Runtime Screen Capture & Anti-Sharing Security State
  isSecurityShieldActive: boolean;
  securityShieldReason: string | null;
  securityBlockedAttempts: number;
  securityEvents: { id: string; reason: string; timestamp: number }[];
  triggerSecurityShield: (reason: string) => void;
  clearSecurityShield: () => void;
  
  addMoney: (amount: number) => Promise<void>;
  deductBalance: (amount: number) => Promise<void>;
  addKarma: (points: number) => Promise<void>;
  setCurrentCity: (cityId: string) => void;
  fetchUserData: () => Promise<void>;
  
  // UI State setters
  addChatMessage: (msg: ChatMessage) => void;
  startNewChat: () => void;
  loadChatSession: (sessionId: string) => void;
  deleteChatSession: (sessionId: string) => void;
  setBookedRide: (ride: any | null) => void;
  setProfilePictureUrl: (url: string | null, isCustom?: boolean) => Promise<void> | void;
  setPrivacyLiveLocation: (val: boolean) => void;
  setPrivacyCamera: (val: boolean) => void;
  setPrivacyScreenGuard: (val: boolean) => void;
  setPrivacyStrictAppBlur: (val: boolean) => void;
  activePass: UserPass | null;
  activePasses: UserPass[];
  setActivePass: (pass: UserPass | null) => void;
  addActivePass: (pass: UserPass) => void;
  removeActivePass: (id: string) => void;
  activeTickets: TransitTicketRecord[];
  addActiveTickets: (tickets: TransitTicketRecord[]) => void;
  markTicketValidated: (id: string) => void;
  removeActiveTicket: (id: string) => void;
  mockDeviceToggle: boolean;
  setMockDeviceToggle: (val: boolean) => void;
  
  // Emergency Contacts
  emergencyContacts: EmergencyContact[];
  addEmergencyContact: (contact: Omit<EmergencyContact, "id">) => void;
  removeEmergencyContact: (id: string) => void;
  updateEmergencyContact: (contact: EmergencyContact) => void;

  // Physical NCMC Card
  ncmcCard: NcmcCardInfo;
  setNcmcCard: (card: Partial<NcmcCardInfo>) => void;
  linkNcmcCard: (card: Omit<NcmcCardInfo, "isLinked">) => void;
  unlinkNcmcCard: () => void;
  topUpNcmcCard: (amount: number) => void;

  // Student Concession Verification
  isStudentVerified: boolean;
  studentDetails: StudentVerificationDetails | null;
  setStudentVerification: (isVerified: boolean, details?: StudentVerificationDetails | null) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      userName: "Guest",
      setUserName: async (name: string) => {
        set({ userName: name });
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            await supabase.auth.updateUser({ data: { full_name: name } });
            await supabase.from('commuter_profiles').update({ full_name: name }).eq('id', user.id);
          }
        } catch (e) {
          // unauthenticated or offline
        }
      },
      walletBalance: 0,
      karmaPoints: 0,
      carbonSavedGrams: 0,
      isInitialized: false,
      currentCity: "bengaluru",
      
      chatMessages: [],
      chatSessions: [],
      activeChatId: null,
      bookedRide: null,
      rideHistory: [],
      profilePictureUrl: null,
      isCustomAvatar: false,
      
      privacyLiveLocation: true,
      privacyCamera: true,
      privacyScreenGuard: true,
      privacyStrictAppBlur: false,
      isSecurityShieldActive: false,
      securityShieldReason: null,
      securityBlockedAttempts: 0,
      securityEvents: [],
      triggerSecurityShield: (reason: string) => {
        set((state) => {
          const eventEntry = {
            id: `SEC-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            reason,
            timestamp: Date.now(),
          };
          const prevEvents = state.securityEvents || [];
          const shouldIncrement =
            !state.isSecurityShieldActive || state.securityShieldReason !== reason;
          return {
            isSecurityShieldActive: true,
            securityShieldReason: reason,
            securityBlockedAttempts: shouldIncrement
              ? (state.securityBlockedAttempts || 0) + 1
              : state.securityBlockedAttempts || 0,
            securityEvents: [eventEntry, ...prevEvents].slice(0, 15),
          };
        });
      },
      clearSecurityShield: () => {
        set({
          isSecurityShieldActive: false,
          securityShieldReason: null,
        });
      },
      userLocation: null,
      setUserLocation: (loc) => set({ userLocation: loc }),
      notificationSettings: {
        pushEnabled: true,
        proximity: true,
        deviations: true,
        soundChimes: true,
        vibration: true,
        voiceAnnouncements: true,
        marketing: false,
      },
      setNotificationSettings: (settings) => {
        set((state) => ({
          notificationSettings: {
            ...(state.notificationSettings || {
              pushEnabled: true,
              proximity: true,
              deviations: true,
              soundChimes: true,
              vibration: true,
              voiceAnnouncements: true,
              marketing: false,
            }),
            ...settings,
          },
        }));
      },
      activePass: null,
      activePasses: [],
      setActivePass: (pass) => set({ activePass: pass }),
      addActivePass: (pass: UserPass) => set((state) => {
        const passes = state.activePasses || [];
        const existingFiltered = passes.filter((p) => p.id !== pass.id && p.name !== pass.name);
        const updatedPasses = [pass, ...existingFiltered];

        const historyRecord: TransitTicketRecord = {
          id: pass.id || `PASS-${Date.now()}`,
          category: "pass",
          type: pass.name,
          network: pass.network || (pass.isNcmc ? "National Common Mobility Card (RuPay)" : "BMTC / Unified Transit Authority"),
          origin: "Citywide Network",
          destination: "All Transit Zones",
          route: `Unlimited Transit Pass (${pass.type || "Daily Pass"})`,
          ticketId: pass.id || `PASS-${Math.floor(100000 + Math.random() * 900000)}`,
          fare: pass.price || 70,
          dateString: `Today, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
          timestamp: Date.now(),
          status: "Active",
          expiryTimestamp: pass.expiry,
          qrPayload: pass.qrPayload
        };

        const updatedHistory = [historyRecord, ...(state.rideHistory || []).filter((r) => r.id !== historyRecord.id)];
        persistDurableRideHistory(updatedHistory, state.userName);

        return {
          activePass: pass,
          activePasses: updatedPasses,
          rideHistory: updatedHistory
        };
      }),
      removeActivePass: (id: string) => set((state) => {
        const updated = (state.activePasses || []).filter((p) => p.id !== id);
        return {
          activePasses: updated,
          activePass: updated.length > 0 ? updated[0] : null
        };
      }),

      activeTickets: [],
      addActiveTickets: (tickets: TransitTicketRecord[]) => set((state) => {
        const existingTickets = state.activeTickets || [];
        const existingHistory = state.rideHistory || [];
        const newTicketIds = new Set(tickets.map((t) => t.id));
        const updatedHistory = [...tickets, ...existingHistory.filter((h) => !newTicketIds.has(h.id))];
        persistDurableRideHistory(updatedHistory, state.userName);
        return {
          activeTickets: [...tickets, ...existingTickets.filter((t) => !newTicketIds.has(t.id))],
          rideHistory: updatedHistory
        };
      }),
      markTicketValidated: (id: string) => set((state) => {
        const updatedHistory = (state.rideHistory || []).map((t) => t.id === id ? { ...t, status: "Validated" as const } : t);
        persistDurableRideHistory(updatedHistory, state.userName);
        return {
          activeTickets: (state.activeTickets || []).map((t) => t.id === id ? { ...t, status: "Validated" as const } : t),
          rideHistory: updatedHistory
        };
      }),
      removeActiveTicket: (id: string) => set((state) => ({
        activeTickets: (state.activeTickets || []).filter((t) => t.id !== id)
      })),
      mockDeviceToggle: false,
      setMockDeviceToggle: (val) => set({ mockDeviceToggle: val }),
      appLang: "en",
      setAppLang: (lang: string) => set({ appLang: lang }),
      
      emergencyContacts: [
        { id: "default-1", name: "Family Guardian", phone: "9876543210", relation: "Family" },
        { id: "default-2", name: "Women Helpline", phone: "1091", relation: "Safety Helpline" }
      ],
      addEmergencyContact: (contact) => set((state) => ({
        emergencyContacts: [...state.emergencyContacts, { ...contact, id: Date.now().toString() }]
      })),
      removeEmergencyContact: (id) => set((state) => ({
        emergencyContacts: state.emergencyContacts.filter((c) => c.id !== id)
      })),
      updateEmergencyContact: (contact) => set((state) => ({
        emergencyContacts: state.emergencyContacts.map((c) => c.id === contact.id ? contact : c)
      })),

      // Physical NCMC Card Initial State & Actions
      ncmcCard: {
        cardNumber: "",
        cardHolder: "",
        expiryDate: "",
        issuingBank: "State Bank of India (SBI)",
        cardBalance: 0,
        isLinked: false,
        autoTopUp: true,
        cardNickName: "Primary NCMC Transit Card",
        lastSyncedAt: null,
      },
      setNcmcCard: (card) => set((state) => ({
        ncmcCard: { ...state.ncmcCard, ...card }
      })),
      linkNcmcCard: (card) => set((state) => ({
        ncmcCard: { ...state.ncmcCard, ...card, isLinked: true, lastSyncedAt: Date.now() }
      })),
      unlinkNcmcCard: () => set({
        ncmcCard: {
          cardNumber: "",
          cardHolder: "",
          expiryDate: "",
          issuingBank: "State Bank of India (SBI)",
          cardBalance: 0,
          isLinked: false,
          autoTopUp: true,
          cardNickName: "Primary NCMC Transit Card",
          lastSyncedAt: null,
        }
      }),
      topUpNcmcCard: (amount) => set((state) => ({
        ncmcCard: {
          ...state.ncmcCard,
          cardBalance: Math.round((state.ncmcCard.cardBalance + amount) * 100) / 100,
          lastSyncedAt: Date.now()
        }
      })),

      // Student Concession Verification
      isStudentVerified: false,
      studentDetails: null,
      setStudentVerification: (isVerified, details = null) => set((state) => ({
        isStudentVerified: isVerified,
        studentDetails: details,
        ...(details?.name ? { userName: details.name } : {})
      })),
      
      setCurrentCity: (cityId: string) => {
        set({ currentCity: cityId });
      },

      addChatMessage: (msg: ChatMessage) => set((state) => {
        const newMessages = [...state.chatMessages, msg];
        
        const newSessions = [...state.chatSessions];
        let activeId = state.activeChatId;
        
        // If this is the first real message (not a bot welcome), generate a session
        if (!activeId && newMessages.length > 1) {
          activeId = Date.now().toString();
          // Use first user message as title, or fallback
          const userMsgs = newMessages.filter(m => m.sender === 'user');
          const title = userMsgs.length > 0 ? userMsgs[0].text.substring(0, 30) + '...' : 'New Chat';
          
          newSessions.unshift({
            id: activeId,
            title,
            updatedAt: Date.now(),
            messages: newMessages
          });
        } else if (activeId) {
          // Update existing session
          const sessionIndex = newSessions.findIndex(s => s.id === activeId);
          if (sessionIndex >= 0) {
            newSessions[sessionIndex] = {
              ...newSessions[sessionIndex],
              updatedAt: Date.now(),
              messages: newMessages
            };
            // Move to top
            const updatedSession = newSessions.splice(sessionIndex, 1)[0];
            newSessions.unshift(updatedSession);
          }
        }
        
        return { chatMessages: newMessages, chatSessions: newSessions, activeChatId: activeId };
      }),
      
      startNewChat: () => set((state) => ({
        activeChatId: null,
        chatMessages: [{
          id: Date.now(),
          text: `Namaskara! 🙏 I'm Vanara AI. Ask me about transit routes, timings, or just tap the mic and speak!`,
          sender: "bot"
        }]
      })),
      
      loadChatSession: (sessionId: string) => set((state) => {
        const session = state.chatSessions.find(s => s.id === sessionId);
        if (session) {
          return { activeChatId: sessionId, chatMessages: session.messages };
        }
        return state;
      }),

      deleteChatSession: (sessionId: string) => set((state) => {
        const newSessions = state.chatSessions.filter(s => s.id !== sessionId);
        if (state.activeChatId === sessionId) {
          return {
            chatSessions: newSessions,
            activeChatId: null,
            chatMessages: [{
              id: Date.now(),
              text: `Namaskara! 🙏 I'm Vanara AI. Ask me about transit routes, timings, or just tap the mic and speak!`,
              sender: "bot"
            }]
          };
        }
        return { chatSessions: newSessions };
      }),
      
      setBookedRide: (ride: any | null) => {
        set((state) => {
          if (ride) {
            const record: TransitTicketRecord = {
              id: ride.id || `ONDC-${Math.floor(100000 + Math.random() * 900000)}`,
              category: ride.category || "auto",
              type: ride.type || `${ride.network || "ONDC"} Ride`,
              network: ride.network || "ONDC Beckn Open Network",
              origin: ride.pickup || ride.origin || "Current Location",
              destination: ride.dropoff || ride.destination || "Destination",
              route: ride.route || `${ride.pickup || ride.origin || "Pickup"} ➔ ${ride.dropoff || ride.destination || "Destination"}`,
              driver: ride.driver ? `${ride.driver}${ride.vehicleNo ? ` (${ride.vehicleNo})` : ""}` : undefined,
              ticketId: ride.ticketId || `PIN: ${ride.pin || Math.floor(1000 + Math.random() * 9000)}`,
              fare: ride.fare || ride.price || 0,
              dateString: ride.dateString || `Today, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
              timestamp: ride.timestamp || Date.now(),
              status: ride.status || "Active",
              vehicleNo: ride.vehicleNo
            };
            const updatedHistory = [record, ...(state.rideHistory || []).filter((r) => r.id !== record.id)];
            persistDurableRideHistory(updatedHistory, state.userName);
            return { 
              bookedRide: ride, 
              rideHistory: updatedHistory
            };
          }
          return { bookedRide: null };
        });
      },

      addRideHistory: (item: TransitTicketRecord) => {
        set((state) => {
          const updated = [item, ...(state.rideHistory || []).filter((r) => r.id !== item.id)];
          persistDurableRideHistory(updated, state.userName);
          return { rideHistory: updated };
        });
      },

      clearRideHistory: async () => {
        set({ rideHistory: [] });
        if (typeof window !== "undefined") {
          try {
            const currentName = get().userName;
            const keysToClear = new Set<string>(["last", "Guest", "Guest Commuter"]);
            if (currentName) keysToClear.add(currentName);

            try {
              const { data: { user } } = await supabase.auth.getUser();
              if (user) {
                if (user.id) keysToClear.add(user.id);
                if (user.email) keysToClear.add(user.email);
                if (user.user_metadata?.full_name) keysToClear.add(user.user_metadata.full_name);
                if (user.user_metadata?.name) keysToClear.add(user.user_metadata.name);
              }
            } catch {}

            clearDurableRideHistory(Array.from(keysToClear));
          } catch (e) {
            console.warn("Error clearing ride history:", e);
          }
        }
      },

      setProfilePictureUrl: async (url: string | null, isCustom?: boolean) => {
        const currentName = get().userName;
        const isCustomUpload = isCustom === true || (typeof url === 'string' && url.startsWith('data:image/'));

        // If user already has a custom image, and an automatic/OAuth sync (isCustom === false) tries to pass a generic/google url, PRESERVE the custom image!
        const existingCustom = loadCustomAvatar(currentName);
        if (isCustom === false && url !== null && existingCustom && !existingCustom.startsWith('blob:') && existingCustom !== url) {
          set({ profilePictureUrl: existingCustom, isCustomAvatar: true });
          return;
        }

        set({ 
          profilePictureUrl: url,
          isCustomAvatar: isCustomUpload ? true : (url === null ? false : get().isCustomAvatar)
        });

        // Manage custom avatar persistent storage
        if (isCustomUpload && url) {
          persistCustomAvatar(url, currentName);
        } else if (url === null) {
          persistCustomAvatar(null, currentName);
        }

        // 1. Resilient local cache keyed by user/account/last (survives logout storage clears)
        if (typeof window !== 'undefined') {
          try {
            const cache = JSON.parse(localStorage.getItem('bv_user_avatars') || '{}');
            if (url && !url.startsWith("blob:")) {
              cache['last'] = url;
              if (currentName) cache[currentName] = url;
            } else if (url === null) {
              if (currentName && currentName !== "Guest") delete cache[currentName];
            }
            localStorage.setItem('bv_user_avatars', JSON.stringify(cache));
          } catch (e) {
            console.warn("Avatar local cache write error:", e);
          }
        }

        // 2. Persist in cloud (Supabase Auth metadata & commuter_profiles) if user is authenticated
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            if (typeof window !== 'undefined' && url && !url.startsWith("blob:")) {
              try {
                const cache = JSON.parse(localStorage.getItem('bv_user_avatars') || '{}');
                cache[user.id] = url;
                if (user.email) cache[user.email] = url;
                cache['last'] = url;
                localStorage.setItem('bv_user_avatars', JSON.stringify(cache));

                if (isCustomUpload) {
                  persistCustomAvatar(url, user.id);
                  if (user.email) persistCustomAvatar(url, user.email);
                }
              } catch (e) {}
            }

            // Sync with Supabase Auth user_metadata
            const updatePayload: any = { avatar_url: url };
            if (isCustomUpload) {
              updatePayload.custom_avatar_url = url;
            } else if (url === null) {
              updatePayload.custom_avatar_url = null;
            }
            await supabase.auth.updateUser({
              data: updatePayload
            });

            // Sync with commuter_profiles table if column exists
            await supabase
              .from('commuter_profiles')
              .update({ avatar_url: url })
              .eq('id', user.id);
          }
        } catch (e) {
          console.warn("Supabase avatar update notice:", e);
        }
      },
      
      setPrivacyLiveLocation: (val: boolean) => {
        set({ privacyLiveLocation: val });
      },
      
      setPrivacyCamera: (val: boolean) => {
        set({ privacyCamera: val });
      },

      setPrivacyScreenGuard: (val: boolean) => {
        set({ privacyScreenGuard: val });
      },

      setPrivacyStrictAppBlur: (val: boolean) => {
        set({ privacyStrictAppBlur: val });
      },

      // 1. SYNCED WALLET: Updates local state and instantly pushes to Supabase PostgreSQL
      addMoney: async (amount: number) => {
        if (!Number.isFinite(amount) || amount <= 0) return;
        set((state) => ({ walletBalance: Number((state.walletBalance + amount).toFixed(2)) }));

        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const newBalance = get().walletBalance;
            await supabase
              .from('commuter_profiles')
              .update({ wallet_balance: newBalance })
              .eq('id', user.id);
          }
        } catch (err) {
          console.warn("Supabase wallet sync warning:", err);
        }
      },

      deductBalance: async (amount: number) => {
        if (!Number.isFinite(amount) || amount <= 0) return;
        set((state) => ({ walletBalance: Number(Math.max(0, state.walletBalance - amount).toFixed(2)) }));

        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const newBalance = get().walletBalance;
            await supabase
              .from('commuter_profiles')
              .update({ wallet_balance: newBalance })
              .eq('id', user.id);
          }
        } catch (err) {
          console.warn("Supabase wallet sync warning:", err);
        }
      },

      // 2. SYNCED KARMA: Updates local state and persists points to cloud profile
      addKarma: async (points: number) => {
        if (!Number.isFinite(points) || points === 0) return;
        set((state) => ({ karmaPoints: Math.max(0, state.karmaPoints + points) }));

        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const newKarma = get().karmaPoints;
            await supabase
              .from('commuter_profiles')
              .update({ karma_points: newKarma })
              .eq('id', user.id);
          }
        } catch (err) {
          console.warn("Supabase karma sync warning:", err);
        }
      },

      // 3. MASTER CLOUD FETCHER: Pulls real user data on session load or auto-creates profile
      fetchUserData: async () => {
        try {
          // Stale blob URL cleanup (if user had an ephemeral blob URL from earlier sessions)
          const currentPic = get().profilePictureUrl;
          if (currentPic && currentPic.startsWith("blob:")) {
            let recovered: string | null = null;
            if (typeof window !== 'undefined') {
              try {
                const cache = JSON.parse(localStorage.getItem('bv_user_avatars') || '{}');
                if (cache['last'] && !cache['last'].startsWith('blob:')) {
                  recovered = cache['last'];
                }
              } catch (e) {}
            }
            set({ profilePictureUrl: recovered });
          }

          const { data: { user } } = await supabase.auth.getUser();
          
          if (user) {
            const { data, error } = await supabase
              .from('commuter_profiles')
              .select('*')
              .eq('id', user.id)
              .single();

            // Determine avatar priority (custom user upload has HIGHEST priority!):
            // 1. User's custom app avatar (from local bv_custom_avatars or user_metadata.custom_avatar_url)
            // 2. commuter_profiles table (avatar_url)
            // 3. user.user_metadata (OAuth or updateUser)
            // 4. Supabase Auth identities (Google OAuth provider identity avatar)
            // 5. Local persistent bv_user_avatars cache
            const userKey = user.email || user.id || data?.full_name || get().userName;
            const customAvatar = loadCustomAvatar(userKey) || 
                                 (user.user_metadata?.custom_avatar_url && !user.user_metadata.custom_avatar_url.startsWith('blob:') ? user.user_metadata.custom_avatar_url : null) ||
                                 (data?.avatar_url && data.avatar_url.startsWith('data:image/') ? data.avatar_url : null);

            let resolvedAvatar: string | null = null;
            let hasCustom = false;

            if (customAvatar && !customAvatar.startsWith('blob:')) {
              resolvedAvatar = customAvatar;
              hasCustom = true;
              persistCustomAvatar(customAvatar, user.id);
              if (user.email) persistCustomAvatar(customAvatar, user.email);
            } else if (data?.avatar_url && !data.avatar_url.startsWith('blob:')) {
              resolvedAvatar = data.avatar_url;
            } else if (user.user_metadata?.avatar_url && !user.user_metadata.avatar_url.startsWith('blob:')) {
              resolvedAvatar = user.user_metadata.avatar_url;
            } else if (user.user_metadata?.picture && !user.user_metadata.picture.startsWith('blob:')) {
              resolvedAvatar = user.user_metadata.picture;
            }

            // Check Google provider identities in Supabase Auth
            if (!resolvedAvatar && Array.isArray((user as any).identities)) {
              for (const identity of (user as any).identities) {
                const idData = identity.identity_data;
                if (idData?.avatar_url && typeof idData.avatar_url === 'string' && !idData.avatar_url.startsWith('blob:')) {
                  resolvedAvatar = idData.avatar_url;
                  break;
                }
                if (idData?.picture && typeof idData.picture === 'string' && !idData.picture.startsWith('blob:')) {
                  resolvedAvatar = idData.picture;
                  break;
                }
              }
            }

            if (!resolvedAvatar && typeof window !== 'undefined') {
              try {
                const cache = JSON.parse(localStorage.getItem('bv_user_avatars') || '{}');
                const fromCache = cache[user.id] || (user.email ? cache[user.email] : null) || (data?.full_name ? cache[data.full_name] : null) || cache['last'] || null;
                if (fromCache && !fromCache.startsWith('blob:')) {
                  resolvedAvatar = fromCache;
                }
              } catch (e) {}
            }

            // Fallback: If store already has a valid non-blob picture, keep it
            const existingPic = get().profilePictureUrl;
            if (!resolvedAvatar && existingPic && !existingPic.startsWith('blob:')) {
              resolvedAvatar = existingPic;
            }

            // RESTORE RIDE HISTORY for this user (only if not explicitly cleared)
            const isUserCleared = isHistoryCleared(userKey) || 
                                  isHistoryCleared(user.id) || 
                                  (user.email ? isHistoryCleared(user.email) : false);
            const currentHistory = get().rideHistory || [];
            let finalHistory: TransitTicketRecord[] = isUserCleared ? [] : currentHistory;

            if (!isUserCleared) {
              const recoveredHistory = loadDurableRideHistory(userKey) || (user.id ? loadDurableRideHistory(user.id) : null);
              if (recoveredHistory && recoveredHistory.length > 0) {
                const currentIds = new Set(currentHistory.map((r) => r.id));
                finalHistory = [
                  ...currentHistory,
                  ...recoveredHistory.filter((r) => !currentIds.has(r.id))
                ];
              }
            }

            if (data) {
              set({
                userName: data.full_name || user.email?.split('@')[0] || "Commuter",
                walletBalance: Number(data.wallet_balance) || 0,
                karmaPoints: data.karma_points || 0,
                carbonSavedGrams: data.carbon_saved_grams || 0,
                rideHistory: finalHistory,
                isCustomAvatar: hasCustom,
                ...(resolvedAvatar ? { profilePictureUrl: resolvedAvatar } : {}),
              });
            } else if (error && error.code === 'PGRST116') {
              // Profile row doesn't exist yet for this auth user, create it automatically
              const newProfile: any = {
                id: user.id,
                full_name: user.email?.split('@')[0] || "Guest", 
                wallet_balance: 0,
                karma_points: 0,
                carbon_saved_grams: 0,
              };
              if (resolvedAvatar) {
                newProfile.avatar_url = resolvedAvatar;
              }
              await supabase.from('commuter_profiles').insert(newProfile);
              
              set({
                userName: newProfile.full_name,
                walletBalance: 0,
                karmaPoints: 0,
                carbonSavedGrams: 0,
                rideHistory: finalHistory,
                isCustomAvatar: hasCustom,
                ...(resolvedAvatar ? { profilePictureUrl: resolvedAvatar } : {}),
              });
            }

            // If we found an avatar, make sure it is cached locally under this user's ID
            if (resolvedAvatar && typeof window !== 'undefined') {
              try {
                const cache = JSON.parse(localStorage.getItem('bv_user_avatars') || '{}');
                cache[user.id] = resolvedAvatar;
                if (user.email) cache[user.email] = resolvedAvatar;
                cache['last'] = resolvedAvatar;
                localStorage.setItem('bv_user_avatars', JSON.stringify(cache));
              } catch (e) {}
            }
          } else {
            // Guest User: DO NOT wipe their locally earned karma points or wallet balance!
            // Only set userName to Guest if it's not already set.
            const currentState = get();
            if (!currentState.userName || currentState.userName === "" || currentState.userName === "JENNY") {
              set({ userName: "Guest" });
            }
            // Recover guest avatar if not currently set or if stale blob
            const guestCustom = loadCustomAvatar("Guest") || loadCustomAvatar("last");
            if (guestCustom && !guestCustom.startsWith('blob:')) {
              set({ profilePictureUrl: guestCustom, isCustomAvatar: true });
            } else if (!currentState.profilePictureUrl || currentState.profilePictureUrl.startsWith('blob:')) {
              if (typeof window !== 'undefined') {
                try {
                  const cache = JSON.parse(localStorage.getItem('bv_user_avatars') || '{}');
                  if (cache['last'] && !cache['last'].startsWith('blob:')) {
                    set({ profilePictureUrl: cache['last'], isCustomAvatar: false });
                  }
                } catch (e) {}
              }
            }
            // Recover ride history for guest/last session if available and not cleared
            const isGuestCleared = isHistoryCleared("Guest") || isHistoryCleared("Guest Commuter") || isHistoryCleared("last");
            if (!isGuestCleared) {
              const recoveredGuestHistory = loadDurableRideHistory("Guest") || loadDurableRideHistory("last");
              if (recoveredGuestHistory && recoveredGuestHistory.length > 0) {
                const currentHistory = currentState.rideHistory || [];
                const currentIds = new Set(currentHistory.map((r) => r.id));
                const merged = [
                  ...currentHistory,
                  ...recoveredGuestHistory.filter((r) => !currentIds.has(r.id))
                ];
                set({ rideHistory: merged.length > 0 ? merged : recoveredGuestHistory });
              }
            } else {
              set({ rideHistory: [] });
            }
          }
        } catch (error) {
          console.error("Supabase Fetch Error:", error);
        } finally {
          set({ isInitialized: true }); 
        }
      }
    }),
    {
      name: 'bharat-vision-storage',
      partialize: (state) => ({ 
        chatMessages: state.chatMessages, 
        chatSessions: state.chatSessions,
        activeChatId: state.activeChatId,
        bookedRide: state.bookedRide,
        rideHistory: state.rideHistory,
        profilePictureUrl: state.profilePictureUrl,
        isCustomAvatar: state.isCustomAvatar,
        privacyLiveLocation: state.privacyLiveLocation,
        privacyCamera: state.privacyCamera,
        privacyScreenGuard: state.privacyScreenGuard,
        privacyStrictAppBlur: state.privacyStrictAppBlur,
        currentCity: state.currentCity,
        userLocation: state.userLocation,
        karmaPoints: state.karmaPoints,
        walletBalance: state.walletBalance,
        carbonSavedGrams: state.carbonSavedGrams,
        userName: state.userName,
        appLang: state.appLang,
        activePass: state.activePass,
        activePasses: state.activePasses,
        activeTickets: state.activeTickets,
        ncmcCard: state.ncmcCard,
        isStudentVerified: state.isStudentVerified,
        studentDetails: state.studentDetails,
        emergencyContacts: state.emergencyContacts,
        notificationSettings: state.notificationSettings
      }),
    }
  )
);