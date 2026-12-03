import type { BuySellCategory, BuySellListing, BuySellSettings, Database } from "./types";

export const BUY_SELL_CATEGORIES = ["vehicles", "phones", "appliances", "computers", "other"] as const;
export const TRIAL_COOLDOWN_MONTHS = 6;

export const BUY_SELL_LABELS: Record<BuySellCategory, string> = {
  vehicles: "Vehicles",
  phones: "Mobile Phones",
  appliances: "Appliances",
  computers: "Computer Items",
  other: "Other",
};

const PROPERTY_WORDS = /\b(plots?|lands?|cents?|houses?|villas?|flats?|apartments?|propert(?:y|ies)|real[\s-]?estate)\b/i;

export function buySellSettings(settings: Database["settings"] | undefined): BuySellSettings {
  const trial = Math.round(Number(settings?.buySell?.freeTrialDays ?? 10));
  const paidDays = Math.round(Number(settings?.buySell?.paidDurationDays ?? 30));
  return {
    enabled: settings?.buySell?.enabled !== false,
    freeTrialDays: Math.min(10, Math.max(1, Number.isFinite(trial) ? trial : 10)),
    paidFee: Math.max(0, Math.round(Number(settings?.buySell?.paidFee ?? 199))),
    paidDurationDays: Math.min(365, Math.max(1, Number.isFinite(paidDays) ? paidDays : 30)),
  };
}

export function looksLikeProperty(text: string) {
  return PROPERTY_WORDS.test(text);
}

export function listingLive(listing: BuySellListing, now = Date.now()) {
  if (listing.status !== "active" || !listing.expiresAt) return false;
  return Date.parse(listing.expiresAt) > now;
}

export function expireListings(listings: BuySellListing[], now = Date.now()) {
  let changed = false;
  for (const listing of listings) {
    if (listing.status === "active" && listing.expiresAt && Date.parse(listing.expiresAt) <= now) {
      listing.status = "expired";
      changed = true;
    }
  }
  return changed;
}

export function addMonths(iso: string, months: number) {
  const date = new Date(iso);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString();
}

export function lastFreeAdAt(listings: BuySellListing[], ownerId: string) {
  const used = listings.filter((item) => item.ownerId === ownerId && item.freeUsedAt && item.status !== "rejected");
  if (used.length === 0) return "";
  return used.map((item) => item.freeUsedAt ?? "").sort().at(-1) ?? "";
}

export function trialEligibility(listings: BuySellListing[], ownerId: string, now = Date.now()) {
  const last = lastFreeAdAt(listings, ownerId);
  if (!last) return { eligible: true, lastFreeAdAt: "", nextFreeAt: "", daysLeft: 0 };
  const nextFreeAt = addMonths(last, TRIAL_COOLDOWN_MONTHS);
  const remaining = Date.parse(nextFreeAt) - now;
  if (remaining <= 0) return { eligible: true, lastFreeAdAt: last, nextFreeAt, daysLeft: 0 };
  return { eligible: false, lastFreeAdAt: last, nextFreeAt, daysLeft: Math.ceil(remaining / 86_400_000) };
}

export function statusLabel(listing: Pick<BuySellListing, "status" | "plan">) {
  if (listing.status === "pending") return "Pending Verification";
  if (listing.status === "expired") return "Expired";
  if (listing.status === "rejected") return "Rejected";
  return listing.plan === "paid" ? "Active Paid" : "Active Trial";
}

export function daysLeft(expiresAt: string | undefined, now = Date.now()) {
  if (!expiresAt) return 0;
  const remaining = Date.parse(expiresAt) - now;
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / 86_400_000);
}

export function publicListing(listing: BuySellListing) {
  return {
    id: listing.id,
    category: listing.category,
    title: listing.title,
    brand: listing.brand,
    price: listing.price,
    location: listing.location,
    description: listing.description,
    phone: listing.phone,
    whatsapp: listing.whatsapp,
    photos: listing.photos,
    itemType: listing.itemType ?? "",
    vehicleType: listing.vehicleType ?? "",
    model: listing.model ?? "",
    year: listing.year ?? 0,
    fuel: listing.fuel ?? "",
    km: listing.km ?? 0,
    expiresAt: listing.expiresAt ?? "",
  };
}
