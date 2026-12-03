import { createSeed } from "@/lib/seed";
import type { Database } from "@/lib/types";
import { getSupabaseAdmin } from "./client";
import { externalizeMedia } from "./storage";

const ARRAY_KEYS = [
  "customers",
  "pendingSignups",
  "vendors",
  "reviews",
  "sessions",
  "banners",
  "notifications",
  "targetedNotifications",
  "userNotifications",
  "bloodDonors",
  "bloodRequests",
  "categories",
  "freelancerSubcategories",
  "freelancers",
  "freelancerReviews",
  "photoUpgrades",
  "paymentUpgradeRequests",
  "expiryAlerts",
  "expiryEvents",
  "plans",
  "partners",
  "partnerRequests",
  "passwordResets",
  "loyaltyClaims",
  "loyaltyLedger",
  "marketingPackages",
  "marketingInquiries",
  "orders",
  "supportChats",
  "realEstateListings",
  "buySellListings",
  "travelAgencies",
  "travelBookings",
  "travelReviews",
  "nearbyVehicles",
  "vehicleReviews",
  "matrimonyProfiles",
  "matrimonyPhotoRequests",
  "matrimonyInterests",
  "matrimonyShortlists",
  "jobPosts",
  "jobReports",
  "visitCounts",
  "districtHeroes",
] as const satisfies readonly (keyof Database)[];

type ArrayKey = (typeof ARRAY_KEYS)[number];
type RecordRow = { collection: string; id: string; payload: unknown };

function recordId(collection: ArrayKey, payload: Record<string, unknown>, index: number) {
  if (collection === "visitCounts") return `${payload.entityType}:${payload.entityId}:${payload.day}`;
  const id = payload.id;
  return typeof id === "string" && id ? id : `${collection}-${index}`;
}

export function rowsFromDatabase(db: Database): RecordRow[] {
  const rows: RecordRow[] = [
    { collection: "settings", id: "singleton", payload: db.settings },
    { collection: "admin", id: db.admin.id || "admin", payload: db.admin },
  ];
  for (const collection of ARRAY_KEYS) {
    db[collection].forEach((item, index) => {
      const payload = item as unknown as Record<string, unknown>;
      rows.push({ collection, id: recordId(collection, payload, index), payload: item });
    });
  }
  return rows;
}

export function databaseFromRows(rows: RecordRow[]) {
  const db = createSeed();
  for (const key of ARRAY_KEYS) db[key] = [] as never;
  for (const row of rows) {
    if (row.collection === "settings") {
      db.settings = row.payload as Database["settings"];
      continue;
    }
    if (row.collection === "admin") {
      db.admin = row.payload as Database["admin"];
      continue;
    }
    const key = row.collection as ArrayKey;
    if (!ARRAY_KEYS.includes(key) || !Array.isArray(db[key])) continue;
    (db[key] as unknown[]).push(row.payload);
  }
  return db;
}

export async function pullDatabase() {
  const admin = getSupabaseAdmin();
  if (!admin) return undefined;
  const { data, error } = await admin.from("app_records").select("collection,id,payload");
  if (error) {
    console.error("Supabase read failed:", error.message);
    return undefined;
  }
  if (!data?.length) return null;
  return databaseFromRows(data as RecordRow[]);
}

export async function pushDatabase(db: Database) {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  const stored = await externalizeMedia(db);
  const rows = rowsFromDatabase(stored);
  const byCollection = new Map<string, RecordRow[]>();
  for (const row of rows) {
    const list = byCollection.get(row.collection) ?? [];
    list.push(row);
    byCollection.set(row.collection, list);
  }
  for (let index = 0; index < rows.length; index += 100) {
    const { error } = await admin.from("app_records").upsert(rows.slice(index, index + 100), { onConflict: "collection,id" });
    if (error) {
      console.error("Supabase write failed:", error.message);
      return stored;
    }
  }
  for (const [collection, list] of byCollection) {
    const ids = list.map((row) => row.id);
    const { data: existing } = await admin.from("app_records").select("id").eq("collection", collection);
    const stale = (existing ?? []).map((row) => row.id).filter((id) => !ids.includes(id));
    if (stale.length) await admin.from("app_records").delete().eq("collection", collection).in("id", stale);
  }
  return stored;
}
