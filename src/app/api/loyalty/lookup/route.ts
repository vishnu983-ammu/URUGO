import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { findShopByCode, formatShopCode, loyaltyEnabled } from "@/lib/loyalty";
import { requireCustomer } from "@/lib/session";

export async function GET(req: Request) {
  if (!(await requireCustomer())) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const db = readDb();
  if (!loyaltyEnabled(db.settings)) return NextResponse.json({ error: "Loyalty points are turned off" }, { status: 403 });
  const code = new URL(req.url).searchParams.get("code") || "";
  const shop = findShopByCode(db.vendors, code);
  if (!shop) return NextResponse.json({ error: "No shop uses that code" }, { status: 404 });
  return NextResponse.json({ shop: { id: shop.id, name: shop.name, shopCode: formatShopCode(shop.shopCode) } });
}
