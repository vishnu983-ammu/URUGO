import { NextResponse } from "next/server";
import { publicCustomer, readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { createSession } from "@/lib/session";
import { hashOtp, newOtpCode, otpMatches, OTP_MINUTES, RESEND_SECONDS, sendSignupOtp } from "@/lib/signup";
import { otpProviderDown, sendSupabaseEmailOtp, verifySupabaseEmailOtp } from "@/lib/supabase/auth";
import type { Customer } from "@/lib/types";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const pendingId = String(body.pendingId ?? "");
  const current = readDb().pendingSignups.find((item) => item.id === pendingId);
  if (!current) return NextResponse.json({ error: "Start registration again. This code is no longer active." }, { status: 404 });
  if (body.resend === true) {
    if (Date.parse(current.resendAt) > Date.now()) {
      return NextResponse.json({ error: "Wait a moment before sending another code.", resendAt: current.resendAt }, { status: 429 });
    }
    const code = newOtpCode();
    const now = Date.now();
    const expiresAt = new Date(now + OTP_MINUTES * 60_000).toISOString();
    const resendAt = new Date(now + RESEND_SECONDS * 1000).toISOString();
    const remote = await sendSupabaseEmailOtp(current.email);
    await updateDb((db) => {
      const row = db.pendingSignups.find((item) => item.id === pendingId);
      if (!row) return;
      row.otpHash = hashOtp(pendingId, code);
      row.otpChannel = remote.delivered ? "supabase" : "local";
      row.otpExpiresAt = expiresAt;
      row.resendAt = resendAt;
      row.attempts = 0;
    });
    const mail = remote.delivered ? { delivered: true as const } : await sendSignupOtp(current.email, code);
    const channel = remote.delivered ? "supabase" : mail.delivered ? "smtp" : "dev";
    return NextResponse.json({
      ok: true,
      expiresAt,
      resendAt,
      delivered: channel !== "dev",
      channel,
      ...(channel === "dev" ? { devCode: code } : {}),
    });
  }
  const otp = String(body.otp ?? "").replace(/\D/g, "");
  if (!/^\d{6}$/.test(otp)) return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
  if (Date.parse(current.otpExpiresAt) <= Date.now()) {
    return NextResponse.json({ error: "That code has expired. Send a new one." }, { status: 400 });
  }
  if (current.attempts >= 5) return NextResponse.json({ error: "Too many tries. Send a new code." }, { status: 429 });
  const usingSupabase = current.otpChannel === "supabase" || current.otpHash === "supabase";
  const remote = usingSupabase ? await verifySupabaseEmailOtp(current.email, otp) : { ok: false as const, reason: "" };
  if (usingSupabase && !remote.ok && otpProviderDown(remote.reason)) {
    const code = newOtpCode();
    const now = Date.now();
    const expiresAt = new Date(now + OTP_MINUTES * 60_000).toISOString();
    const resendAt = new Date(now + RESEND_SECONDS * 1000).toISOString();
    await updateDb((db) => {
      const row = db.pendingSignups.find((item) => item.id === pendingId);
      if (!row) return;
      row.otpHash = hashOtp(pendingId, code);
      row.otpChannel = "local";
      row.otpExpiresAt = expiresAt;
      row.resendAt = resendAt;
      row.attempts = 0;
    });
    const mail = await sendSignupOtp(current.email, code);
    return NextResponse.json({
      error: "Email verification is unavailable right now. Use the replacement code.",
      expiresAt,
      resendAt,
      channel: mail.delivered ? "smtp" : "dev",
      ...(mail.delivered ? {} : { devCode: code }),
    }, { status: 503 });
  }
  const matches = remote.ok || otpMatches(pendingId, otp, current.otpHash);
  if (usingSupabase && !remote.ok) {
    await updateDb((db) => {
      const row = db.pendingSignups.find((item) => item.id === pendingId);
      if (row) row.attempts += 1;
    });
    return NextResponse.json({ error: "That code does not match." }, { status: 400 });
  }
  if (!matches) {
    await updateDb((db) => {
      const row = db.pendingSignups.find((item) => item.id === pendingId);
      if (row) row.attempts += 1;
    });
    return NextResponse.json({ error: "That code does not match." }, { status: 400 });
  }
  const db = readDb();
  if (db.customers.some((customer) => customer.email === current.email || customer.phone === current.phone)) {
    return NextResponse.json({ error: "That mobile number or email is already registered." }, { status: 409 });
  }
  const customer: Customer = {
    id: newId(),
    name: current.name,
    phone: current.phone,
    email: current.email,
    dob: current.dob,
    gender: current.gender,
    passwordHash: current.passwordHash,
    interests: current.interests,
    district: current.district,
    address: "",
    emailVerified: true,
    blocked: false,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => {
    store.pendingSignups = store.pendingSignups.filter((item) => item.id !== pendingId);
    store.customers.push(customer);
  });
  await createSession(customer.id, "customer");
  return NextResponse.json({ user: publicCustomer(customer) });
}
