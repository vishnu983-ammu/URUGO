import { NextResponse } from "next/server";
import { categoryMode, photoAllowance, photoLimits, productAllowance, productLimits } from "@/lib/catalog";
import { deliverySettingsOf } from "@/lib/delivery";
import { readDb, updateDb } from "@/lib/db";
import { FEATURE_BENEFITS, FEATURE_KEYS, FEATURE_LABELS, entitlementLive, monetizationOf, ruleFor } from "@/lib/monetization";
import { formatShopCode, partnerPoints } from "@/lib/loyalty";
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
  const settings = monetizationOf(db.settings);
  const categoryId = category?.id ?? "";
  return NextResponse.json({
    shop: { ...shop, categoryMode: mode, categoryName: category?.name ?? shop.category, shopCode: formatShopCode(shop.shopCode) },
    loyaltyPoints: partnerPoints(db.loyaltyLedger, shop.id),
    plan,
    categoryMode: mode,
    productUsage: { used: shop.products.length, limit: productAllowance(shop.productQuota, db.settings.media, category) },
    productTiers: products.tiers,
    photoLimit: photoAllowance(shop.photoQuota, db.settings.media, category),
    proPhotoLimit: photos.pro,
    media: db.settings.media,
    monetization: {
      labels: FEATURE_LABELS,
      rules: Object.fromEntries(FEATURE_KEYS.map((key) => [key, ruleFor(settings, key, categoryId)])),
      benefits: FEATURE_BENEFITS,
      live: Object.fromEntries(FEATURE_KEYS.map((key) => [key, entitlementLive(shop, key)])),
    },
    rejectedUpgrades: db.paymentUpgradeRequests.filter((item) => item.shopId === shop.id && item.status === "rejected").sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3),
    pendingUpgrades: db.paymentUpgradeRequests.filter((item) => item.shopId === shop.id && item.status === "pending"),
    alerts: db.expiryAlerts.filter((alert) => alert.audience === "partner" && alert.shopId === shop.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8),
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
    const delivery = readDelivery(body, shop);
    if (delivery) {
      shop.hasDelivery = delivery.hasDelivery;
      shop.maxDeliveryKm = delivery.maxDeliveryKm;
      shop.freeDeliveryKm = delivery.freeDeliveryKm;
      shop.isPaidDeliveryEnabled = delivery.isPaidDeliveryEnabled;
      shop.paidDeliveryBaseFee = delivery.paidDeliveryBaseFee;
      shop.perKmCharge = delivery.perKmCharge;
    }
  });
  return NextResponse.json({ ok: true });
}

function readDelivery(body: Record<string, unknown> | null, shop: { hasDelivery?: boolean; maxDeliveryKm?: number; freeDeliveryKm?: number; isPaidDeliveryEnabled?: boolean; paidDeliveryBaseFee?: number; perKmCharge?: number }) {
  if (!body) return null;
  const touched = ["has_delivery", "hasDelivery", "max_delivery_km", "maxDeliveryKm", "free_delivery_km", "freeDeliveryKm", "is_paid_delivery_enabled", "isPaidDeliveryEnabled", "paid_delivery_base_fee", "paidDeliveryBaseFee", "per_km_charge", "perKmCharge"].some((key) => key in body);
  if (!touched) return null;
  const current = deliverySettingsOf(shop);
  const hasDelivery = booleanField(body, "has_delivery", "hasDelivery", current.hasDelivery);
  const maxDeliveryKm = numberField(body, "max_delivery_km", "maxDeliveryKm", current.maxDeliveryKm);
  const freeDeliveryKm = numberField(body, "free_delivery_km", "freeDeliveryKm", current.freeDeliveryKm);
  return deliverySettingsOf({
    hasDelivery,
    maxDeliveryKm,
    freeDeliveryKm: Math.min(freeDeliveryKm, maxDeliveryKm),
    isPaidDeliveryEnabled: booleanField(body, "is_paid_delivery_enabled", "isPaidDeliveryEnabled", current.isPaidDeliveryEnabled),
    paidDeliveryBaseFee: numberField(body, "paid_delivery_base_fee", "paidDeliveryBaseFee", current.paidDeliveryBaseFee),
    perKmCharge: numberField(body, "per_km_charge", "perKmCharge", current.perKmCharge),
  });
}

function booleanField(body: Record<string, unknown>, snake: string, camel: string, fallback: boolean) {
  const value = body[snake] ?? body[camel];
  return typeof value === "boolean" ? value : fallback;
}

function numberField(body: Record<string, unknown>, snake: string, camel: string, fallback: number) {
  const value = body[snake] ?? body[camel];
  return value == null || value === "" ? fallback : Number(value);
}
