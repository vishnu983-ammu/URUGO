import type { Database, VisitCount, VisitEntityType } from "./types";

export const VISIT_TYPES: VisitEntityType[] = ["shop", "banner", "offer", "job", "buy_sell", "real_estate", "travel", "vehicle", "freelancer"];

export function isVisitType(value: string): value is VisitEntityType {
  return (VISIT_TYPES as string[]).includes(value);
}

export function dayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

export function dayKeyFromIso(iso: string) {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return "";
  return dayKey(new Date(time));
}

export function monthLabel(month: string) {
  const [year, raw] = month.split("-");
  const date = new Date(Date.UTC(Number(year), Number(raw) - 1, 1));
  if (Number.isNaN(date.getTime())) return month;
  return date.toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function visitExists(db: Database, type: VisitEntityType, id: string) {
  if (type === "shop") return db.vendors.some((item) => item.id === id);
  if (type === "banner") return db.banners.some((item) => item.id === id);
  if (type === "offer") {
    const [vendorId, offerId] = id.split(":");
    const vendor = db.vendors.find((item) => item.id === vendorId);
    return Boolean(vendor?.offers.some((item) => item.id === offerId));
  }
  if (type === "job") return (db.jobPosts ?? []).some((item) => item.id === id);
  if (type === "buy_sell") return (db.buySellListings ?? []).some((item) => item.id === id);
  if (type === "real_estate") return (db.realEstateListings ?? []).some((item) => item.id === id);
  if (type === "travel") return (db.travelAgencies ?? []).some((item) => item.id === id);
  if (type === "vehicle") return (db.nearbyVehicles ?? []).some((item) => item.id === id);
  return db.freelancers.some((item) => item.id === id);
}

export function viewerOwns(db: Database, session: { userId: string; role: string }, type: VisitEntityType, id: string) {
  const partner = session.role === "partner" ? db.partners.find((item) => item.id === session.userId) : undefined;
  if (type === "shop") return partner?.vendorId === id;
  if (type === "banner") return Boolean(partner && db.banners.some((item) => item.id === id && item.vendorId === partner.vendorId));
  if (type === "offer") return Boolean(partner && id.startsWith(`${partner.vendorId}:`));
  if (type === "freelancer") return db.freelancers.some((item) => item.id === id && (item.partnerId === session.userId || (partner && item.vendorId === partner.vendorId)));
  if (type === "job") return (db.jobPosts ?? []).some((item) => item.id === id && item.ownerId === session.userId);
  if (type === "buy_sell") return (db.buySellListings ?? []).some((item) => item.id === id && item.ownerId === session.userId);
  if (type === "real_estate") return (db.realEstateListings ?? []).some((item) => item.id === id && item.ownerId === session.userId);
  if (type === "travel") return (db.travelAgencies ?? []).some((item) => item.id === id && item.ownerId === session.userId);
  return (db.nearbyVehicles ?? []).some((item) => item.id === id && item.ownerId === session.userId);
}

export function addVisit(db: Database, type: VisitEntityType, id: string) {
  if (!Array.isArray(db.visitCounts)) db.visitCounts = [];
  const day = dayKey();
  let row = db.visitCounts.find((item) => item.entityType === type && item.entityId === id && item.day === day);
  if (!row) {
    row = { entityType: type, entityId: id, day, views: 0 };
    db.visitCounts.push(row);
  }
  row.views += 1;
}

type Owned = { type: VisitEntityType; id: string; title: string; group: "profile" | "offers" | "jobs" | "ads" };

function ownedEntities(db: Database, session: { userId: string; role: string }): Owned[] {
  const rows: Owned[] = [];
  const partner = session.role === "partner" ? db.partners.find((item) => item.id === session.userId) : undefined;
  if (partner) {
    const shop = db.vendors.find((item) => item.id === partner.vendorId);
    if (shop) rows.push({ type: "shop", id: shop.id, title: shop.name, group: "profile" });
    for (const offer of shop?.offers ?? []) rows.push({ type: "offer", id: `${shop!.id}:${offer.id}`, title: offer.title, group: "offers" });
    for (const banner of db.banners) {
      if (banner.vendorId === partner.vendorId) rows.push({ type: "banner", id: banner.id, title: banner.title, group: "offers" });
    }
    for (const person of db.freelancers) {
      if (person.partnerId === partner.id || person.vendorId === partner.vendorId) rows.push({ type: "freelancer", id: person.id, title: person.fullName, group: "profile" });
    }
  }
  for (const job of db.jobPosts ?? []) {
    if (job.ownerId === session.userId) rows.push({ type: "job", id: job.id, title: job.title, group: "jobs" });
  }
  for (const ad of db.buySellListings ?? []) {
    if (ad.ownerId === session.userId) rows.push({ type: "buy_sell", id: ad.id, title: ad.title, group: "ads" });
  }
  for (const ad of db.realEstateListings ?? []) {
    if (ad.ownerId === session.userId) rows.push({ type: "real_estate", id: ad.id, title: ad.title, group: "ads" });
  }
  for (const agency of db.travelAgencies ?? []) {
    if (agency.ownerId === session.userId) rows.push({ type: "travel", id: agency.id, title: agency.name, group: "ads" });
  }
  for (const vehicle of db.nearbyVehicles ?? []) {
    if (vehicle.ownerId === session.userId) rows.push({ type: "vehicle", id: vehicle.id, title: vehicle.driverName, group: "ads" });
  }
  return rows;
}

function viewsFor(counts: VisitCount[], type: VisitEntityType, id: string) {
  const current = dayKey().slice(0, 7);
  const totals = new Map<string, number>();
  for (const row of counts) {
    if (row.entityType !== type || row.entityId !== id) continue;
    const month = row.day.slice(0, 7);
    totals.set(month, (totals.get(month) ?? 0) + row.views);
  }
  const months = [...totals.entries()]
    .filter(([month]) => month !== current)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 12)
    .map(([month, views]) => ({ month, label: monthLabel(month), views }));
  return { thisMonth: totals.get(current) ?? 0, months };
}

function groupStat(counts: VisitCount[], items: Owned[]) {
  const current = dayKey().slice(0, 7);
  const totals = new Map<string, number>();
  for (const item of items) {
    for (const row of counts) {
      if (row.entityType !== item.type || row.entityId !== item.id) continue;
      const month = row.day.slice(0, 7);
      totals.set(month, (totals.get(month) ?? 0) + row.views);
    }
  }
  const months = [...totals.entries()]
    .filter(([month]) => month !== current)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 12)
    .map(([month, views]) => ({ month, label: monthLabel(month), views }));
  return {
    thisMonth: totals.get(current) ?? 0,
    months,
    items: items.map((item) => ({ id: item.id, title: item.title, ...viewsFor(counts, item.type, item.id) })),
  };
}

export function ownerTraffic(db: Database, session: { userId: string; role: string }) {
  const counts = db.visitCounts ?? [];
  const owned = ownedEntities(db, session);
  return {
    profile: groupStat(counts, owned.filter((item) => item.group === "profile")),
    offers: groupStat(counts, owned.filter((item) => item.group === "offers")),
    jobs: groupStat(counts, owned.filter((item) => item.group === "jobs")),
    ads: groupStat(counts, owned.filter((item) => item.group === "ads")),
  };
}
