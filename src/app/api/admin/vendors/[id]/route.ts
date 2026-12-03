import { NextResponse } from "next/server";
import { photoAllowance, productAllowance } from "@/lib/catalog";
import { readDb, updateDb, withCategoryName } from "@/lib/db";
import { requireAdmin, requireSuperAdmin } from "@/lib/session";
import { todayInKolkata } from "@/lib/pro";
import type { VendorStatus } from "@/lib/types";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const db = readDb();
  const vendor = db.vendors.find((item) => item.id === id);
  if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const category = db.categories.find((item) => item.slug === vendor.category);
  const partner = db.partners.find((item) => item.vendorId === vendor.id);
  return NextResponse.json({
    vendor: withCategoryName(db, vendor),
    partner: partner ? { id: partner.id, name: partner.name, email: partner.email, phone: partner.phone } : null,
    reviews: db.reviews.filter((item) => item.vendorId === vendor.id),
    plan: db.plans.find((item) => item.id === vendor.planId) ?? null,
    photoLimit: photoAllowance(vendor.photoQuota, db.settings.media, category),
    productLimit: productAllowance(vendor.productQuota, db.settings.media, category),
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const status = body?.status as VendorStatus | undefined;
  if (status && !["approved", "rejected", "pending"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }
  const planType = body?.plan_type ?? body?.planType;
  const until = String(body?.verified_until ?? body?.verifiedUntil ?? "").slice(0, 10);
  if (planType === "pro" && (!/^\d{4}-\d{2}-\d{2}$/.test(until) || until < todayInKolkata())) {
    return NextResponse.json({ error: "A Pro tick needs an end date that is today or later" }, { status: 400 });
  }
  if (body?.verified === true && planType !== "pro") {
    return NextResponse.json({ error: "The verified tick is only granted with a paid Pro plan" }, { status: 400 });
  }
  const badge = body?.is_verified_badge ?? body?.isVerifiedBadge;
  if (typeof badge === "boolean" && !(await requireSuperAdmin())) {
    return NextResponse.json({ error: "Only the Super Admin can change the verified tick." }, { status: 403 });
  }
  let found = false;
  await updateDb((db) => {
    const v = db.vendors.find((x) => x.id === id);
    if (v) {
      if (status) v.status = status;
      if (planType === "pro") {
        v.planType = "pro";
        v.verified = true;
        v.verifiedUntil = until;
      }
      if (planType === "free" || body?.verified === false) {
        v.planType = "free";
        v.verified = false;
        v.verifiedUntil = "";
      }
      if (typeof badge === "boolean") v.isVerifiedBadge = badge;
      const priority = body?.listing_priority ?? body?.listingPriority;
      if (priority != null && priority !== "") {
        const rank = Math.round(Number(priority));
        if (Number.isFinite(rank)) v.listingPriority = Math.max(0, Math.min(99, rank));
      }
      if (typeof body?.blacklisted === "boolean") {
        v.blacklisted = body.blacklisted;
        for (const partner of db.partners.filter((item) => item.vendorId === v.id)) partner.blacklisted = body.blacklisted;
        if (body.blacklisted) {
          const ids = new Set(db.partners.filter((item) => item.vendorId === v.id).map((item) => item.id));
          db.sessions = db.sessions.filter((session) => !ids.has(session.userId));
        }
      }
      const whatsappOrders = body?.whatsapp_order_enabled ?? body?.whatsappOrderEnabled;
      const inAppOrders = body?.in_app_order_enabled ?? body?.inAppOrderEnabled;
      if (typeof whatsappOrders === "boolean") v.whatsappOrderEnabled = whatsappOrders;
      if (typeof inAppOrders === "boolean") v.inAppOrderEnabled = inAppOrders;
      if (body?.name != null) v.name = String(body.name).trim().slice(0, 120);
      if (body?.phone != null) v.phone = String(body.phone).slice(0, 20);
      if (body?.address != null) v.address = String(body.address).slice(0, 200);
      if (body?.description != null) v.description = String(body.description).slice(0, 800);
      if (body?.shopCode) v.shopCode = String(body.shopCode).replace(/\D/g, "").padStart(3, "0").slice(0, 6);
      if (body?.planId) v.planId = String(body.planId);
      if (body?.product_quota != null || body?.productQuota != null) {
        const quota = Number(body.product_quota ?? body.productQuota);
        if (Number.isFinite(quota) && quota >= 0) v.productQuota = quota;
      }
      if (body?.photo_quota != null || body?.photoQuota != null) {
        const quota = Number(body.photo_quota ?? body.photoQuota);
        if (Number.isFinite(quota) && quota >= 0) v.photoQuota = quota;
      }
      found = true;
    }
  });
  if (!found) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
