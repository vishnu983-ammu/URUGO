import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { vehicleChannels } from "@/lib/vehicles";

function channelsOf(callEnabled: boolean, whatsappEnabled: boolean) {
  if (!callEnabled && !whatsappEnabled) return null;
  return { callEnabled, whatsappEnabled };
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({ channels: vehicleChannels(db.settings), vehicles: db.nearbyVehicles });
}

export async function PATCH(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  if (body.global === true) {
    const current = vehicleChannels(readDb().settings);
    const next = channelsOf(
      typeof body.callEnabled === "boolean" ? body.callEnabled : current.callEnabled,
      typeof body.whatsappEnabled === "boolean" ? body.whatsappEnabled : current.whatsappEnabled,
    );
    if (!next) return NextResponse.json({ error: "Keep Call or WhatsApp available." }, { status: 400 });
    await updateDb((db) => { db.settings.vehicles = next; });
    return NextResponse.json({ ok: true, channels: next });
  }
  const id = String(body.id ?? "");
  const vehicle = readDb().nearbyVehicles.find((item) => item.id === id);
  if (!vehicle) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const callEnabled = typeof body.callEnabled === "boolean" ? body.callEnabled : vehicle.callEnabled;
  const whatsappEnabled = typeof body.whatsappEnabled === "boolean" ? body.whatsappEnabled : vehicle.whatsappEnabled;
  if (!callEnabled && !whatsappEnabled) return NextResponse.json({ error: "Keep Call or WhatsApp available for this vehicle." }, { status: 400 });
  const status = body.status === "approved" || body.status === "rejected" || body.status === "pending" ? body.status : vehicle.status;
  await updateDb((db) => {
    const row = db.nearbyVehicles.find((item) => item.id === id);
    if (!row) return;
    row.status = status;
    row.callEnabled = callEnabled;
    row.whatsappEnabled = whatsappEnabled;
    if (typeof body.available === "boolean") row.available = body.available;
    if (typeof body.isVerifiedBadge === "boolean") row.isVerifiedBadge = body.isVerifiedBadge;
  });
  return NextResponse.json({ ok: true });
}
