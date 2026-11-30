export type PlanType = "free" | "pro";

export function todayInKolkata(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

export function isProVerified(record: { planType?: string; verified?: boolean; isVerified?: boolean; verifiedUntil?: string } | null | undefined, today = todayInKolkata()) {
  if (!record || record.planType !== "pro") return false;
  if (!(record.isVerified ?? record.verified)) return false;
  const until = (record.verifiedUntil || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(until) && until >= today;
}

export function compareProRatingDistance<T extends { planType?: string; verified?: boolean; isVerified?: boolean; verifiedUntil?: string; rating?: number; ratingAvg?: number; distanceKm?: number | null }>(a: T, b: T) {
  const tier = Number(isProVerified(b)) - Number(isProVerified(a));
  if (tier) return tier;
  const rating = (b.rating ?? b.ratingAvg ?? 0) - (a.rating ?? a.ratingAvg ?? 0);
  if (rating) return rating;
  return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
}
