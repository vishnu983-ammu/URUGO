import { NextResponse } from "next/server";
import { buySellSettings, expireListings } from "@/lib/buy-sell";
import { readDb, updateDb } from "@/lib/db";
import { addDays } from "@/lib/monetization";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  if (expireListings(db.buySellListings)) {
    await updateDb((store) => { expireListings(store.buySellListings); });
  }
  const fresh = readDb();
  return NextResponse.json({ settings: buySellSettings(fresh.settings), listings: fresh.buySellListings });
}

export async function PATCH(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const settingKeys = body.free_trial_days != null || body.freeTrialDays != null || body.paid_fee != null || body.paidFee != null || body.paid_duration_days != null || body.paidDurationDays != null || typeof body.enabled === "boolean";
  if (settingKeys && !body.id) {
    const trial = Math.round(Number(body.free_trial_days ?? body.freeTrialDays));
    const fee = Math.round(Number(body.paid_fee ?? body.paidFee));
    const days = Math.round(Number(body.paid_duration_days ?? body.paidDurationDays));
    if ((body.free_trial_days != null || body.freeTrialDays != null) && (!Number.isFinite(trial) || trial < 1 || trial > 10)) return NextResponse.json({ error: "Free trial duration must be 1 to 10 days." }, { status: 400 });
    if ((body.paid_fee != null || body.paidFee != null) && (!Number.isFinite(fee) || fee < 0)) return NextResponse.json({ error: "Enter the paid fee in rupees." }, { status: 400 });
    if ((body.paid_duration_days != null || body.paidDurationDays != null) && (!Number.isFinite(days) || days < 1 || days > 365)) return NextResponse.json({ error: "Paid duration must be 1 to 365 days." }, { status: 400 });
    await updateDb((db) => {
      const current = buySellSettings(db.settings);
      db.settings.buySell = {
        enabled: typeof body.enabled === "boolean" ? body.enabled : current.enabled,
        freeTrialDays: body.free_trial_days != null || body.freeTrialDays != null ? trial : current.freeTrialDays,
        paidFee: body.paid_fee != null || body.paidFee != null ? fee : current.paidFee,
        paidDurationDays: body.paid_duration_days != null || body.paidDurationDays != null ? days : current.paidDurationDays,
      };
    });
    return NextResponse.json({ ok: true, settings: buySellSettings(readDb().settings) });
  }

  const id = String(body.id ?? "");
  const decision = body.status === "approved" || body.status === "rejected" ? body.status : "";
  if (!id || !decision) return NextResponse.json({ error: "Choose verify or reject." }, { status: 400 });
  const now = new Date().toISOString();
  let error = "";
  await updateDb((db) => {
    const listing = db.buySellListings.find((item) => item.id === id);
    if (!listing) {
      error = "Not found";
      return;
    }
    if (listing.pendingUpgrade) {
      if (decision === "rejected") {
        listing.reason = String(body.reason ?? "").trim().slice(0, 240);
        delete listing.pendingUpgrade;
        return;
      }
      const days = listing.pendingUpgrade.durationDays || buySellSettings(db.settings).paidDurationDays;
      const base = listing.expiresAt && Date.parse(listing.expiresAt) > Date.parse(now) ? listing.expiresAt : now;
      listing.expiresAt = addDays(base, days);
      listing.durationDays = days;
      listing.amount = listing.pendingUpgrade.amount;
      listing.plan = "paid";
      listing.status = "active";
      listing.approvedAt = now;
      delete listing.reason;
      delete listing.pendingUpgrade;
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
    const days = listing.durationDays || buySellSettings(db.settings).paidDurationDays;
    listing.status = "active";
    listing.plan = "paid";
    listing.approvedAt = now;
    listing.expiresAt = addDays(now, days);
    delete listing.reason;
  });
  if (error === "Not found") return NextResponse.json({ error }, { status: 404 });
  if (error) return NextResponse.json({ error }, { status: 409 });
  return NextResponse.json({ ok: true });
}
