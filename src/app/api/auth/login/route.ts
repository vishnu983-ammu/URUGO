import { NextResponse } from "next/server";
import { publicCustomer, readDb } from "@/lib/db";
import { verifyPassword } from "@/lib/hash";
import { createSession } from "@/lib/session";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const identifier = String(body.identifier ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const customer = readDb().customers.find((c) => c.email === identifier || c.phone === identifier.replace(/\s+/g, ""));
  if (!customer || !verifyPassword(password, customer.passwordHash)) {
    return NextResponse.json({ error: "Incorrect phone/email or password" }, { status: 401 });
  }
  if (customer.blocked) return NextResponse.json({ error: "This account is blocked" }, { status: 403 });
  if (customer.emailVerified === false) return NextResponse.json({ error: "Verify your email before signing in." }, { status: 403 });
  await createSession(customer.id, "customer");
  return NextResponse.json({ user: publicCustomer(customer) });
}
