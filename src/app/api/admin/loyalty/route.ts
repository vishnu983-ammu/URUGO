import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({ claims: db.loyaltyClaims, ledger: db.loyaltyLedger, pointsPerRupees: db.settings.pointsPerRupees });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? "");
  const action = body?.action === "approve" ? "approved" : body?.action === "reject" ? "rejected" : "";
  if (!action) return NextResponse.json({ error: "Approve or reject" }, { status: 400 });
  let error = "";
  await updateDb((db) => {
    const claim = db.loyaltyClaims.find((item) => item.id === id);
    if (!claim || claim.status !== "pending") {
      error = "Claim is not pending";
      return;
    }
    claim.status = action;
    claim.decidedAt = new Date().toISOString();
    claim.decidedBy = admin.id;
    claim.note = body?.note ? String(body.note).slice(0, 200) : undefined;
    if (action === "approved") {
      db.loyaltyLedger.push({
        id: newId(),
        customerId: claim.customerId,
        claimId: claim.id,
        vendorId: claim.vendorId,
        points: claim.points,
        billAmount: claim.billAmount,
        createdAt: claim.decidedAt,
      });
    }
  });
  if (error) return NextResponse.json({ error }, { status: 409 });
  return NextResponse.json({ ok: true });
}
