import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { FEATURE_KEYS, FEATURE_LABELS, monetizationOf, ruleFor } from "@/lib/monetization";
import { requireAdmin } from "@/lib/session";
import type { FeatureRule, PaidFeatureKey } from "@/lib/types";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  const settings = monetizationOf(db.settings);
  return NextResponse.json({
    settings,
    media: db.settings.media,
    labels: FEATURE_LABELS,
    requests: [...db.paymentUpgradeRequests].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    alerts: db.expiryAlerts.filter((alert) => alert.audience === "admin").sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 30),
    events: [...db.expiryEvents].sort((a, b) => b.expiredAt.localeCompare(a.expiredAt)).slice(0, 20),
    categories: db.categories.map((item) => ({ id: item.id, name: item.name })),
  });
}

export async function PUT(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const current = monetizationOf(readDb().settings);
  const rules = { ...current.rules };
  for (const key of FEATURE_KEYS) {
    const raw = body?.rules?.[key] as Partial<FeatureRule> | undefined;
    if (!raw) continue;
    rules[key] = cleanRule(raw, rules[key]);
  }
  const alertDays: number[] = Array.isArray(body?.alert_days)
    ? body.alert_days.map(Number).filter((day: number) => Number.isFinite(day) && day >= 1 && day <= 90)
    : String(body?.alert_days ?? "").split(",").map((part) => Number(part.trim())).filter((day) => Number.isFinite(day) && day >= 1 && day <= 90);
  const overrides = Array.isArray(body?.category_overrides) ? body.category_overrides : current.categoryOverrides;
  const qr = body?.payment_qr_url != null ? String(body.payment_qr_url) : undefined;
  const note = body?.payment_note != null ? String(body.payment_note).slice(0, 400) : undefined;
  const upi = body?.payment_upi != null ? String(body.payment_upi).trim().slice(0, 80) : undefined;
  if (qr && qr.length > 1_800_000) return NextResponse.json({ error: "QR image is too large" }, { status: 400 });
  await updateDb((db) => {
    db.settings.monetization = {
      alertDays: alertDays.length ? [...new Set(alertDays)].sort((a, b) => b - a) : current.alertDays,
      rules,
      categoryOverrides: overrides.filter((item: { categoryId?: string; feature?: string }) => item.categoryId && FEATURE_KEYS.includes(item.feature as PaidFeatureKey)).map((item: { categoryId: string; feature: PaidFeatureKey; freeLimit?: number; proLimit?: number; fee?: number; validityDays?: number }) => ({
        categoryId: String(item.categoryId),
        feature: item.feature,
        freeLimit: numberOr(item.freeLimit),
        proLimit: numberOr(item.proLimit),
        fee: numberOr(item.fee),
        validityDays: numberOr(item.validityDays),
      })),
    };
    db.settings.media.freeProductLimit = rules.products.freeLimit || db.settings.media.freeProductLimit;
    db.settings.media.proProductTiers = [rules.products.proLimit, ...db.settings.media.proProductTiers.filter((tier) => tier > rules.products.proLimit)];
    db.settings.media.freePhotoLimit = rules.photos.freeLimit || db.settings.media.freePhotoLimit;
    db.settings.media.proPhotoLimit = Math.max(rules.photos.proLimit, rules.photos.freeLimit);
    if (qr != null) db.settings.media.paymentQrUrl = qr;
    if (note != null) db.settings.media.paymentNote = note;
    if (upi != null) db.settings.media.paymentUpi = upi;
  });
  return NextResponse.json({ ok: true, settings: monetizationOf(readDb().settings) });
}

function cleanRule(raw: Partial<FeatureRule>, base: FeatureRule): FeatureRule {
  const freeLimit = Number(raw.freeLimit);
  const proLimit = Number(raw.proLimit);
  const fee = Number(raw.fee);
  const validityDays = Number(raw.validityDays);
  return {
    freeLimit: Number.isFinite(freeLimit) && freeLimit >= 0 ? freeLimit : base.freeLimit,
    proLimit: Number.isFinite(proLimit) && proLimit >= 0 ? proLimit : base.proLimit,
    fee: Number.isFinite(fee) && fee >= 0 ? fee : base.fee,
    validityDays: Number.isFinite(validityDays) && validityDays >= 1 ? validityDays : base.validityDays,
    benefits: typeof raw.benefits === "string" ? raw.benefits.slice(0, 500) : base.benefits,
  };
}

function numberOr(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

export function quote(feature: PaidFeatureKey, categoryId: string) {
  return ruleFor(monetizationOf(readDb().settings), feature, categoryId);
}
