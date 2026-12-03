import type { LoyaltyLedgerEntry, Vendor } from "./types";

export function pointsForBill(amount: number, pointsPerRupees: number) {
  const rule = pointsPerRupees > 0 ? pointsPerRupees : 100;
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.floor(amount / rule);
}

export function loyaltyEnabled(settings: { loyaltyPointsEnabled?: boolean } | undefined) {
  return settings?.loyaltyPointsEnabled !== false;
}

export function formatShopCode(code?: string) {
  const key = codeKey(code || "");
  return key ? `SHOP-${key}` : "";
}

export function codeKey(input: string) {
  const digits = input.trim().toUpperCase().replace(/^SHOP-/, "").replace(/\D/g, "");
  if (!digits || digits.length > 6) return "";
  return digits.padStart(3, "0");
}

export function findShopByCode(vendors: Vendor[], input: string) {
  const key = codeKey(input);
  if (!key) return null;
  return vendors.find((vendor) => vendor.status === "approved" && codeKey(vendor.shopCode || "") === key) ?? null;
}

export function customerPoints(entries: LoyaltyLedgerEntry[], customerId: string) {
  return entries.reduce((sum, entry) => {
    if (entry.customerId !== customerId || entry.entryType === "transfer_credit") return sum;
    return sum + entry.points;
  }, 0);
}

export function partnerPoints(entries: LoyaltyLedgerEntry[], vendorId: string) {
  return entries.reduce((sum, entry) => entry.vendorId === vendorId && entry.entryType === "transfer_credit" ? sum + entry.points : sum, 0);
}
