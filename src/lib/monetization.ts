import { newId } from "./hash";
import { todayInKolkata } from "./pro";
import type { Database, FeatureRule, MonetizationSettings, PaidFeatureKey, Vendor } from "./types";

export const FEATURE_KEYS: PaidFeatureKey[] = ["products", "photos", "offers", "verified_badge", "order_channels"];

export const FEATURE_LABELS: Record<PaidFeatureKey, string> = {
  products: "Product limit",
  photos: "Photo limit",
  offers: "Front-screen offers",
  verified_badge: "Verified badge",
  order_channels: "Order channels",
};

export const FEATURE_BENEFITS: Record<PaidFeatureKey, string[]> = {
  products: ["Trial includes a limited product catalog", "Pro raises the product limit for the paid period"],
  photos: ["Trial includes a limited photo gallery", "Pro allows more photos on the shop page"],
  offers: ["Trial offers stay on the shop page", "Pro can highlight an offer on the home screen"],
  verified_badge: ["Trial listings have no verified tick", "Pro shows the verified tick on the shop name"],
  order_channels: ["Trial receives in-app orders", "Pro also opens WhatsApp orders for the shop"],
};

export const DEFAULT_MONETIZATION: MonetizationSettings = {
  alertDays: [7, 3, 1],
  rules: {
    products: { freeLimit: 5, proLimit: 25, fee: 499, validityDays: 30, benefits: FEATURE_BENEFITS.products.join("\n") },
    photos: { freeLimit: 3, proLimit: 12, fee: 299, validityDays: 30, benefits: FEATURE_BENEFITS.photos.join("\n") },
    offers: { freeLimit: 0, proLimit: 1, fee: 199, validityDays: 30, benefits: FEATURE_BENEFITS.offers.join("\n") },
    verified_badge: { freeLimit: 0, proLimit: 1, fee: 999, validityDays: 365, benefits: FEATURE_BENEFITS.verified_badge.join("\n") },
    order_channels: { freeLimit: 1, proLimit: 2, fee: 299, validityDays: 30, benefits: FEATURE_BENEFITS.order_channels.join("\n") },
  },
  categoryOverrides: [],
};

export function monetizationOf(settings: { monetization?: MonetizationSettings } | undefined) {
  const current = settings?.monetization;
  return {
    alertDays: current?.alertDays?.length ? current.alertDays : [...DEFAULT_MONETIZATION.alertDays],
    rules: {
      products: { ...DEFAULT_MONETIZATION.rules.products, ...current?.rules?.products },
      photos: { ...DEFAULT_MONETIZATION.rules.photos, ...current?.rules?.photos },
      offers: { ...DEFAULT_MONETIZATION.rules.offers, ...current?.rules?.offers },
      verified_badge: { ...DEFAULT_MONETIZATION.rules.verified_badge, ...current?.rules?.verified_badge },
      order_channels: { ...DEFAULT_MONETIZATION.rules.order_channels, ...current?.rules?.order_channels },
    },
    categoryOverrides: current?.categoryOverrides ?? [],
  } satisfies MonetizationSettings;
}

export function ruleFor(settings: MonetizationSettings, feature: PaidFeatureKey, categoryId = "") {
  const base = { ...settings.rules[feature] };
  const override = settings.categoryOverrides.find((item) => item.categoryId === categoryId && item.feature === feature);
  if (!override) return base;
  return {
    freeLimit: positive(override.freeLimit, base.freeLimit),
    proLimit: positive(override.proLimit, base.proLimit),
    fee: positive(override.fee, base.fee),
    validityDays: positive(override.validityDays, base.validityDays),
  } satisfies FeatureRule;
}

export function daysRemaining(expiresAt: string, now = Date.now()) {
  const end = Date.parse(expiresAt);
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, Math.ceil((end - now) / 86_400_000));
}

export function entitlementLive(shop: Vendor, feature: PaidFeatureKey, now = Date.now()) {
  const until = shop.entitlements?.[feature]?.expiresAt;
  return !!until && Date.parse(until) > now;
}

export function applyMonetization(db: Database, now = Date.now()) {
  let changed = false;
  if (!Array.isArray(db.paymentUpgradeRequests)) {
    db.paymentUpgradeRequests = [];
    changed = true;
  }
  if (!Array.isArray(db.expiryAlerts)) {
    db.expiryAlerts = [];
    changed = true;
  }
  if (!Array.isArray(db.expiryEvents)) {
    db.expiryEvents = [];
    changed = true;
  }
  const settings = monetizationOf(db.settings);
  if (!db.settings.monetization) {
    db.settings.monetization = settings;
    changed = true;
  }
  const window = Math.max(...settings.alertDays, 1);
  const today = todayInKolkata(new Date(now));
  for (const shop of db.vendors) {
    const partner = db.partners.find((item) => item.vendorId === shop.id);
    for (const feature of FEATURE_KEYS) {
      const entitlement = shop.entitlements?.[feature];
      if (!entitlement?.expiresAt) continue;
      const left = daysRemaining(entitlement.expiresAt, now);
      if (left <= 0) {
        revertFeature(shop, feature);
        db.expiryEvents.push({ id: newId(), shopId: shop.id, shopName: shop.name, featureKey: feature, expiredAt: new Date(now).toISOString() });
        changed = true;
        continue;
      }
      if (left > window) continue;
      for (const audience of ["partner", "admin"] as const) {
        const alertKey = `${shop.id}:${feature}:${audience}`;
        if (db.expiryAlerts.some((alert) => alert.alertKey === alertKey && alert.date === today)) continue;
        const label = FEATURE_LABELS[feature];
        db.expiryAlerts.push({
          id: newId(),
          alertKey,
          date: today,
          audience,
          shopId: shop.id,
          shopName: shop.name,
          partnerId: partner?.id ?? "",
          featureKey: feature,
          daysRemaining: left,
          message: audience === "partner"
            ? `Your ${label} expires in ${left} day${left === 1 ? "" : "s"}`
            : `Alert: ${shop.name}'s ${label} expires in ${left} day${left === 1 ? "" : "s"}`,
          createdAt: new Date(now).toISOString(),
        });
        changed = true;
      }
    }
  }
  return changed;
}

function revertFeature(shop: Vendor, feature: PaidFeatureKey) {
  if (!shop.entitlements) shop.entitlements = {};
  delete shop.entitlements[feature];
  if (feature === "products") shop.productQuota = 0;
  if (feature === "photos") shop.photoQuota = 0;
  if (feature === "verified_badge") shop.isVerifiedBadge = false;
  if (feature === "order_channels") shop.whatsappOrderEnabled = false;
  if (feature === "offers") {
    for (const offer of shop.offers) {
      if (offer.frontScreen) offer.frontScreen = false;
    }
  }
}

function positive(value: number | undefined, fallback: number) {
  return Number.isFinite(value) && (value as number) >= 0 ? (value as number) : fallback;
}

export function addDays(iso: string, days: number) {
  const start = Date.parse(iso);
  return new Date(start + days * 86_400_000).toISOString();
}
