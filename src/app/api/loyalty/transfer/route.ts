import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { customerPoints, findShopByCode, formatShopCode, loyaltyEnabled } from "@/lib/loyalty";
import { requireCustomer } from "@/lib/session";

function samePerson(left?: string, right?: string) {
  const a = (left || "").trim().toLowerCase();
  const b = (right || "").trim().toLowerCase();
  return Boolean(a && b && a === b);
}

export async function POST(req: Request) {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const amount = Number(body?.points);
  const code = String(body?.shopCode ?? "");
  if (!Number.isInteger(amount) || amount < 1) return NextResponse.json({ error: "Enter a whole number of points" }, { status: 400 });
  let error = "";
  let balance = 0;
  let shopName = "";
  await updateDb((db) => {
    if (!loyaltyEnabled(db.settings)) {
      error = "Loyalty points are turned off";
      return;
    }
    const shop = findShopByCode(db.vendors, code);
    if (!shop) {
      error = "No shop uses that code";
      return;
    }
    const partner = db.partners.find((item) => item.vendorId === shop.id);
    const phone = (value?: string) => (value || "").replace(/\D/g, "");
    if (partner && (samePerson(partner.email, customer.email) || (phone(partner.phone) && phone(partner.phone) === phone(customer.phone)))) {
      error = "You can't transfer points to your own shop";
      return;
    }
    balance = customerPoints(db.loyaltyLedger, customer.id);
    if (amount > balance) {
      error = "You don't have that many points";
      return;
    }
    const now = new Date().toISOString();
    const ref = newId();
    shopName = shop.name;
    db.loyaltyLedger.push({
      id: newId(),
      customerId: customer.id,
      claimId: ref,
      vendorId: shop.id,
      points: -amount,
      billAmount: 0,
      createdAt: now,
      entryType: "transfer_debit",
      partnerId: partner?.id,
      note: `Transferred to ${shop.name} (${formatShopCode(shop.shopCode)})`,
    });
    db.loyaltyLedger.push({
      id: newId(),
      customerId: customer.id,
      claimId: ref,
      vendorId: shop.id,
      points: amount,
      billAmount: 0,
      createdAt: now,
      entryType: "transfer_credit",
      partnerId: partner?.id,
      note: `Received from ${customer.name}`,
    });
    balance -= amount;
  });
  if (error) return NextResponse.json({ error }, { status: error === "You don't have that many points" ? 400 : error === "No shop uses that code" ? 404 : 403 });
  return NextResponse.json({ ok: true, points: balance, shopName });
}
