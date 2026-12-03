export function supabaseUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  if (!url) return "";
  if (/localhost|127\.0\.0\.1/i.test(url)) {
    throw new Error("Supabase URL must be the hosted project URL, not localhost.");
  }
  return url;
}

export function supabaseAnonKey() {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
}

export function supabaseServiceKey() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
}
