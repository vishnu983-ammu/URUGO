import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { FEATURE_KEYS, addDays, monetizationOf, ruleFor } from "@/lib/monetization";
import { requirePartner } from "@/lib/session";
import type { PaidFeatureKey } from "@/lib/types";

export async function POST(req: Request) {
  const access = await requirePartner();
  if (!access) return NextResponse.json({ error: "Partner sign-in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const feature = String(body?.feature_key ?? body?.featureKey ?? "") as PaidFeatureKey;
  if (!FEATURE_KEYS.includes(feature)) return NextResponse.json({ error: "Choose a feature to upgrade" }, { status: 400 });
  const transactionId = String(body?.transaction_id ?? body?.transactionId ?? "").trim();
  const receipt = String(body?.receipt_url ?? body?.receiptUrl ?? "").trim();
  if (transactionId && transactionId.length < 4) return NextResponse.json({ error: "Enter the full transaction ID" }, { status: 400 });
  if (!receipt && transactionId.length < 4) return NextResponse.json({ error: "Upload a receipt or enter the transaction ID" }, { status: 400 });
  if (receipt.length > 1_800_000) return NextResponse.json({ error: "Receipt image is too large" }, { status: 400 });
  const db = readDb();
  if (db.paymentUpgradeRequests.some((item) => item.shopId === access.vendor.id && item.featureKey === feature && item.status === "pending")) {
    return NextResponse.json({ error: "This upgrade is already waiting for admin verification" }, { status: 409 });
  }
  const category = db.categories.find((item) => item.slug === access.vendor.category);
  const rule = ruleFor(monetizationOf(db.settings), feature, category?.id ?? "");
  const requested = Number(body?.requested_quota ?? body?.requestedQuota ?? rule.proLimit);
  const request = {
    id: newId(),
    partnerId: access.partner.id,
    shopId: access.vendor.id,
    shopName: access.vendor.name,
    featureKey: feature,
    amount: rule.fee,
    transactionId,
    receiptUrl: receipt,
    requestedQuota: feature === "products" || feature === "photos" ? requested : undefined,
    status: "pending" as const,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => {
    store.paymentUpgradeRequests.push(request);
  });
  return NextResponse.json({ request });
}

export async function PATCH(req: Request) {
  const { requireAdmin } = await import("@/lib/session");
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? "");
  const decision = body?.status === "approved" || body?.status === "rejected" ? body.status : "";
  if (!decision) return NextResponse.json({ error: "Choose approve or reject" }, { status: 400 });
  const existing = readDb().paymentUpgradeRequests.find((item) => item.id === id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.status !== "pending") return NextResponse.json({ error: "This request is already decided" }, { status: 409 });
  const approvedAt = new Date().toISOString();
  await updateDb((db) => {
    const request = db.paymentUpgradeRequests.find((item) => item.id === id);
    const shop = db.vendors.find((item) => item.id === request?.shopId);
    if (!request || !shop) return;
    request.status = decision;
    if (decision === "rejected") {
      request.reason = String(body?.reason ?? "").trim().slice(0, 240);
      return;
    }
    const category = db.categories.find((item) => item.slug === shop.category);
    const rule = ruleFor(monetizationOf(db.settings), request.featureKey, category?.id ?? "");
    const quota = request.requestedQuota || rule.proLimit;
    request.approvedAt = approvedAt;
    request.expiresAt = addDays(approvedAt, rule.validityDays);
    shop.entitlements = { ...shop.entitlements, [request.featureKey]: { expiresAt: request.expiresAt, quota } };
    if (request.featureKey === "products") shop.productQuota = quota;
    if (request.featureKey === "photos") shop.photoQuota = quota;
    if (request.featureKey === "verified_badge") shop.isVerifiedBadge = true;
    if (request.featureKey === "order_channels") {
      shop.inAppOrderEnabled = true;
      shop.whatsappOrderEnabled = true;
    }
  });
  return NextResponse.json({ ok: true });
}
