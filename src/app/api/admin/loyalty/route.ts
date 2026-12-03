import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { formatShopCode, loyaltyEnabled, partnerPoints } from "@/lib/loyalty";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({
    claims: db.loyaltyClaims,
    ledger: db.loyaltyLedger,
    pointsPerRupees: db.settings.pointsPerRupees,
    loyaltyPointsEnabled: loyaltyEnabled(db.settings),
    categories: db.categories.map((category) => ({ id: category.id, name: category.name, loyaltyPoints: category.loyaltyPoints ?? 0 })),
    shops: db.vendors.filter((vendor) => vendor.status === "approved").map((vendor) => ({
      id: vendor.id,
      name: vendor.name,
      shopCode: formatShopCode(vendor.shopCode),
      partnerPoints: partnerPoints(db.loyaltyLedger, vendor.id),
      products: vendor.products.map((product) => ({ id: product.id, name: product.name, loyaltyPoints: product.loyaltyPoints ?? 0 })),
    })),
  });
}

export async function PATCH(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  let error = "";
  await updateDb((db) => {
    if (typeof body.loyaltyPointsEnabled === "boolean") db.settings.loyaltyPointsEnabled = body.loyaltyPointsEnabled;
    if (body.categoryId) {
      const category = db.categories.find((item) => item.id === body.categoryId);
      const points = Number(body.loyaltyPoints);
      if (!category || !Number.isInteger(points) || points < 0) {
        error = "Enter category points as a whole number";
        return;
      }
      category.loyaltyPoints = points;
    }
    if (body.vendorId && body.productId) {
      const vendor = db.vendors.find((item) => item.id === body.vendorId);
      const product = vendor?.products.find((item) => item.id === body.productId);
      const points = Number(body.loyaltyPoints);
      if (!product || !Number.isInteger(points) || points < 0) {
        error = "Enter product points as a whole number";
        return;
      }
      product.loyaltyPoints = points;
    }
  });
  if (error) return NextResponse.json({ error }, { status: 400 });
  return NextResponse.json({ ok: true });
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
