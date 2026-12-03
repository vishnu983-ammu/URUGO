import { NextResponse } from "next/server";
import { readDb, withCategoryName } from "@/lib/db";
import { loyaltyEnabled } from "@/lib/loyalty";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = readDb();
  const vendor = db.vendors.find((v) => v.id === id);
  if (!vendor || vendor.status !== "approved" || vendor.blacklisted) {
    return NextResponse.json({ error: "Shop not found" }, { status: 404 });
  }
  const reviews = db.reviews.filter((r) => r.vendorId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({ vendor: withCategoryName(db, vendor), reviews, loyaltyPointsEnabled: loyaltyEnabled(db.settings) });
}
