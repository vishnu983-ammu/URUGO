import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({ agencies: db.travelAgencies });
}

export async function PATCH(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const id = String(body.id ?? "");
  const agency = readDb().travelAgencies.find((item) => item.id === id);
  if (!agency) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const status = body.status === "approved" || body.status === "rejected" || body.status === "pending" ? body.status : agency.status;
  await updateDb((db) => {
    const row = db.travelAgencies.find((item) => item.id === id);
    if (!row) return;
    row.status = status;
    if (typeof body.isVerifiedBadge === "boolean") row.isVerifiedBadge = body.isVerifiedBadge;
    const priority = body.listing_priority ?? body.listingPriority;
    if (priority != null && priority !== "") {
      const rank = Math.round(Number(priority));
      if (Number.isFinite(rank)) row.listingPriority = Math.max(0, Math.min(99, rank));
    }
    if (body.planType === "pro" || body.planType === "free") row.planType = body.planType;
    if (typeof body.isVerified === "boolean") row.isVerified = body.isVerified;
    if (typeof body.verifiedUntil === "string") row.verifiedUntil = body.verifiedUntil.slice(0, 10);
  });
  return NextResponse.json({ ok: true });
}
