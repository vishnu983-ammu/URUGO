import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { canonicalDistrict, coordinatesDistrict } from "@/lib/districts";
import { distanceKm } from "@/lib/geo";
import { newId } from "@/lib/hash";
import { compareListing } from "@/lib/pro";
import { slicePage } from "@/lib/paging";
import { getSession } from "@/lib/session";
import { readServices } from "@/lib/travel";
import type { TravelAgency } from "@/lib/types";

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
  const session = await getSession();
  const db = readDb();
  const person = owner(db, session);
  const mine = person ? db.travelAgencies.find((item) => item.ownerId === person.id) ?? null : null;
  const districtName = canonicalDistrict(searchParams.get("district") || "");
  const listed = db.travelAgencies.filter((item) => item.status === "approved" && districtName && coordinatesDistrict(item.latitude, item.longitude) === districtName).map((item) => ({
    id: item.id,
    name: item.name,
    location: item.location,
    phone: item.phone,
    whatsapp: item.whatsapp,
    services: item.services,
    details: item.details,
    isVerifiedBadge: item.isVerifiedBadge === true,
    listingPriority: item.listingPriority ?? 0,
    planType: item.planType ?? "free",
    isVerified: item.isVerified === true,
    verifiedUntil: item.verifiedUntil ?? "",
    rating: item.rating,
    reviewCount: item.reviewCount,
    distanceKm: hasOrigin ? distanceKm(lat, lng, item.latitude, item.longitude) : null,
  }));
  listed.sort(compareListing);
  const paged = slicePage(listed, request);
  return NextResponse.json({
    signedIn: Boolean(person),
    mine: mine ? { id: mine.id, status: mine.status, name: mine.name } : null,
    agencies: paged.items,
    total: paged.total,
    page: paged.page,
    hasMore: paged.hasMore,
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  const db = readDb();
  const person = owner(db, session);
  if (!person) return NextResponse.json({ error: "Sign in to register a travel agency." }, { status: 401 });
  if (db.travelAgencies.some((item) => item.ownerId === person.id)) {
    return NextResponse.json({ error: "You already have a travel agency. Open the workspace to update it." }, { status: 409 });
  }
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const name = String(body.name ?? "").trim();
  const ownerName = String(body.owner_name ?? body.ownerName ?? person.name).trim();
  const phone = digits(String(body.phone ?? ""));
  const whatsapp = digits(String(body.whatsapp ?? body.phone ?? ""));
  const location = String(body.location ?? "").trim();
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const services = readServices(body.services);
  const details = String(body.details ?? "").trim();
  if (name.length < 2) return NextResponse.json({ error: "Add the agency name." }, { status: 400 });
  if (ownerName.length < 2) return NextResponse.json({ error: "Add the owner or contact name." }, { status: 400 });
  if (phone.length < 10) return NextResponse.json({ error: "Add a phone number." }, { status: 400 });
  if (location.length < 2) return NextResponse.json({ error: "Add the location." }, { status: 400 });
  if (services.length === 0) return NextResponse.json({ error: "Choose at least one ticket or travel service." }, { status: 400 });
  const agency: TravelAgency = {
    id: newId(),
    ownerId: person.id,
    ownerRole: person.role,
    name,
    ownerName,
    phone,
    whatsapp: whatsapp.length >= 10 ? whatsapp : phone,
    location,
    latitude: Number.isFinite(latitude) ? latitude : 9.6849,
    longitude: Number.isFinite(longitude) ? longitude : 76.3375,
    services,
    details,
    status: "pending",
    planType: "free",
    isVerified: false,
    verifiedUntil: "",
    isVerifiedBadge: false,
    rating: 0,
    reviewCount: 0,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => { store.travelAgencies.push(agency); });
  return NextResponse.json({ ok: true, id: agency.id, status: agency.status });
}
