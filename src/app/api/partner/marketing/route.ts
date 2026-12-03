import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requirePartner } from "@/lib/session";

export async function GET() {
  const auth = await requirePartner();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  const packages = db.marketingPackages.filter((pkg) => pkg.active);
  const requestedIds = db.marketingInquiries.filter((item) => item.partnerId === auth.partner.id).map((item) => item.packageId);
  return NextResponse.json({ packages, requestedIds });
}

export async function POST(req: Request) {
  const auth = await requirePartner();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const packageId = typeof body?.packageId === "string" ? body.packageId : "";
  let error = "";
  await updateDb((db) => {
    const pkg = db.marketingPackages.find((item) => item.id === packageId && item.active);
    if (!pkg) {
      error = "That package is not available";
      return;
    }
    const already = db.marketingInquiries.some((item) => item.packageId === pkg.id && item.partnerId === auth.partner.id);
    if (already) return;
    db.marketingInquiries.push({
      id: newId(),
      packageId: pkg.id,
      partnerId: auth.partner.id,
      vendorId: auth.vendor.id,
      shopName: auth.vendor.name,
      createdAt: new Date().toISOString(),
    });
  });
  if (error) return NextResponse.json({ error }, { status: 404 });
  return NextResponse.json({ ok: true });
}
