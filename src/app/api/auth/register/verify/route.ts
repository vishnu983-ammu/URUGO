import { NextResponse } from "next/server";
import { publicCustomer, readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { createSession } from "@/lib/session";
import { hashOtp, newOtpCode, otpMatches, OTP_MINUTES, RESEND_SECONDS, sendSignupOtp } from "@/lib/signup";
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
    await updateDb((db) => {
      const row = db.pendingSignups.find((item) => item.id === pendingId);
      if (!row) return;
      row.otpHash = hashOtp(pendingId, code);
      row.otpExpiresAt = expiresAt;
      row.resendAt = resendAt;
      row.attempts = 0;
    });
    const mail = await sendSignupOtp(current.email, code);
    return NextResponse.json({
      ok: true,
      expiresAt,
      resendAt,
      delivered: mail.delivered,
      ...(mail.delivered ? {} : { devCode: code }),
    });
  }
  const otp = String(body.otp ?? "").replace(/\D/g, "");
  if (!/^\d{6}$/.test(otp)) return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
  if (Date.parse(current.otpExpiresAt) <= Date.now()) {
    return NextResponse.json({ error: "That code has expired. Send a new one." }, { status: 400 });
  }
  if (current.attempts >= 5) return NextResponse.json({ error: "Too many tries. Send a new code." }, { status: 429 });
  if (!otpMatches(pendingId, otp, current.otpHash)) {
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
