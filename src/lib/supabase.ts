import { createClient } from '@supabase/supabase-js';

// We use a safe fallback URL so the app NEVER hard-crashes the UI.
// If it can't find your real .env keys, it just idles safely.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://pending-setup.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "pending_key";

export const isSupabaseConfigured =
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
  !supabaseUrl.includes("pending-setup.supabase.co") &&
  supabaseAnonKey !== "pending_key";

/**
 * Checks Supabase GoTrue settings to confirm whether the Google provider is enabled
 * before redirecting the user away from the login screen.
 */
export async function checkGoogleOAuthAvailable(): Promise<boolean> {
  if (!isSupabaseConfigured || typeof fetch === "undefined") return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${supabaseUrl.replace(/\/$/, "")}/auth/v1/settings`, {
      headers: { apikey: supabaseAnonKey },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const settings = await res.json();
    return Boolean(settings?.external?.google);
  } catch {
    return false;
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
});