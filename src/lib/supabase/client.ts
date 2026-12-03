import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseAnonKey, supabaseServiceKey, supabaseUrl } from "./env";

let browserClient: SupabaseClient | null = null;
let publicServerClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

function requirePublicConfig() {
  const url = supabaseUrl();
  const key = supabaseAnonKey();
  if (!url || !key) throw new Error("Supabase URL and publishable key are required.");
  return { url, key };
}

/** One browser client for Auth and public storage URLs. */
export function getSupabaseBrowser() {
  if (typeof window === "undefined") throw new Error("The browser Supabase client can only be used in the browser.");
  if (browserClient) return browserClient;
  const { url, key } = requirePublicConfig();
  browserClient = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return browserClient;
}

/** One server client using the publishable key. Used for Email OTP. */
export function getSupabasePublic() {
  if (publicServerClient) return publicServerClient;
  const url = supabaseUrl();
  const key = supabaseAnonKey();
  if (!url || !key) return null;
  publicServerClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return publicServerClient;
}

/** One server client using the service role. Null until that key is set. */
export function getSupabaseAdmin() {
  if (adminClient) return adminClient;
  const url = supabaseUrl();
  const key = supabaseServiceKey();
  if (!url || !key) return null;
  adminClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return adminClient;
}
