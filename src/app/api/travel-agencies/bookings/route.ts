import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { getSession } from "@/lib/session";
import { readServices } from "@/lib/travel";
import type { TravelBooking, TravelBookingKind, TravelBookingStatus } from "@/lib/types";

const KINDS: TravelBookingKind[] = ["flight", "train", "bus", "service"];
const STATUSES: TravelBookingStatus[] = ["pending", "booked", "completed"];

function agencyFor(db: ReturnType<typeof readDb>, session: { userId: string; role: string } | null) {
  if (!session || (session.role !== "customer" && session.role !== "partner")) return null;
  return db.travelAgencies.find((item) => item.ownerId === session.userId) ?? null;
}

function digits(value: string) {
  return value.replace(/\D/g, "");
}

export async function GET() {
  const session = await getSession();
  const db = readDb();
  const agency = agencyFor(db, session);
  if (!agency) return NextResponse.json({ error: "Sign in with the account that registered the agency." }, { status: 401 });
  const bookings = db.travelBookings.filter((item) => item.agencyId === agency.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({ agency, bookings });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  const db = readDb();
  const agency = agencyFor(db, session);
  if (!agency) return NextResponse.json({ error: "Sign in with the account that registered the agency." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  if (body.booking_id || body.bookingId) {
    const id = String(body.booking_id ?? body.bookingId);
    const current = db.travelBookings.find((item) => item.id === id && item.agencyId === agency.id);
    if (!current) return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    const status = String(body.status ?? current.status) as TravelBookingStatus;
    if (!STATUSES.includes(status)) return NextResponse.json({ error: "Choose Booked, Pending, or Completed." }, { status: 400 });
    await updateDb((store) => {
      const booking = store.travelBookings.find((item) => item.id === id && item.agencyId === agency.id);
      if (!booking) return;
      if (body.remove === true) {
        store.travelBookings = store.travelBookings.filter((item) => item.id !== id);
        return;
      }
      booking.title = String(body.title ?? booking.title).trim() || booking.title;
      booking.travelDate = String(body.travel_date ?? body.travelDate ?? booking.travelDate).slice(0, 30);
      booking.passenger = String(body.passenger ?? booking.passenger).trim();
      booking.status = status;
      booking.fare = Math.max(0, Math.round(Number(body.fare ?? booking.fare) || 0));
      booking.notes = String(body.notes ?? booking.notes).trim().slice(0, 500);
    });
    return NextResponse.json({ ok: true });
  }
  const services = body.services ? readServices(body.services) : agency.services;
  if (services.length === 0) return NextResponse.json({ error: "Choose at least one ticket or travel service." }, { status: 400 });
  const phone = body.phone != null ? digits(String(body.phone)) : agency.phone;
  if (phone.length < 10) return NextResponse.json({ error: "Add a phone number." }, { status: 400 });
  await updateDb((store) => {
    const row = store.travelAgencies.find((item) => item.id === agency.id);
    if (!row) return;
    row.name = String(body.name ?? row.name).trim() || row.name;
    row.ownerName = String(body.owner_name ?? body.ownerName ?? row.ownerName).trim() || row.ownerName;
    row.phone = phone;
    const whatsapp = digits(String(body.whatsapp ?? row.whatsapp));
    row.whatsapp = whatsapp.length >= 10 ? whatsapp : phone;
    row.location = String(body.location ?? row.location).trim() || row.location;
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    if (Number.isFinite(latitude)) row.latitude = latitude;
    if (Number.isFinite(longitude)) row.longitude = longitude;
    row.services = services;
    row.details = String(body.details ?? row.details).trim().slice(0, 500);
  });
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const session = await getSession();
  const db = readDb();
  const agency = agencyFor(db, session);
  if (!agency) return NextResponse.json({ error: "Sign in with the account that registered the agency." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const kind = String(body.kind ?? "") as TravelBookingKind;
  const title = String(body.title ?? "").trim();
  const passenger = String(body.passenger ?? "").trim();
  const status = (STATUSES.includes(body.status) ? body.status : "pending") as TravelBookingStatus;
  const fare = Math.max(0, Math.round(Number(body.fare) || 0));
  if (!KINDS.includes(kind)) return NextResponse.json({ error: "Choose Flight, Train, Bus, or a travel service." }, { status: 400 });
  if (title.length < 2) return NextResponse.json({ error: "Add the route, sector, or service." }, { status: 400 });
  if (passenger.length < 2) return NextResponse.json({ error: "Add the passenger or customer." }, { status: 400 });
  const booking: TravelBooking = {
    id: newId(),
    agencyId: agency.id,
    kind,
    title,
    travelDate: String(body.travel_date ?? body.travelDate ?? "").slice(0, 30),
    passenger,
    status,
    fare,
    notes: String(body.notes ?? "").trim().slice(0, 500),
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => { store.travelBookings.push(booking); });
  return NextResponse.json({ ok: true, id: booking.id });
}
