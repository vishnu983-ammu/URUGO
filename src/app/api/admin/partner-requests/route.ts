import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { hashPassword, newId } from "@/lib/hash";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({
    requests: db.partnerRequests,
    partners: db.partners.map(({ passwordHash: _hidden, ...partner }) => {
      const shop = db.vendors.find((vendor) => vendor.id === partner.vendorId);
      return { ...partner, shopName: shop?.name ?? "", isVerifiedBadge: shop?.isVerifiedBadge === true, blacklisted: partner.blacklisted === true || shop?.blacklisted === true };
    }),
  });
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? "");
  const action = String(body?.action ?? "");
  const db = readDb();
  const request = db.partnerRequests.find((item) => item.id === id);
  if (!request || request.status !== "pending") return NextResponse.json({ error: "Request not pending" }, { status: 404 });
  if (action === "reject") {
    await updateDb((store) => {
      const current = store.partnerRequests.find((item) => item.id === id);
      if (current) current.status = "rejected";
    });
    return NextResponse.json({ ok: true });
  }
  if (action !== "approve") return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
    return NextResponse.json({ error: "Set a partner email and a password of at least 6 characters" }, { status: 400 });
  }
  if (db.partners.some((p) => p.email === email) || db.customers.some((c) => c.email === email)) {
    return NextResponse.json({ error: "Email already used" }, { status: 409 });
  }
  const nextCode = String(db.vendors.reduce((max, v) => Math.max(max, Number(v.shopCode) || 0), 0) + 1).padStart(3, "0");
  const vendorId = newId();
  const partnerId = newId();
  await updateDb((store) => {
    store.vendors.push({
      id: vendorId,
      name: request.businessName,
      category: request.category,
      description: `${request.businessName}, ${request.area}`,
      address: request.address,
      area: request.area,
      district: "Alappuzha",
      lat: 9.6849,
      lng: 76.3375,
      phone: request.phone,
      whatsapp: request.phone.replace(/\D/g, "").length >= 10 ? `91${request.phone.replace(/\D/g, "").slice(-10)}` : request.phone,
      gallery: [],
      products: [],
      offers: [],
      status: "approved",
      verified: false,
      isVerifiedBadge: false,
      shopCode: nextCode,
      ownerName: request.ownerName,
      planId: "plan-free",
      manuallyClosed: false,
      ratingAvg: 0,
      ratingCount: 0,
      createdAt: new Date().toISOString(),
    });
    store.partners.push({
      id: partnerId,
      vendorId,
      name: request.ownerName,
      email,
      phone: request.phone,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    });
    const current = store.partnerRequests.find((item) => item.id === id);
    if (current) current.status = "approved";
  });
  return NextResponse.json({ ok: true, email, shopCode: nextCode, passwordIssued: true });
}
