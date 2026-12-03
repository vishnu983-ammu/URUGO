import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { verifyPassword } from "@/lib/hash";
import { createSession } from "@/lib/session";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const partner = readDb().partners.find((p) => p.email === email);
  if (!partner || !verifyPassword(password, partner.passwordHash)) {
    return NextResponse.json({ error: "Incorrect partner email or password" }, { status: 401 });
  }
  const shop = readDb().vendors.find((vendor) => vendor.id === partner.vendorId);
  if (partner.blacklisted || shop?.blacklisted) {
    return NextResponse.json({ error: "This shop is blacklisted" }, { status: 403 });
  }
  await createSession(partner.id, "partner");
  return NextResponse.json({ ok: true, vendorId: partner.vendorId });
}
