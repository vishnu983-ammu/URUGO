import { NextResponse } from "next/server";
import { readDb, withCategoryName } from "@/lib/db";
import { canonicalDistrict, catalogFor, sameDistrict, textOrCoordinatesDistrict } from "@/lib/districts";
import { distanceKm } from "@/lib/geo";
import { isOpenNow } from "@/lib/hours";
import { compareListing, isProVerified } from "@/lib/pro";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const category = searchParams.get("category");
  const area = (searchParams.get("area") ?? "").trim().toLowerCase();
  const minRating = Number(searchParams.get("minRating") || "0");
  const open = searchParams.get("open");
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || "20")));
  const latRaw = searchParams.get("lat");
  const lngRaw = searchParams.get("lng");
  const lat = latRaw ? Number(latRaw) : Number.NaN;
  const lng = lngRaw ? Number(lngRaw) : Number.NaN;
  const hasOrigin = Number.isFinite(lat) && Number.isFinite(lng);
  const districtName = canonicalDistrict(searchParams.get("district") ?? "");
  const centroid = districtName ? catalogFor(districtName) : null;
  const originLat = hasOrigin ? lat : centroid && centroid.name !== "Kerala" ? centroid.lat : Number.NaN;
  const originLng = hasOrigin ? lng : centroid && centroid.name !== "Kerala" ? centroid.lng : Number.NaN;
  const canDistance = Number.isFinite(originLat) && Number.isFinite(originLng);
  const db = readDb();
  let vendors = db.vendors.filter((v) => v.status === "approved" && v.blacklisted !== true);
  if (districtName) vendors = vendors.filter((v) => sameDistrict(textOrCoordinatesDistrict(v.district || "", v.lat, v.lng), districtName));
  else vendors = [];
  if (category) vendors = vendors.filter((v) => v.category === category);
  if (area) vendors = vendors.filter((v) => `${v.area} ${v.district ?? ""} ${v.address}`.toLowerCase().includes(area));
  if (q) {
    vendors = vendors.filter((v) =>
      `${v.name} ${v.area} ${v.address} ${v.description} ${v.category} ${v.shopCode ?? ""}`.toLowerCase().includes(q),
    );
  }
  if (minRating > 0) vendors = vendors.filter((v) => v.ratingAvg >= minRating);
  const now = Date.now();
  let shaped = vendors.map((v) => ({
    ...withCategoryName(db, v),
    offers: v.offers.filter((o) => o.active !== false && (!o.endsAt || Date.parse(o.endsAt) >= now)),
    distanceKm: canDistance ? distanceKm(originLat, originLng, v.lat, v.lng) : null,
    openNow: isOpenNow(v),
    proVerified: isProVerified(v),
  }));
  if (open === "open") shaped = shaped.filter((v) => v.openNow === true);
  if (open === "closed") shaped = shaped.filter((v) => v.openNow === false);
  shaped.sort(compareListing);
  const total = shaped.length;
  const start = (page - 1) * limit;
  return NextResponse.json({
    vendors: shaped.slice(start, start + limit),
    total,
    page,
    limit,
    origin: hasOrigin ? "you" : districtName || "",
  });
}
