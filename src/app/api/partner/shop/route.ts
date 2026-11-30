import { NextResponse } from "next/server";
import { categoryMode, photoAllowance, photoLimits, productAllowance, productLimits } from "@/lib/catalog";
import { readDb, updateDb } from "@/lib/db";
import { requirePartner } from "@/lib/session";
import type { OpeningHours } from "@/lib/types";

export async function GET() {
  const access = await requirePartner();
  if (!access) return NextResponse.json({ error: "Partner sign-in required" }, { status: 401 });
  const db = readDb();
  const shop = db.vendors.find((item) => item.id === access.vendor.id) ?? access.vendor;
  const category = db.categories.find((item) => item.slug === shop.category);
  const mode = categoryMode(category, shop.category);
  const plan = db.plans.find((p) => p.id === shop.planId) ?? null;
  const photos = photoLimits(db.settings.media, category);
  const products = productLimits(db.settings.media, category);
  return NextResponse.json({
    shop: { ...shop, categoryMode: mode, categoryName: category?.name ?? shop.category },
    plan,
    categoryMode: mode,
    productUsage: { used: shop.products.length, limit: productAllowance(shop.productQuota, db.settings.media, category) },
    productTiers: products.tiers,
    photoLimit: photoAllowance(shop.photoQuota, db.settings.media, category),
    proPhotoLimit: photos.pro,
    media: db.settings.media,
  });
}

export async function PATCH(req: Request) {
  const access = await requirePartner();
  if (!access) return NextResponse.json({ error: "Partner sign-in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const db = readDb();
  const shop = db.vendors.find((item) => item.id === access.vendor.id);
  const category = db.categories.find((item) => item.slug === shop?.category);
  if (body?.name != null && String(body.name).trim().length < 2) {
    return NextResponse.json({ error: "Shop name is required" }, { status: 400 });
  }
  if (body?.lat != null || body?.lng != null) {
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return NextResponse.json({ error: "Map location is not valid" }, { status: 400 });
    }
  }
  if (Array.isArray(body?.gallery) && categoryMode(category, shop?.category) === "service") {
    const limit = photoAllowance(shop?.photoQuota, db.settings.media, category);
    const next = (body.gallery as unknown[]).filter((item) => typeof item === "string" && item);
    if (next.length > limit) {
      return NextResponse.json({ error: "Photo limit reached", code: "photo_limit", limit }, { status: 403 });
    }
  }
  await updateDb((db) => {
    const shop = db.vendors.find((v) => v.id === access.vendor.id);
    if (!shop) return;
    if (body?.name != null) shop.name = String(body.name).trim().slice(0, 80);
    if (body?.description != null) shop.description = String(body.description).slice(0, 800);
    if (body?.address != null) shop.address = String(body.address).slice(0, 200);
    if (body?.phone != null) shop.phone = String(body.phone).replace(/[^\d+]/g, "").slice(0, 20);
    if (body?.phone2 != null) shop.phone2 = String(body.phone2).replace(/[^\d+]/g, "").slice(0, 20);
    if (body?.whatsapp != null) shop.whatsapp = String(body.whatsapp).replace(/\D/g, "").slice(0, 15);
    if (body?.lat != null && body?.lng != null) {
      shop.lat = Number(body.lat);
      shop.lng = Number(body.lng);
    }
    if (body?.logo != null) shop.logo = String(body.logo).slice(0, 500);
    if (body?.area != null) shop.area = String(body.area).slice(0, 80);
    if (typeof body?.manuallyClosed === "boolean") shop.manuallyClosed = body.manuallyClosed;
    if (body?.hours && typeof body.hours === "object") shop.hours = body.hours as OpeningHours;
    if (Array.isArray(body?.gallery)) shop.gallery = (body.gallery as string[]).filter(Boolean);
  });
  return NextResponse.json({ ok: true });
}
