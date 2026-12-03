import { getSupabasePublic } from "./client";

export function otpProviderDown(reason: string) {
  return /rate|disabled|provider|smtp|template|hook|unexpected|timeout|network|fetch|not enabled|email_address_invalid/i.test(reason);
}

export async function sendSupabaseEmailOtp(email: string) {
  const supabase = getSupabasePublic();
  if (!supabase) return { delivered: false as const, reason: "missing_config" };
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (error) return { delivered: false as const, reason: error.code || error.message || "send_failed" };
  return { delivered: true as const, reason: "" };
}

export async function verifySupabaseEmailOtp(email: string, token: string) {
  const supabase = getSupabasePublic();
  if (!supabase) return { ok: false as const, reason: "missing_config" };
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (!error) return { ok: true as const, reason: "" };
  return { ok: false as const, reason: error.code || error.message || "mismatch" };
}
