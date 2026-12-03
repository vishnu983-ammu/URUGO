import { NextResponse } from "next/server";
import { updateDb } from "@/lib/db";
import { KERALA_DISTRICTS, canonicalDistrict } from "@/lib/districts";
import { reverseGeocode, roundCoord } from "@/lib/geocode";
import { getSession } from "@/lib/session";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const lat = Number(body?.latitude);
  const lng = Number(body?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "Location could not be read." }, { status: 400 });
  }
  const place = await reverseGeocode(lat, lng);
  if (!place) return NextResponse.json({ error: "Location could not be identified. Try again." }, { status: 503 });
  if (place.inServiceArea) await remember(place);
  return NextResponse.json(place);
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => null);
  const district = KERALA_DISTRICTS.find((item) => item.name === canonicalDistrict(String(body?.district ?? "")));
  if (!district) return NextResponse.json({ error: "Choose a Kerala district." }, { status: 400 });
  const place = {
    inServiceArea: true,
    latitude: roundCoord(district.lat),
    longitude: roundCoord(district.lng),
    district: district.name,
    locality: district.name,
    municipality: district.name,
    source: "manual" as const,
  };
  await remember({ ...place, source: "manual" });
  return NextResponse.json(place);
}

async function remember(place: { latitude: number; longitude: number; district: string; locality: string; municipality: string; source?: "gps" | "manual" }) {
  const session = await getSession();
  if (!session || session.role !== "customer") return;
  await updateDb((db) => {
    const customer = db.customers.find((item) => item.id === session.userId);
    if (!customer) return;
    customer.location = {
      latitude: place.latitude,
      longitude: place.longitude,
      district: place.district,
      locality: place.locality,
      municipality: place.municipality,
      source: place.source ?? "gps",
      updatedAt: new Date().toISOString(),
    };
  });
}
