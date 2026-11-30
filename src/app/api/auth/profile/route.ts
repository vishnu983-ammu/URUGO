import { NextResponse } from "next/server";
import { publicCustomer, updateDb } from "@/lib/db";
import { requireCustomer } from "@/lib/session";

export async function PATCH(req: Request) {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? customer.name).trim();
  const phone = String(body?.phone ?? customer.phone).replace(/\s+/g, "");
  if (name.length < 2) return NextResponse.json({ error: "Enter your name" }, { status: 400 });
  if (!/^[6-9]\d{9}$/.test(phone)) return NextResponse.json({ error: "Enter a valid mobile number" }, { status: 400 });
  let updated = customer;
  let error = "";
  await updateDb((db) => {
    if (db.customers.some((c) => c.id !== customer.id && c.phone === phone)) {
      error = "That phone is already used";
      return;
    }
    const current = db.customers.find((c) => c.id === customer.id);
    if (!current) return;
    current.name = name;
    current.phone = phone;
    updated = current;
  });
  if (error) return NextResponse.json({ error }, { status: 409 });
  return NextResponse.json({ user: publicCustomer(updated) });
}
