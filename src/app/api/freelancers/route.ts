import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { canonicalDistrict, sameDistrict } from "@/lib/districts";
import { distanceKm } from "@/lib/geo";
import { compareListing, isProVerified } from "@/lib/pro";
import { slicePage } from "@/lib/paging";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const subcategory = searchParams.get("subcategory") || "all";
  const district = canonicalDistrict(searchParams.get("district") || "");
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const hasOrigin = Number.isFinite(lat) && Number.isFinite(lng);
  const db = readDb();
  const subcategories = [...db.freelancerSubcategories].filter((item) => item.active).sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
  let people = db.freelancers.filter((person) => person.status === "approved" && person.isAvailable);
  if (district) people = people.filter((person) => sameDistrict(person.district, district));
  else people = [];
  if (subcategory && subcategory !== "all") people = people.filter((person) => person.subcategoryId === subcategory);
  const listed = people.map((person) => ({
    ...person,
    manageToken: undefined,
    subcategoryName: db.freelancerSubcategories.find((item) => item.id === person.subcategoryId)?.name ?? "Freelancer",
    distanceKm: hasOrigin ? distanceKm(lat, lng, person.latitude, person.longitude) : null,
    proVerified: isProVerified(person),
  }));
  listed.sort(compareListing);
  const paged = slicePage(listed, req);
  return NextResponse.json({ subcategories, freelancers: paged.items, total: paged.total, page: paged.page, hasMore: paged.hasMore, district: district || null });
}
