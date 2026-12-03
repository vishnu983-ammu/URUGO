import type { Database } from "./types";
import { dayKey, dayKeyFromIso } from "./visits";

type Bucket = { key: string; label: string };

export type UsageSeries = {
  labels: string[];
  users: { signups: number[]; active: number[] };
  partners: { active: number[]; posted: number[]; engagement: number[] };
};

function utcDate(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, date || 1));
}

function weekKey(day: string) {
  const date = utcDate(day);
  const weekday = date.getUTCDay();
  const delta = weekday === 0 ? 6 : weekday - 1;
  date.setUTCDate(date.getUTCDate() - delta);
  return date.toISOString().slice(0, 10);
}

function weeklyBuckets() {
  const start = utcDate(weekKey(dayKey()));
  const buckets: Bucket[] = [];
  for (let index = 7; index >= 0; index -= 1) {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() - index * 7);
    const key = date.toISOString().slice(0, 10);
    buckets.push({ key, label: date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }) });
  }
  return buckets;
}

function monthlyBuckets() {
  const today = utcDate(dayKey());
  const buckets: Bucket[] = [];
  for (let index = 11; index >= 0; index -= 1) {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - index, 1));
    buckets.push({ key: date.toISOString().slice(0, 7), label: date.toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" }) });
  }
  return buckets;
}

function yearlyBuckets() {
  const year = utcDate(dayKey()).getUTCFullYear();
  const buckets: Bucket[] = [];
  for (let index = 4; index >= 0; index -= 1) buckets.push({ key: String(year - index), label: String(year - index) });
  return buckets;
}

function series(buckets: Bucket[], keyOf: (day: string) => string, db: Database): UsageSeries {
  const index = new Map(buckets.map((bucket, position) => [bucket.key, position]));
  const signups = buckets.map(() => 0);
  const posted = buckets.map(() => 0);
  const engagement = buckets.map(() => 0);
  const activeUsers = buckets.map(() => new Set<string>());
  const activePartners = buckets.map(() => new Set<string>());
  const place = (day: string) => index.get(keyOf(day));

  for (const customer of db.customers) {
    const at = place(dayKeyFromIso(customer.createdAt));
    if (at != null) signups[at] += 1;
  }
  const markUser = (day: string, id: string) => {
    const at = place(day);
    if (at != null && id) activeUsers[at].add(id);
  };
  const markPartner = (day: string, id: string) => {
    const at = place(day);
    if (at != null && id) activePartners[at].add(id);
  };
  const markPost = (day: string) => {
    const at = place(day);
    if (at != null) posted[at] += 1;
  };
  for (const session of db.sessions) {
    const day = dayKeyFromIso(session.createdAt);
    if (session.role === "customer") markUser(day, session.userId);
    if (session.role === "partner") markPartner(day, session.userId);
  }
  for (const order of db.orders ?? []) {
    const day = dayKeyFromIso(order.createdAt);
    markUser(day, order.customerId);
    const partner = db.partners.find((item) => item.vendorId === order.vendorId);
    if (partner) markPartner(day, partner.id);
  }
  for (const review of db.reviews) markUser(dayKeyFromIso(review.createdAt), review.customerId);
  for (const review of db.freelancerReviews) markUser(dayKeyFromIso(review.createdAt), review.customerId);
  for (const entry of db.loyaltyLedger ?? []) markUser(dayKeyFromIso(entry.createdAt), entry.customerId);
  for (const review of db.travelReviews ?? []) markUser(dayKeyFromIso(review.createdAt), review.customerId);
  for (const review of db.vehicleReviews ?? []) markUser(dayKeyFromIso(review.createdAt), review.customerId);
  for (const job of db.jobPosts ?? []) {
    const day = dayKeyFromIso(job.createdAt);
    markPost(day);
    if (job.ownerRole === "partner") markPartner(day, job.ownerId);
  }
  for (const banner of db.banners) {
    const day = dayKeyFromIso(banner.createdAt);
    markPost(day);
    const partner = db.partners.find((item) => item.vendorId === banner.vendorId);
    if (partner) markPartner(day, partner.id);
  }
  for (const listing of [...(db.buySellListings ?? []), ...(db.realEstateListings ?? []), ...(db.travelAgencies ?? []), ...(db.nearbyVehicles ?? [])]) {
    const day = dayKeyFromIso(listing.createdAt);
    markPost(day);
    if (listing.ownerRole === "partner") markPartner(day, listing.ownerId);
  }
  for (const visit of db.visitCounts ?? []) {
    const at = place(visit.day);
    if (at != null) engagement[at] += visit.views;
  }
  return {
    labels: buckets.map((bucket) => bucket.label),
    users: { signups, active: activeUsers.map((ids) => ids.size) },
    partners: { active: activePartners.map((ids) => ids.size), posted, engagement },
  };
}

export function usageGraphs(db: Database) {
  return {
    weekly: series(weeklyBuckets(), weekKey, db),
    monthly: series(monthlyBuckets(), (day) => day.slice(0, 7), db),
    yearly: series(yearlyBuckets(), (day) => day.slice(0, 4), db),
  };
}
