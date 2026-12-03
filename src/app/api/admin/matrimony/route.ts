import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { hasPrivateFiles, matrimonySettings } from "@/lib/matrimony";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({
    settings: matrimonySettings(db.settings),
    queue: db.matrimonyProfiles.filter((item) => item.status === "pending" || item.status === "pending_payment"),
    profiles: db.matrimonyProfiles,
  });
}

export async function PATCH(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  if (body.settings === true) {
    const mode = body.mode === "paid" ? "paid" : body.mode === "free" ? "free" : "";
    const fee = Math.round(Number(body.fee));
    const days = Math.round(Number(body.promo_days ?? body.promoDays));
    const count = Math.round(Number(body.promo_free_count ?? body.promoFreeCount));
    if (body.fee != null && (!Number.isFinite(fee) || fee < 0)) return NextResponse.json({ error: "Enter the fee in rupees." }, { status: 400 });
    if ((body.promo_days != null || body.promoDays != null) && (!Number.isFinite(days) || days < 0 || days > 365)) return NextResponse.json({ error: "Promo days must be 0 to 365." }, { status: 400 });
    if ((body.promo_free_count != null || body.promoFreeCount != null) && (!Number.isFinite(count) || count < 0)) return NextResponse.json({ error: "Enter how many free profiles to allow." }, { status: 400 });
    await updateDb((db) => {
      const current = matrimonySettings(db.settings);
      const promoEnabled = typeof body.promoEnabled === "boolean" ? body.promoEnabled : current.promoEnabled;
      db.settings.matrimony = {
        enabled: typeof body.enabled === "boolean" ? body.enabled : current.enabled,
        mode: mode || current.mode,
        fee: body.fee != null ? fee : current.fee,
        promoEnabled,
        promoDays: body.promo_days != null || body.promoDays != null ? days : current.promoDays,
        promoStartedAt: promoEnabled && !current.promoStartedAt ? new Date().toISOString() : current.promoStartedAt,
        promoFreeCount: body.promo_free_count != null || body.promoFreeCount != null ? count : current.promoFreeCount,
        lockStar: typeof body.lockStar === "boolean" ? body.lockStar : current.lockStar,
        lockAddress: typeof body.lockAddress === "boolean" ? body.lockAddress : current.lockAddress,
        lockPhoto: typeof body.lockPhoto === "boolean" ? body.lockPhoto : current.lockPhoto,
        lockMobile: true,
      };
    });
    return NextResponse.json({ ok: true, settings: matrimonySettings(readDb().settings) });
  }
  const id = String(body.id ?? "");
  const profile = readDb().matrimonyProfiles.find((item) => item.id === id);
  if (!profile) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (body.payment === "approved" || body.payment === "rejected") {
    if (profile.status !== "pending_payment") return NextResponse.json({ error: "This payment is already decided." }, { status: 409 });
    if (body.payment === "approved" && !hasPrivateFiles(profile)) return NextResponse.json({ error: "Proof and selfie are missing, so this cannot enter verification." }, { status: 400 });
    await updateDb((db) => {
      const row = db.matrimonyProfiles.find((item) => item.id === id);
      if (!row) return;
      row.status = body.payment === "approved" ? "pending" : "rejected";
      if (body.payment === "rejected") row.reason = String(body.reason ?? "").trim().slice(0, 240);
    });
    return NextResponse.json({ ok: true });
  }
  const decision = body.status === "approved" || body.status === "rejected" || body.status === "blocked" ? body.status : "";
  if (!decision) return NextResponse.json({ error: "Choose approve, reject, or block." }, { status: 400 });
  if (decision === "approved" && !hasPrivateFiles(profile)) return NextResponse.json({ error: "Proof and selfie are required before approval." }, { status: 400 });
  await updateDb((db) => {
    const row = db.matrimonyProfiles.find((item) => item.id === id);
    if (!row) return;
    row.status = decision;
    row.reason = decision === "approved" ? "" : String(body.reason ?? "").trim().slice(0, 240);
    if (decision === "approved") row.approvedAt = new Date().toISOString();
  });
  return NextResponse.json({ ok: true });
}
