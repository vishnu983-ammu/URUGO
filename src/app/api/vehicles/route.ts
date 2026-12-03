import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { canonicalDistrict, coordinatesDistrict } from "@/lib/districts";
import { distanceKm } from "@/lib/geo";
import { newId } from "@/lib/hash";
import { compareListing } from "@/lib/pro";
import { slicePage } from "@/lib/paging";
import { getSession } from "@/lib/session";
import { effectiveChannels, VEHICLE_TYPES, vehicleChannels } from "@/lib/vehicles";
import type { NearbyVehicle, VehicleType } from "@/lib/types";

function owner(db: ReturnType<typeof readDb>, session: { userId: string; role: string } | null) {
  if (!session) return null;
  if (session.role === "customer") {
    const customer = db.customers.find((item) => item.id === session.userId && !item.blocked);
    if (!customer) return null;
    return { id: customer.id, role: "customer" as const, name: customer.name };
  }
  if (session.role === "partner") {
    const partner = db.partners.find((item) => item.id === session.userId);
    if (!partner) return null;
    return { id: partner.id, role: "partner" as const, name: partner.name };
  }
  return null;
}

function digits(value: string) {
  return value.replace(/\D/g, "");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const hasOrigin = Number.isFinite(lat) && Number.isFinite(lng);
  const filter = searchParams.get("type") || "all";
  const session = await getSession();
  const db = readDb();
  const person = owner(db, session);
  const mine = person ? db.nearbyVehicles.find((item) => item.ownerId === person.id) ?? null : null;
  const channels = vehicleChannels(db.settings);
  const districtName = canonicalDistrict(searchParams.get("district") || "");
  let rows = db.nearbyVehicles.filter((item) => item.status === "approved" && item.available && districtName && coordinatesDistrict(item.latitude, item.longitude) === districtName);
  if (filter === "auto") rows = rows.filter((item) => item.vehicleType === "auto");
  if (filter === "car") rows = rows.filter((item) => item.vehicleType === "car" || item.vehicleType === "taxi");
  const listed = rows.map((item) => {
    const contact = effectiveChannels(item, db.settings);
    return {
      id: item.id,
      driverName: item.driverName,
      vehicleType: item.vehicleType,
      vehicleNumber: item.vehicleNumber,
      location: item.location,
      photoUrl: item.photoUrl,
      rating: item.rating,
      reviewCount: item.reviewCount,
      isVerifiedBadge: item.isVerifiedBadge === true,
      planType: item.planType ?? "free",
      isVerified: item.isVerified === true,
      verifiedUntil: item.verifiedUntil ?? "",
      distanceKm: hasOrigin ? distanceKm(lat, lng, item.latitude, item.longitude) : null,
      call: contact.call,
      whatsapp: contact.whatsapp,
      phone: contact.call ? item.phone : "",
      whatsappNumber: contact.whatsapp ? item.whatsapp : "",
    };
  }).filter((item) => item.call || item.whatsapp);
  listed.sort(compareListing);
  const paged = slicePage(listed, request);
  return NextResponse.json({
    signedIn: Boolean(person),
    channels,
    mine: mine ? { id: mine.id, status: mine.status, driverName: mine.driverName, vehicleNumber: mine.vehicleNumber } : null,
    vehicles: paged.items,
    total: paged.total,
    page: paged.page,
    hasMore: paged.hasMore,
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  const db = readDb();
  const person = owner(db, session);
  if (!person) return NextResponse.json({ error: "Sign in to register a vehicle." }, { status: 401 });
  if (db.nearbyVehicles.some((item) => item.ownerId === person.id && item.status !== "rejected")) {
    return NextResponse.json({ error: "You already have a vehicle registration. Wait for approval or ask the admin to update it." }, { status: 409 });
  }
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const driverName = String(body.driver_name ?? body.driverName ?? "").trim();
  const phone = digits(String(body.phone ?? ""));
  const whatsapp = digits(String(body.whatsapp ?? body.phone ?? ""));
  const vehicleType = String(body.vehicle_type ?? body.vehicleType ?? "") as VehicleType;
  const vehicleNumber = String(body.vehicle_number ?? body.vehicleNumber ?? "").trim().toUpperCase();
  const location = String(body.location ?? "").trim();
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const hasPoint = Number.isFinite(latitude) && Number.isFinite(longitude) && !(latitude === 0 && longitude === 0);
  const photo = String(body.photo_url ?? body.photoUrl ?? "").trim();
  if (driverName.length < 2) return NextResponse.json({ error: "Add the driver or operator name." }, { status: 400 });
  if (phone.length < 10) return NextResponse.json({ error: "Add a mobile number." }, { status: 400 });
  if (!VEHICLE_TYPES.includes(vehicleType)) return NextResponse.json({ error: "Choose auto, car, or taxi." }, { status: 400 });
  if (vehicleNumber.length < 4) return NextResponse.json({ error: "Add the vehicle number." }, { status: 400 });
  if (location.length < 2) return NextResponse.json({ error: "Add the available location or area." }, { status: 400 });
  if (!photo.startsWith("data:image/") || photo.length < 32) return NextResponse.json({ error: "Upload a photo of the driver and vehicle together." }, { status: 400 });
  if (photo.length > 900_000) return NextResponse.json({ error: "The proof photo is too large." }, { status: 400 });
  const vehicle: NearbyVehicle = {
    id: newId(),
    ownerId: person.id,
    ownerRole: person.role,
    driverName,
    phone,
    whatsapp: whatsapp.length >= 10 ? whatsapp : phone,
    vehicleType,
    vehicleNumber,
    location,
    latitude: hasPoint ? latitude : 9.6849,
    longitude: hasPoint ? longitude : 76.3375,
    photoUrl: photo,
    status: "pending",
    callEnabled: true,
    whatsappEnabled: true,
    isVerifiedBadge: false,
    planType: "free",
    isVerified: false,
    verifiedUntil: "",
    rating: 0,
    reviewCount: 0,
    available: true,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => { store.nearbyVehicles.push(vehicle); });
  return NextResponse.json({ ok: true, id: vehicle.id, status: vehicle.status });
}
