import { NextResponse } from "next/server";
import { ageFromDob } from "@/lib/age";
import { publicCustomer, readDb, updateDb } from "@/lib/db";
import { hashPassword, newId } from "@/lib/hash";
import { createSession } from "@/lib/session";
import type { Gender } from "@/lib/types";

const GENDERS: Gender[] = ["female", "male", "other", "unspecified"];

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const name = String(body.name ?? "").trim();
  const phone = String(body.phone ?? "").replace(/\s+/g, "");
  const email = String(body.email ?? "").trim().toLowerCase();
  const dob = String(body.dob ?? "");
  const gender = body.gender as Gender;
  const password = String(body.password ?? "");
  const db = readDb();
  const slugs = new Set(db.categories.filter((c) => c.active).map((c) => c.slug));
  const interests = Array.isArray(body.interests) ? (body.interests as string[]).filter((s) => slugs.has(s)) : [];
  if (name.length < 2) return NextResponse.json({ error: "Enter your full name" }, { status: 400 });
  if (!/^[6-9]\d{9}$/.test(phone)) return NextResponse.json({ error: "Enter a valid 10-digit Indian mobile number" }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email" }, { status: 400 });
  if (!GENDERS.includes(gender)) return NextResponse.json({ error: "Select gender" }, { status: 400 });
  const age = ageFromDob(dob);
  if (age < 13 || age > 120) return NextResponse.json({ error: "Enter a valid date of birth (age 13+)" }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
  if (db.customers.some((c) => c.phone === phone || c.email === email)) {
    return NextResponse.json({ error: "Phone or email already registered" }, { status: 409 });
  }
  const customer = {
    id: newId(),
    name,
    phone,
    email,
    dob,
    gender,
    passwordHash: hashPassword(password),
    interests,
    district: String(body.district ?? "").trim(),
    address: String(body.address ?? "").trim(),
    blocked: false,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => {
    store.customers.push(customer);
  });
  await createSession(customer.id, "customer");
  return NextResponse.json({ user: publicCustomer(customer) });
}
