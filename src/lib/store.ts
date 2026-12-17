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

export type AuthProviderType = "google" | "email" | "phone" | "guest";

export const normalizeAccountKey = (key?: string | null): string | null => {
  if (!key || typeof key !== "string") return null;
  const trimmed = key.trim();
  if (!trimmed) return null;
  if (trimmed.includes("@")) return trimmed.toLowerCase();
  return trimmed;
};

const getUniqueAccountKeys = (keys: (string | null | undefined)[]): string[] => {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const k of keys) {
    const norm = normalizeAccountKey(k);
    if (norm && norm !== "last" && !seen.has(norm)) {
      seen.add(norm);
      result.push(norm);
    }
  }
  return result;
};

// Durable multi-account persistent storage helpers
export const isHistoryCleared = (accountKey?: string | null): boolean => {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem("bv_history_cleared");
    if (!raw) return false;
    const map = JSON.parse(raw);
    if (map["all"] === true) return true;
    const norm = normalizeAccountKey(accountKey);
    if (norm && map[norm] === true) return true;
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
    for (const rawKey of accountKeys) {
      const key = normalizeAccountKey(rawKey);
      if (key) {
        if (cleared) {
          map[key] = true;
          if (rawKey && rawKey !== key) map[rawKey] = true;
        } else {
          delete map[key];
          if (rawKey) delete map[rawKey];
        }
      }
    }
    if (!cleared) {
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
    const norm = normalizeAccountKey(accountKey) || "guest";
    const raw = localStorage.getItem("bv_user_ride_history");
    const cache = raw ? JSON.parse(raw) : {};
    cache[norm] = history;
    if (accountKey && accountKey !== norm) {
      cache[accountKey] = history;
    }
    localStorage.setItem("bv_user_ride_history", JSON.stringify(cache));
    if (history.length > 0) {
      setHistoryClearedFlag([norm, accountKey], false);
    }
  } catch (e) {
    console.warn("Failed to persist durable ride history:", e);
  }
};

export const loadDurableRideHistory = (accountKey?: string | null): TransitTicketRecord[] | null => {
  if (typeof window === "undefined") return null;
  const norm = normalizeAccountKey(accountKey);
  if (!norm) return null;
  if (isHistoryCleared(norm)) {
    return [];
  }
  try {
    const raw = localStorage.getItem("bv_user_ride_history");
    if (!raw) return null;
    const cache = JSON.parse(raw);
    const candidate = cache[norm] || (accountKey ? cache[accountKey] : null) || null;
    if (Array.isArray(candidate) && candidate.length > 0) {
      return candidate;
    }
  } catch {}
  return null;
};

export const clearDurableRideHistory = (accountKeys?: string | string[] | null) => {
  if (typeof window === "undefined") return;
  try {
    const rawKeys = Array.isArray(accountKeys) ? accountKeys : accountKeys ? [accountKeys] : [];
    const keys = getUniqueAccountKeys(rawKeys);
    if (rawKeys.includes("last")) keys.push("last");
    setHistoryClearedFlag(keys, true);

    const raw = localStorage.getItem("bv_user_ride_history");
    const cache = raw ? JSON.parse(raw) : {};
    for (const k of keys) {
      cache[k] = [];
    }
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
      localStorage.setItem("bv_user_accounts", JSON.stringify(accCache));
    }
  } catch (e) {
    console.warn("Failed to clear durable ride history:", e);
  }
};

// Durable custom avatar persistent storage (stores app-uploaded profile pictures distinctly from Google OAuth defaults)
export const persistCustomAvatar = (avatarUrl: string | null, accountKey?: string | null) => {
  if (typeof window === "undefined") return;
  const norm = normalizeAccountKey(accountKey);
  if (!norm || norm === "last") return;
  try {
    const raw = localStorage.getItem("bv_custom_avatars");
    const cache = raw ? JSON.parse(raw) : {};
    if (avatarUrl && !avatarUrl.startsWith("blob:")) {
      cache[norm] = avatarUrl;
      if (accountKey && accountKey !== norm) cache[accountKey] = avatarUrl;
    } else if (avatarUrl === null) {
      delete cache[norm];
      if (accountKey) delete cache[accountKey];
    }
    localStorage.setItem("bv_custom_avatars", JSON.stringify(cache));
  } catch (e) {
    console.warn("Failed to persist custom avatar:", e);
  }
};

export const loadCustomAvatar = (accountKey?: string | null): string | null => {
  if (typeof window === "undefined") return null;
  const norm = normalizeAccountKey(accountKey);
  if (!norm) return null;
  try {
    const raw = localStorage.getItem("bv_custom_avatars");
    if (raw) {
      const cache = JSON.parse(raw);
      const candidate = cache[norm] || (accountKey ? cache[accountKey] : null) || null;
      if (typeof candidate === "string" && candidate && !candidate.startsWith("blob:")) {
        return candidate;
      }
    }
    // Backward compatibility: Also check bv_user_avatars for custom data:image/ uploads for THIS account only
    const rawAvatars = localStorage.getItem("bv_user_avatars");
    if (rawAvatars) {
      const aCache = JSON.parse(rawAvatars);
      const candidate = aCache[norm] || (accountKey ? aCache[accountKey] : null) || null;
      if (typeof candidate === "string" && candidate.startsWith("data:image/")) {
        persistCustomAvatar(candidate, norm);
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

export const DEFAULT_NCMC_CARD: NcmcCardInfo = {
  cardNumber: "",
  cardHolder: "",
  expiryDate: "",
  issuingBank: "State Bank of India (SBI)",
  cardBalance: 0,
  isLinked: false,
  autoTopUp: true,
  cardNickName: "Primary NCMC Transit Card",
  lastSyncedAt: null,
};

export const DEFAULT_EMERGENCY_CONTACTS: EmergencyContact[] = [
  { id: "default-1", name: "Family Guardian", phone: "9876543210", relation: "Family" },
  { id: "default-2", name: "Women Helpline", phone: "1091", relation: "Safety Helpline" },
];

export interface AccountSnapshot {
  accountKey: string;
  accountEmail: string | null;
  authProvider: AuthProviderType | null;
  accountAliases: string[];
  userName: string;
  profilePictureUrl: string | null;
  isCustomAvatar: boolean;
  walletBalance: number;
  karmaPoints: number;
  carbonSavedGrams: number;
  bookedRide: any | null;
  rideHistory: TransitTicketRecord[];
  activePass: UserPass | null;
  activePasses: UserPass[];
  activeTickets: TransitTicketRecord[];
  ncmcCard: NcmcCardInfo;
  isStudentVerified: boolean;
  studentDetails: StudentVerificationDetails | null;
  emergencyContacts: EmergencyContact[];
  chatMessages: ChatMessage[];
  chatSessions: ChatSession[];
  activeChatId: string | null;
  updatedAt: number;
}

export interface SwitchAccountPayload {
  accountKey: string;
  email?: string | null;
  displayName?: string | null;
  provider?: AuthProviderType | null;
  avatarUrl?: string | null;
  aliases?: (string | null | undefined)[];
}

const getFreshAccountDefaults = () => ({
  userName: "Guest",
  profilePictureUrl: null as string | null,
  isCustomAvatar: false,
  walletBalance: 0,
  karmaPoints: 0,
  carbonSavedGrams: 0,
  bookedRide: null as any | null,
  rideHistory: [] as TransitTicketRecord[],
  activePass: null as UserPass | null,
  activePasses: [] as UserPass[],
  activeTickets: [] as TransitTicketRecord[],
  ncmcCard: { ...DEFAULT_NCMC_CARD },
  isStudentVerified: false,
  studentDetails: null as StudentVerificationDetails | null,
  emergencyContacts: DEFAULT_EMERGENCY_CONTACTS.map((c) => ({ ...c })),
  chatMessages: [] as ChatMessage[],
  chatSessions: [] as ChatSession[],
  activeChatId: null as string | null,
});

export const saveAccountSnapshot = (
  keys: (string | null | undefined)[],
  state: Pick<
    AppState,
    | "accountKey"
    | "accountEmail"
    | "authProvider"
    | "accountAliases"
    | "userName"
    | "profilePictureUrl"
    | "isCustomAvatar"
    | "walletBalance"
    | "karmaPoints"
    | "carbonSavedGrams"
    | "bookedRide"
    | "rideHistory"
    | "activePass"
    | "activePasses"
    | "activeTickets"
    | "ncmcCard"
    | "isStudentVerified"
    | "studentDetails"
    | "emergencyContacts"
    | "chatMessages"
    | "chatSessions"
    | "activeChatId"
  >
) => {
  if (typeof window === "undefined") return;
  const uniqueKeys = getUniqueAccountKeys(keys);
  if (uniqueKeys.length === 0) return;

  try {
    const raw = localStorage.getItem("bv_user_accounts");
    const accCache = raw ? JSON.parse(raw) : {};
    const validPic =
      state.profilePictureUrl && !state.profilePictureUrl.startsWith("blob:")
        ? state.profilePictureUrl
        : null;

    const payload: AccountSnapshot = {
      accountKey: uniqueKeys[0],
      accountEmail: normalizeAccountKey(state.accountEmail),
      authProvider: state.authProvider || null,
      accountAliases: uniqueKeys,
      userName: state.userName || "Commuter",
      profilePictureUrl: validPic,
      isCustomAvatar: Boolean(state.isCustomAvatar),
      walletBalance: Number(state.walletBalance) || 0,
      karmaPoints: Number(state.karmaPoints) || 0,
      carbonSavedGrams: Number(state.carbonSavedGrams) || 0,
      bookedRide: state.bookedRide || null,
      rideHistory: Array.isArray(state.rideHistory) ? state.rideHistory : [],
      activePass: state.activePass || null,
      activePasses: Array.isArray(state.activePasses) ? state.activePasses : [],
      activeTickets: Array.isArray(state.activeTickets) ? state.activeTickets : [],
      ncmcCard: state.ncmcCard ? { ...state.ncmcCard } : { ...DEFAULT_NCMC_CARD },
      isStudentVerified: Boolean(state.isStudentVerified),
      studentDetails: state.studentDetails || null,
      emergencyContacts:
        Array.isArray(state.emergencyContacts) && state.emergencyContacts.length > 0
          ? state.emergencyContacts
          : DEFAULT_EMERGENCY_CONTACTS.map((c) => ({ ...c })),
      chatMessages: Array.isArray(state.chatMessages) ? state.chatMessages : [],
      chatSessions: Array.isArray(state.chatSessions) ? state.chatSessions : [],
      activeChatId: state.activeChatId || null,
      updatedAt: Date.now(),
    };

    for (const k of uniqueKeys) {
      accCache[k] = payload;
    }
    localStorage.setItem("bv_user_accounts", JSON.stringify(accCache));
  } catch (e) {
    console.warn("Failed to save account snapshot:", e);
  }
};

export const loadAccountSnapshot = (
  keys: (string | null | undefined)[]
): Partial<AccountSnapshot> | null => {
  if (typeof window === "undefined") return null;
  const uniqueKeys = getUniqueAccountKeys(keys);
  if (uniqueKeys.length === 0) return null;

  try {
    const raw = localStorage.getItem("bv_user_accounts");
    if (!raw) return null;
    const accCache = JSON.parse(raw);
    for (const k of uniqueKeys) {
      if (accCache[k] && typeof accCache[k] === "object") {
        return accCache[k];
      }
    }
  } catch {}
  return null;
};

export const loadSavedGoogleAccounts = (): Array<{
  email: string;
  userName: string;
  avatarUrl: string | null;
  updatedAt: number;
}> => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("bv_user_accounts");
    if (!raw) return [];
    const accCache = JSON.parse(raw);
    const byEmail = new Map<
      string,
      { email: string; userName: string; avatarUrl: string | null; updatedAt: number }
    >();

    for (const [rawKey, val] of Object.entries(accCache)) {
      if (!val || typeof val !== "object" || rawKey === "last") continue;
      const snap = val as Partial<AccountSnapshot>;
      const candidateEmail =
        normalizeAccountKey(snap.accountEmail) ||
        (rawKey.includes("@") ? normalizeAccountKey(rawKey) : null);
      if (!candidateEmail || !candidateEmail.includes("@")) continue;
      if (snap.authProvider && snap.authProvider !== "google") continue;

      const pic =
        (typeof snap.profilePictureUrl === "string" &&
        !snap.profilePictureUrl.startsWith("blob:")
          ? snap.profilePictureUrl
          : null) ||
        loadCustomAvatar(candidateEmail);

      const entry = {
        email: candidateEmail,
        userName:
          snap.userName && snap.userName !== "Guest"
            ? snap.userName
            : candidateEmail.split("@")[0],
        avatarUrl: pic,
        updatedAt: typeof snap.updatedAt === "number" ? snap.updatedAt : 0,
      };
      const existing = byEmail.get(candidateEmail);
      if (!existing || entry.updatedAt >= existing.updatedAt) {
        byEmail.set(candidateEmail, entry);
      }
    }

    return Array.from(byEmail.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
};

let isSwitchingAccount = false;

interface AppState {
  accountKey: string | null;
  accountEmail: string | null;
  authProvider: AuthProviderType | null;
  accountAliases: string[];
  switchAccountSession: (payload: SwitchAccountPayload) => void;
  resetAccountSession: (options?: { wipeCurrentAccount?: boolean }) => void;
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
  notificationSettings: NotificationSettings;
  setNotificationSettings: (settings: Partial<NotificationSettings>) => void;
  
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
      accountKey: null,
      accountEmail: null,
      authProvider: null,
      accountAliases: [],
      switchAccountSession: (payload: SwitchAccountPayload) => {
        const nextKey = normalizeAccountKey(payload.accountKey);
        if (!nextKey) return;

        isSwitchingAccount = true;
        try {
          const prevState = get();
          const prevKey = normalizeAccountKey(prevState.accountKey);
          const normalizedEmail = normalizeAccountKey(payload.email);
          const targetAliases = getUniqueAccountKeys([
            nextKey,
            normalizedEmail,
            ...(payload.aliases || []),
          ]);
          const isSameAccount = prevKey !== null && targetAliases.includes(prevKey);

          if (!isSameAccount) {
            if (prevKey) {
              saveAccountSnapshot(
                getUniqueAccountKeys([
                  prevKey,
                  prevState.accountEmail,
                  ...(prevState.accountAliases || []),
                ]),
                prevState
              );
            } else if (
              nextKey !== "guest" &&
              (prevState.walletBalance > 0 ||
                prevState.karmaPoints > 0 ||
                (prevState.rideHistory?.length ?? 0) > 0 ||
                (prevState.activePasses?.length ?? 0) > 0 ||
                (prevState.activeTickets?.length ?? 0) > 0 ||
                prevState.ncmcCard?.isLinked)
            ) {
              // Archive legacy un-scoped mobile state under "guest" so it never leaks into a signed-in Google account
              saveAccountSnapshot(["guest"], {
                ...prevState,
                accountKey: "guest",
                accountEmail: null,
                authProvider: "guest",
                accountAliases: ["guest"],
                userName:
                  prevState.userName && prevState.userName !== "Guest"
                    ? prevState.userName
                    : "Guest Commuter",
              });
            }

            const baseDefaults = getFreshAccountDefaults();
            const saved = loadAccountSnapshot(targetAliases);

            // Reconcile durable ride history strictly for targetAliases
            const isClearedForTarget = targetAliases.some((k) => isHistoryCleared(k));
            let nextHistory: TransitTicketRecord[] = Array.isArray(saved?.rideHistory)
              ? saved.rideHistory
              : [];
            if (isClearedForTarget) {
              nextHistory = [];
            } else if (nextHistory.length === 0) {
              for (const k of targetAliases) {
                const durable = loadDurableRideHistory(k);
                if (durable && durable.length > 0) {
                  nextHistory = durable;
                  break;
                }
              }
            }

            // Reconcile avatar strictly for targetAliases (no cross-account "last" fallback)
            let nextAvatar: string | null = null;
            let nextIsCustom = false;
            for (const k of targetAliases) {
              const custom = loadCustomAvatar(k);
              if (custom && !custom.startsWith("blob:")) {
                nextAvatar = custom;
                nextIsCustom = true;
                break;
              }
            }
            if (!nextAvatar && saved?.profilePictureUrl && !saved.profilePictureUrl.startsWith("blob:")) {
              nextAvatar = saved.profilePictureUrl;
              nextIsCustom = Boolean(saved.isCustomAvatar);
            }
            if (!nextAvatar && payload.avatarUrl && !payload.avatarUrl.startsWith("blob:")) {
              nextAvatar = payload.avatarUrl;
              nextIsCustom = false;
            }
            if (!nextAvatar && typeof window !== "undefined") {
              try {
                const avatarCache = JSON.parse(localStorage.getItem("bv_user_avatars") || "{}");
                for (const k of targetAliases) {
                  if (avatarCache[k] && !avatarCache[k].startsWith("blob:")) {
                    nextAvatar = avatarCache[k];
                    break;
                  }
                }
              } catch {}
            }

            const nextUserName =
              (saved?.userName && saved.userName !== "Guest" ? saved.userName : null) ||
              payload.displayName ||
              (normalizedEmail ? normalizedEmail.split("@")[0] : null) ||
              (nextKey === "guest" ? "Guest Commuter" : "Commuter");

            set({
              ...baseDefaults,
              ...(saved ? saved : {}),
              accountKey: nextKey,
              accountEmail: normalizedEmail || saved?.accountEmail || null,
              authProvider: payload.provider || saved?.authProvider || null,
              accountAliases: targetAliases,
              userName: nextUserName,
              profilePictureUrl: nextAvatar,
              isCustomAvatar: nextIsCustom,
              rideHistory: nextHistory,
              ncmcCard: saved?.ncmcCard
                ? { ...DEFAULT_NCMC_CARD, ...saved.ncmcCard }
                : { ...DEFAULT_NCMC_CARD },
              emergencyContacts:
                Array.isArray(saved?.emergencyContacts) && saved.emergencyContacts.length > 0
                  ? saved.emergencyContacts
                  : DEFAULT_EMERGENCY_CONTACTS.map((c) => ({ ...c })),
              isInitialized: true,
            });
          } else {
            const mergedAliases = getUniqueAccountKeys([
              ...(prevState.accountAliases || []),
              ...targetAliases,
            ]);
            const updates: Partial<AppState> = {
              accountKey: nextKey,
              accountAliases: mergedAliases,
              ...(normalizedEmail && !prevState.accountEmail
                ? { accountEmail: normalizedEmail }
                : {}),
              ...(payload.provider && !prevState.authProvider
                ? { authProvider: payload.provider }
                : {}),
            };
            if (
              payload.displayName &&
              (!prevState.userName || prevState.userName === "Guest" || prevState.userName === "Commuter")
            ) {
              updates.userName = payload.displayName;
            }
            if (
              payload.avatarUrl &&
              !payload.avatarUrl.startsWith("blob:") &&
              !prevState.isCustomAvatar &&
              !prevState.profilePictureUrl
            ) {
              updates.profilePictureUrl = payload.avatarUrl;
            }
            set(updates);
          }

          saveAccountSnapshot(targetAliases, get());
        } finally {
          isSwitchingAccount = false;
        }
      },
      resetAccountSession: (options?: { wipeCurrentAccount?: boolean }) => {
        isSwitchingAccount = true;
        try {
          const prevState = get();
          const prevKey = normalizeAccountKey(prevState.accountKey);
          if (!options?.wipeCurrentAccount && prevKey) {
            saveAccountSnapshot(
              getUniqueAccountKeys([
                prevKey,
                prevState.accountEmail,
                ...(prevState.accountAliases || []),
              ]),
              prevState
            );
          }
          set({
            ...getFreshAccountDefaults(),
            accountKey: null,
            accountEmail: null,
            authProvider: null,
            accountAliases: [],
            isInitialized: true,
          });
        } finally {
          isSwitchingAccount = false;
        }
      },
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
        persistDurableRideHistory(updatedHistory, state.accountKey || state.userName);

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
        persistDurableRideHistory(updatedHistory, state.accountKey || state.userName);
        return {
          activeTickets: [...tickets, ...existingTickets.filter((t) => !newTicketIds.has(t.id))],
          rideHistory: updatedHistory
        };
      }),
      markTicketValidated: (id: string) => set((state) => {
        const updatedHistory = (state.rideHistory || []).map((t) => t.id === id ? { ...t, status: "Validated" as const } : t);
        persistDurableRideHistory(updatedHistory, state.accountKey || state.userName);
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
            persistDurableRideHistory(updatedHistory, state.accountKey || state.userName);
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
          persistDurableRideHistory(updated, state.accountKey || state.userName);
          return { rideHistory: updated };
        });
      },

      clearRideHistory: async () => {
        set({ rideHistory: [] });
        if (typeof window !== "undefined") {
          try {
            const state = get();
            const keysToClear = new Set<string>(
              getUniqueAccountKeys([
                state.accountKey,
                state.accountEmail,
                ...(state.accountAliases || []),
                state.accountKey === "guest" ? state.userName : null,
              ])
            );

            try {
              const { data: { user } } = await supabase.auth.getUser();
              if (user) {
                if (user.id) keysToClear.add(user.id);
                if (user.email) keysToClear.add(user.email.toLowerCase());
              }
            } catch {}

            clearDurableRideHistory(Array.from(keysToClear));
          } catch (e) {
            console.warn("Error clearing ride history:", e);
          }
        }
      },

      setProfilePictureUrl: async (url: string | null, isCustom?: boolean) => {
        const stateSnapshot = get();
        const primaryKey = stateSnapshot.accountKey || stateSnapshot.accountEmail || stateSnapshot.userName || "guest";
        const isCustomUpload = isCustom === true || (typeof url === 'string' && url.startsWith('data:image/'));

        // If THIS account already has a custom image, and an automatic/OAuth sync (isCustom === false) tries to pass a generic/google url, PRESERVE this account's custom image!
        const existingCustom =
          loadCustomAvatar(stateSnapshot.accountKey) ||
          loadCustomAvatar(stateSnapshot.accountEmail) ||
          loadCustomAvatar(stateSnapshot.userName);
        if (isCustom === false && url !== null && existingCustom && !existingCustom.startsWith('blob:') && existingCustom !== url) {
          set({ profilePictureUrl: existingCustom, isCustomAvatar: true });
          return;
        }

        set({ 
          profilePictureUrl: url,
          isCustomAvatar: isCustomUpload ? true : (url === null ? false : get().isCustomAvatar)
        });

        // Manage custom avatar persistent storage strictly for THIS account
        if (isCustomUpload && url) {
          persistCustomAvatar(url, primaryKey);
          if (stateSnapshot.accountEmail) persistCustomAvatar(url, stateSnapshot.accountEmail);
        } else if (url === null) {
          persistCustomAvatar(null, primaryKey);
          if (stateSnapshot.accountEmail) persistCustomAvatar(null, stateSnapshot.accountEmail);
        }

        // 1. Resilient local cache keyed strictly by this user's account keys
        if (typeof window !== 'undefined') {
          try {
            const cache = JSON.parse(localStorage.getItem('bv_user_avatars') || '{}');
            const normKey = normalizeAccountKey(primaryKey);
            const normEmail = normalizeAccountKey(stateSnapshot.accountEmail);
            if (url && !url.startsWith("blob:")) {
              if (normKey) cache[normKey] = url;
              if (normEmail) cache[normEmail] = url;
            } else if (url === null) {
              if (normKey) delete cache[normKey];
              if (normEmail) delete cache[normEmail];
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
                if (user.email) cache[user.email.toLowerCase()] = url;
                localStorage.setItem('bv_user_avatars', JSON.stringify(cache));

                if (isCustomUpload) {
                  persistCustomAvatar(url, user.id);
                  if (user.email) persistCustomAvatar(url, user.email.toLowerCase());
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
          const { data: { user } } = await supabase.auth.getUser();

          if (user) {
            const emailKey = normalizeAccountKey(user.email);
            const phoneKey = normalizeAccountKey(user.phone);
            const primaryKey = emailKey || normalizeAccountKey(user.id) || phoneKey || "commuter";
            const aliases = getUniqueAccountKeys([primaryKey, emailKey, user.id, phoneKey]);
            const rawProvider = user.app_metadata?.provider;
            const provider: AuthProviderType =
              rawProvider === "google"
                ? "google"
                : rawProvider === "phone"
                  ? "phone"
                  : "email";
            const displayName =
              user.user_metadata?.full_name ||
              user.user_metadata?.name ||
              (emailKey ? emailKey.split("@")[0] : "Commuter");

            let oauthAvatar: string | null = null;
            if (user.user_metadata?.avatar_url && !user.user_metadata.avatar_url.startsWith("blob:")) {
              oauthAvatar = user.user_metadata.avatar_url;
            } else if (user.user_metadata?.picture && !user.user_metadata.picture.startsWith("blob:")) {
              oauthAvatar = user.user_metadata.picture;
            } else if (Array.isArray((user as any).identities)) {
              for (const identity of (user as any).identities) {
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

            // Ensure store is cleanly switched to THIS Supabase user before reading/merging any local fields
            get().switchAccountSession({
              accountKey: primaryKey,
              email: emailKey,
              displayName,
              provider,
              avatarUrl: oauthAvatar,
              aliases,
            });

            const { data, error } = await supabase
              .from('commuter_profiles')
              .select('*')
              .eq('id', user.id)
              .single();

            // Determine avatar priority strictly within THIS account's keys (custom upload > profile > OAuth)
            let customAvatar: string | null = null;
            for (const k of aliases) {
              const found = loadCustomAvatar(k);
              if (found && !found.startsWith("blob:")) {
                customAvatar = found;
                break;
              }
            }
            if (!customAvatar && user.user_metadata?.custom_avatar_url && !user.user_metadata.custom_avatar_url.startsWith("blob:")) {
              customAvatar = user.user_metadata.custom_avatar_url;
            } else if (!customAvatar && data?.avatar_url && data.avatar_url.startsWith("data:image/")) {
              customAvatar = data.avatar_url;
            }

            let resolvedAvatar: string | null = null;
            let hasCustom = false;

            if (customAvatar && !customAvatar.startsWith('blob:')) {
              resolvedAvatar = customAvatar;
              hasCustom = true;
              persistCustomAvatar(customAvatar, primaryKey);
              persistCustomAvatar(customAvatar, user.id);
              if (emailKey) persistCustomAvatar(customAvatar, emailKey);
            } else if (data?.avatar_url && !data.avatar_url.startsWith('blob:')) {
              resolvedAvatar = data.avatar_url;
            } else if (oauthAvatar) {
              resolvedAvatar = oauthAvatar;
            }

            if (!resolvedAvatar && typeof window !== 'undefined') {
              try {
                const cache = JSON.parse(localStorage.getItem('bv_user_avatars') || '{}');
                for (const k of aliases) {
                  if (cache[k] && !cache[k].startsWith('blob:')) {
                    resolvedAvatar = cache[k];
                    break;
                  }
                }
              } catch (e) {}
            }

            const existingPic = get().profilePictureUrl;
            if (!resolvedAvatar && existingPic && !existingPic.startsWith('blob:')) {
              resolvedAvatar = existingPic;
            }

            // Restore ride history strictly for THIS account (never merging another account's history)
            const isUserCleared = aliases.some((k) => isHistoryCleared(k));
            const currentHistory = get().rideHistory || [];
            let finalHistory: TransitTicketRecord[] = isUserCleared ? [] : currentHistory;

            if (!isUserCleared) {
              for (const k of aliases) {
                const recoveredHistory = loadDurableRideHistory(k);
                if (recoveredHistory && recoveredHistory.length > 0) {
                  const currentIds = new Set(finalHistory.map((r) => r.id));
                  finalHistory = [
                    ...finalHistory,
                    ...recoveredHistory.filter((r) => !currentIds.has(r.id))
                  ];
                }
              }
            }

            if (data) {
              set({
                userName: data.full_name || displayName,
                walletBalance: Number(data.wallet_balance) || 0,
                karmaPoints: data.karma_points || 0,
                carbonSavedGrams: data.carbon_saved_grams || 0,
                ...(typeof data.is_student_verified === "boolean"
                  ? { isStudentVerified: data.is_student_verified }
                  : {}),
                rideHistory: finalHistory,
                isCustomAvatar: hasCustom,
                ...(resolvedAvatar ? { profilePictureUrl: resolvedAvatar } : {}),
              });
            } else if (error && error.code === 'PGRST116') {
              // Profile row doesn't exist yet for this auth user, create it cleanly with Google/User defaults
              const newProfile: any = {
                id: user.id,
                full_name: displayName,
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

            if (resolvedAvatar && typeof window !== 'undefined') {
              try {
                const cache = JSON.parse(localStorage.getItem('bv_user_avatars') || '{}');
                for (const k of aliases) {
                  cache[k] = resolvedAvatar;
                }
                localStorage.setItem('bv_user_avatars', JSON.stringify(cache));
              } catch (e) {}
            }

            saveAccountSnapshot(aliases, get());
          } else {
            // No active Supabase auth user (local Google account picker, local Email/OTP, or Guest session)
            const currentState = get();
            const activeKey = normalizeAccountKey(currentState.accountKey);
            const lookupKeys = activeKey
              ? getUniqueAccountKeys([activeKey, currentState.accountEmail, ...(currentState.accountAliases || [])])
              : [];

            // Stale blob URL cleanup strictly from THIS account's own keys
            if (currentState.profilePictureUrl && currentState.profilePictureUrl.startsWith("blob:")) {
              let recovered: string | null = null;
              for (const k of lookupKeys) {
                const custom = loadCustomAvatar(k);
                if (custom && !custom.startsWith("blob:")) {
                  recovered = custom;
                  break;
                }
              }
              if (!recovered && typeof window !== 'undefined' && lookupKeys.length > 0) {
                try {
                  const cache = JSON.parse(localStorage.getItem('bv_user_avatars') || '{}');
                  for (const k of lookupKeys) {
                    if (cache[k] && !cache[k].startsWith("blob:")) {
                      recovered = cache[k];
                      break;
                    }
                  }
                } catch (e) {}
              }
              set({ profilePictureUrl: recovered });
            }

            if (!activeKey && (!currentState.userName || currentState.userName === "" || currentState.userName === "JENNY")) {
              set({
                accountKey: "guest",
                authProvider: "guest",
                accountAliases: ["guest"],
                userName: "Guest",
              });
            }

            if (lookupKeys.length > 0) {
              const isCleared = lookupKeys.some((k) => isHistoryCleared(k));
              if (isCleared && (currentState.rideHistory?.length ?? 0) > 0) {
                set({ rideHistory: [] });
              }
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
        accountKey: state.accountKey,
        accountEmail: state.accountEmail,
        authProvider: state.authProvider,
        accountAliases: state.accountAliases,
        chatMessages: state.chatMessages,
        chatSessions: state.chatSessions,
        activeChatId: state.activeChatId,
        bookedRide: state.bookedRide,
        rideHistory: state.rideHistory,
        profilePictureUrl: state.profilePictureUrl,
        isCustomAvatar: state.isCustomAvatar,
        privacyLiveLocation: state.privacyLiveLocation,
        privacyCamera: state.privacyCamera,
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

// Automatically persist every mutation under the currently signed-in accountKey
// so switching between Google accounts or refreshing on mobile always loads THAT account's data.
if (typeof window !== "undefined") {
  useAppStore.subscribe((state, prevState) => {
    if (isSwitchingAccount || !state.accountKey) return;
    const changed =
      state.userName !== prevState.userName ||
      state.profilePictureUrl !== prevState.profilePictureUrl ||
      state.isCustomAvatar !== prevState.isCustomAvatar ||
      state.walletBalance !== prevState.walletBalance ||
      state.karmaPoints !== prevState.karmaPoints ||
      state.carbonSavedGrams !== prevState.carbonSavedGrams ||
      state.bookedRide !== prevState.bookedRide ||
      state.rideHistory !== prevState.rideHistory ||
      state.activePass !== prevState.activePass ||
      state.activePasses !== prevState.activePasses ||
      state.activeTickets !== prevState.activeTickets ||
      state.ncmcCard !== prevState.ncmcCard ||
      state.isStudentVerified !== prevState.isStudentVerified ||
      state.studentDetails !== prevState.studentDetails ||
      state.emergencyContacts !== prevState.emergencyContacts ||
      state.chatMessages !== prevState.chatMessages ||
      state.chatSessions !== prevState.chatSessions ||
      state.activeChatId !== prevState.activeChatId;

    if (changed) {
      saveAccountSnapshot(
        getUniqueAccountKeys([
          state.accountKey,
          state.accountEmail,
          ...(state.accountAliases || []),
        ]),
        state
      );
    }
  });
}