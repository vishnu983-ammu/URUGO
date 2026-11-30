import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { GENERIC_KERALA, KERALA_DISTRICTS, nearestDistrict, resolveHero } from "@/lib/districts";

export async function GET(req: Request) {
  const db = readDb();
  const url = new URL(req.url);
  const lat = numberParam(url.searchParams.get("lat"));
  const lng = numberParam(url.searchParams.get("lng"));
  const requested = url.searchParams.get("district");
  const detected = Number.isFinite(lat) && Number.isFinite(lng) ? nearestDistrict(lat, lng) : null;
  const selected = KERALA_DISTRICTS.find((d) => d.name === requested) ?? detected ?? catalogDefault();
  const districts = KERALA_DISTRICTS.map((district) => ({
    name: district.name,
    lat: district.lat,
    lng: district.lng,
    ...resolveHero(district.name, db.districtHeroes),
  }));
  const current = districts.find((d) => d.name === selected.name) ?? {
    name: GENERIC_KERALA.name,
    lat: GENERIC_KERALA.lat,
    lng: GENERIC_KERALA.lng,
    ...resolveHero(GENERIC_KERALA.name, db.districtHeroes),
  };
  return NextResponse.json({
    current,
    genericImage: GENERIC_KERALA.image,
    districts,
  });
}

function numberParam(value: string | null) {
  if (value == null || value.trim() === "") return Number.NaN;
  return Number(value);
}

function catalogDefault() {
  return KERALA_DISTRICTS.find((d) => d.name === "Alappuzha") ?? GENERIC_KERALA;
}
