import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { addDays } from "@/lib/monetization";
import { expireListings, realEstateSettings } from "@/lib/real-estate";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  if (expireListings(db.realEstateListings)) {
    await updateDb((store) => { expireListings(store.realEstateListings); });
  }
  const fresh = readDb();
  return NextResponse.json({
    settings: realEstateSettings(fresh.settings),
    listings: fresh.realEstateListings,
  });
}

export async function PATCH(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  if (body.fee != null || body.duration_days != null || body.durationDays != null || typeof body.enabled === "boolean") {
    const fee = Math.round(Number(body.fee));
    const days = Math.round(Number(body.duration_days ?? body.durationDays));
    if (body.fee != null && (!Number.isFinite(fee) || fee < 0)) return NextResponse.json({ error: "Enter the ad fee in rupees." }, { status: 400 });
    if ((body.duration_days != null || body.durationDays != null) && (!Number.isFinite(days) || days < 1)) return NextResponse.json({ error: "Duration must be at least 1 day." }, { status: 400 });
    await updateDb((db) => {
      const current = realEstateSettings(db.settings);
      db.settings.realEstate = {
        enabled: typeof body.enabled === "boolean" ? body.enabled : current.enabled,
        fee: body.fee != null ? fee : current.fee,
        durationDays: body.duration_days != null || body.durationDays != null ? days : current.durationDays,
      };
    });
    return NextResponse.json({ ok: true, settings: realEstateSettings(readDb().settings) });
  }

  const id = String(body.id ?? "");
  const decision = body.status === "approved" || body.status === "rejected" ? body.status : "";
  if (!id || !decision) return NextResponse.json({ error: "Choose verify or reject." }, { status: 400 });
  const now = new Date().toISOString();
  let error = "";
  await updateDb((db) => {
    const listing = db.realEstateListings.find((item) => item.id === id);
    if (!listing) {
      error = "Not found";
      return;
    }
    if (listing.pendingRenewal) {
      if (decision === "rejected") {
        listing.reason = String(body.reason ?? "").trim().slice(0, 240);
        delete listing.pendingRenewal;
        return;
      }
      const days = listing.pendingRenewal.durationDays || realEstateSettings(db.settings).durationDays;
      const base = listing.expiresAt && Date.parse(listing.expiresAt) > Date.parse(now) ? listing.expiresAt : now;
      listing.expiresAt = addDays(base, days);
      listing.durationDays = days;
      listing.amount = listing.pendingRenewal.amount;
      listing.status = "active";
      listing.approvedAt = now;
      delete listing.reason;
      delete listing.pendingRenewal;
      return;
    }
    if (listing.status !== "pending") {
      error = "This ad is already decided";
      return;
    }
    if (decision === "rejected") {
      listing.status = "rejected";
      listing.reason = String(body.reason ?? "").trim().slice(0, 240);
      return;
    }
    const days = listing.durationDays || realEstateSettings(db.settings).durationDays;
    listing.status = "active";
    listing.approvedAt = now;
    listing.expiresAt = addDays(now, days);
    delete listing.reason;
  });
  if (error === "Not found") return NextResponse.json({ error }, { status: 404 });
  if (error) return NextResponse.json({ error }, { status: 409 });
  return NextResponse.json({ ok: true });
}
