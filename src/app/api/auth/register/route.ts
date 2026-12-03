import { NextResponse } from "next/server";
import { ageFromDob } from "@/lib/age";
import { readDb, updateDb } from "@/lib/db";
import { hashPassword, newId } from "@/lib/hash";
import { allowedInterests, hashOtp, newOtpCode, OTP_MINUTES, RESEND_SECONDS, sendSignupOtp, signupFields } from "@/lib/signup";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const fields = signupFields(body);
  if ("error" in fields) return NextResponse.json({ error: fields.error }, { status: 400 });
  const age = ageFromDob(fields.dob);
  if (age < 13 || age > 120) return NextResponse.json({ error: "Enter a valid date of birth. You need to be 13 or older." }, { status: 400 });
  const db = readDb();
  if (db.customers.some((customer) => customer.phone === fields.phone || customer.email === fields.email)) {
    return NextResponse.json({ error: "That mobile number or email is already registered." }, { status: 409 });
  }
  const slugs = new Set(db.categories.filter((category) => category.active).map((category) => category.slug));
  const interests = allowedInterests(body.interests, slugs);
  const id = newId();
  const code = newOtpCode();
  const now = Date.now();
  const pending = {
    id,
    name: fields.name,
    phone: fields.phone,
    email: fields.email,
    dob: fields.dob,
    gender: fields.gender,
    passwordHash: hashPassword(fields.password),
    interests,
    district: fields.district,
    otpHash: hashOtp(id, code),
    otpExpiresAt: new Date(now + OTP_MINUTES * 60_000).toISOString(),
    resendAt: new Date(now + RESEND_SECONDS * 1000).toISOString(),
    attempts: 0,
    createdAt: new Date(now).toISOString(),
  };
  await updateDb((store) => {
    store.pendingSignups = store.pendingSignups.filter((item) => item.email !== fields.email && item.phone !== fields.phone && Date.parse(item.otpExpiresAt) > now);
    store.pendingSignups.push(pending);
  });
  const mail = await sendSignupOtp(fields.email, code);
  return NextResponse.json({
    pendingId: id,
    email: fields.email,
    expiresAt: pending.otpExpiresAt,
    resendAt: pending.resendAt,
    delivered: mail.delivered,
    ...(mail.delivered ? {} : { devCode: code }),
  });
}
