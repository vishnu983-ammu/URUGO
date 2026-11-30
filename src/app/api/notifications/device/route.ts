import { NextResponse } from "next/server";
import { updateDb } from "@/lib/db";
import { requireCustomer } from "@/lib/session";

export async function POST(req: Request) {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const token = String(body?.token ?? "").trim();
  if (token.length < 10 || token.length > 4096) return NextResponse.json({ error: "Device token is not valid" }, { status: 400 });
  await updateDb((db) => {
    const current = db.customers.find((item) => item.id === customer.id);
    if (current) current.fcmToken = token;
  });
  return NextResponse.json({ ok: true });
}
