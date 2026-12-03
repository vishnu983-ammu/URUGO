import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { customerPoints, formatShopCode, loyaltyEnabled } from "@/lib/loyalty";
import { requireCustomer } from "@/lib/session";

export async function GET() {
  const customer = await requireCustomer();
  const db = readDb();
  const enabled = loyaltyEnabled(db.settings);
  if (!customer) return NextResponse.json({ enabled, points: null, history: [] });
  const history = db.loyaltyLedger
    .filter((entry) => entry.customerId === customer.id && entry.entryType !== "transfer_credit")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 20)
    .map((entry) => ({
      id: entry.id,
      points: entry.points,
      createdAt: entry.createdAt,
      note: entry.note || (entry.entryType === "transfer_debit" ? "Transfer" : entry.billAmount ? `Bill ₹${entry.billAmount}` : "Points"),
      shopCode: formatShopCode(db.vendors.find((vendor) => vendor.id === entry.vendorId)?.shopCode),
    }));
  return NextResponse.json({ enabled, points: customerPoints(db.loyaltyLedger, customer.id), history });
}
