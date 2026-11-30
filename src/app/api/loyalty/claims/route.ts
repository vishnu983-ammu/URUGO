import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { pointsForBill } from "@/lib/loyalty";
import { requireCustomer } from "@/lib/session";

export async function GET() {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const db = readDb();
  const claims = db.loyaltyClaims.filter((c) => c.customerId === customer.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const points = db.loyaltyLedger.filter((e) => e.customerId === customer.id).reduce((sum, e) => sum + e.points, 0);
  return NextResponse.json({ claims, points, rule: db.settings.pointsPerRupees });
}

export async function POST(req: Request) {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const shopCode = String(body?.shopCode ?? "").trim();
  const billAmount = Number(body?.billAmount);
  const clientRequestId = String(body?.clientRequestId ?? "").trim();
  if (!/^\d{3,6}$/.test(shopCode)) return NextResponse.json({ error: "Enter the shop code from the counter" }, { status: 400 });
  if (!Number.isFinite(billAmount) || billAmount <= 0 || billAmount > 1000000) {
    return NextResponse.json({ error: "Enter a valid bill amount" }, { status: 400 });
  }
  if (clientRequestId.length < 8) return NextResponse.json({ error: "Missing claim reference" }, { status: 400 });
  const db = readDb();
  if (db.loyaltyClaims.some((c) => c.clientRequestId === clientRequestId)) {
    return NextResponse.json({ error: "This claim was already submitted" }, { status: 409 });
  }
  const shop = db.vendors.find((v) => v.shopCode === shopCode && v.status === "approved");
  if (!shop) return NextResponse.json({ error: "No participating shop uses that code" }, { status: 404 });
  const recent = db.loyaltyClaims.find((c) => {
    if (c.customerId !== customer.id || c.vendorId !== shop.id || c.billAmount !== billAmount) return false;
    return Date.now() - Date.parse(c.createdAt) < 10 * 60 * 1000;
  });
  if (recent) return NextResponse.json({ error: "A matching claim was submitted in the last 10 minutes" }, { status: 409 });
  const points = pointsForBill(billAmount, db.settings.pointsPerRupees);
  const claim = {
    id: newId(),
    customerId: customer.id,
    vendorId: shop.id,
    shopCode,
    billAmount,
    points,
    clientRequestId,
    status: "pending" as const,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => {
    store.loyaltyClaims.unshift(claim);
  });
  return NextResponse.json({ claim, message: "Submitted for admin verification. Points are not added until approval." });
}
