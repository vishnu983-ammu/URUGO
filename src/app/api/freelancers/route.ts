import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { distanceKm } from "@/lib/geo";
import { compareProRatingDistance, isProVerified } from "@/lib/pro";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const subcategory = searchParams.get("subcategory") || "all";
  const district = (searchParams.get("district") || "").trim().toLowerCase();
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const hasOrigin = Number.isFinite(lat) && Number.isFinite(lng);
  const db = readDb();
  const subcategories = [...db.freelancerSubcategories].filter((item) => item.active).sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
  let people = db.freelancers.filter((person) => person.status === "approved" && person.isAvailable);
  if (district) people = people.filter((person) => person.district.toLowerCase() === district);
  if (subcategory && subcategory !== "all") people = people.filter((person) => person.subcategoryId === subcategory);
  const listed = people.map((person) => ({
    ...person,
    manageToken: undefined,
    subcategoryName: db.freelancerSubcategories.find((item) => item.id === person.subcategoryId)?.name ?? "Freelancer",
    distanceKm: hasOrigin ? distanceKm(lat, lng, person.latitude, person.longitude) : null,
    proVerified: isProVerified(person),
  }));
  listed.sort(compareProRatingDistance);
  return NextResponse.json({ subcategories, freelancers: listed, district: district || null });
}
