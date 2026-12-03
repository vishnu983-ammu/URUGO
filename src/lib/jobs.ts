import { catalogFor, KERALA_DISTRICTS } from "./districts";
import { distanceKm } from "./geo";
import { addDays } from "./monetization";
import type { AppSettings, JobCategory, JobPost, JobSettings, JobShift } from "./types";

export const JOB_CATEGORIES: { id: JobCategory; label: string }[] = [
  { id: "sales", label: "Sales" },
  { id: "delivery", label: "Delivery" },
  { id: "driver", label: "Driver" },
  { id: "office", label: "Office / Accounts" },
  { id: "hotel", label: "Hotel / Restaurant" },
  { id: "technician", label: "Technician" },
  { id: "helper", label: "Helper" },
  { id: "other", label: "Other" },
];

export const JOB_SHIFTS: { id: JobShift; label: string }[] = [
  { id: "full_time", label: "Full-time" },
  { id: "part_time", label: "Part-time" },
  { id: "shift", label: "Shift" },
];

const DISTRICTS = new Set(KERALA_DISTRICTS.map((item) => item.name));

export function jobSettings(settings: AppSettings | undefined): JobSettings {
  const fee = Math.round(Number(settings?.jobs?.fee ?? 199));
  const days = Math.round(Number(settings?.jobs?.durationDays ?? 30));
  const quota = Math.round(Number(settings?.jobs?.yearlyFreeQuota ?? 2));
  const reports = Math.round(Number(settings?.jobs?.reportThreshold ?? 3));
  return {
    enabled: settings?.jobs?.enabled !== false,
    fee: Number.isFinite(fee) ? Math.max(0, fee) : 199,
    durationDays: Number.isFinite(days) ? Math.max(1, Math.min(365, days)) : 30,
    yearlyFreeQuota: Number.isFinite(quota) ? Math.max(0, Math.min(24, quota)) : 2,
    quotaPeriod: settings?.jobs?.quotaPeriod === "rolling" ? "rolling" : "calendar",
    reportThreshold: Number.isFinite(reports) ? Math.max(1, Math.min(20, reports)) : 3,
    bannedOwnerIds: Array.isArray(settings?.jobs?.bannedOwnerIds) ? settings.jobs.bannedOwnerIds : [],
  };
}

export function isJobCategory(value: string): value is JobCategory {
  return JOB_CATEGORIES.some((item) => item.id === value);
}

export function isJobShift(value: string): value is JobShift {
  return JOB_SHIFTS.some((item) => item.id === value);
}

export function knownDistrict(value: string) {
  return DISTRICTS.has(value);
}

export function kolkataYear(iso = new Date().toISOString()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric" }).format(new Date(iso));
}

export function freeJobsUsed(posts: JobPost[], ownerId: string, period: JobSettings["quotaPeriod"] = "calendar", now = new Date().toISOString()) {
  const cutoff = Date.parse(now) - 365 * 86_400_000;
  const year = kolkataYear(now);
  return posts.filter((item) => {
    if (item.ownerId !== ownerId || !item.usedFreeQuota || item.status === "rejected") return false;
    if (period === "rolling") return Date.parse(item.createdAt) >= cutoff;
    return kolkataYear(item.createdAt) === year;
  }).length;
}

export function expireJobs(posts: JobPost[], now = Date.now()) {
  let changed = false;
  for (const post of posts) {
    if (post.status === "active" && post.expiresAt && Date.parse(post.expiresAt) <= now) {
      post.status = "expired";
      changed = true;
    }
  }
  return changed;
}

export function placeFor(district: string, lat: number, lng: number) {
  if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) return { lat, lng };
  const known = catalogFor(district);
  return { lat: known.lat, lng: known.lng };
}

export function publicJob(post: JobPost, origin?: { lat: number; lng: number }) {
  const point = placeFor(post.district, post.lat, post.lng);
  return {
    id: post.id,
    title: post.title,
    company: post.company,
    location: post.location,
    district: post.district,
    category: post.category,
    shift: post.shift,
    salary: post.salary,
    qualification: post.qualification,
    description: post.description,
    phone: post.phone,
    whatsapp: post.whatsapp,
    imageUrl: post.imageUrl,
    expiresAt: post.expiresAt,
    distanceKm: origin ? distanceKm(origin.lat, origin.lng, point.lat, point.lng) : null,
  };
}

export function publishWindow(post: JobPost, now = new Date().toISOString()) {
  post.status = "active";
  post.publishedAt = now;
  post.expiresAt = addDays(now, post.durationDays);
  post.reason = "";
}
