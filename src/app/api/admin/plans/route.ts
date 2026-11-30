import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({ plans: db.plans, pointsPerRupees: db.settings.pointsPerRupees });
}

export async function PATCH(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (body?.pointsPerRupees != null) {
    const value = Number(body.pointsPerRupees);
    if (!Number.isFinite(value) || value <= 0) return NextResponse.json({ error: "Points rule must be a positive number of rupees per point" }, { status: 400 });
    await updateDb((db) => {
      db.settings.pointsPerRupees = value;
    });
  }
  if (body?.id) {
    await updateDb((db) => {
      const plan = db.plans.find((item) => item.id === body.id);
      if (!plan) return;
      if (body.price != null) plan.price = Number(body.price);
      if (body.productLimit != null) plan.productLimit = Number(body.productLimit);
      if (body.validityDays != null) plan.validityDays = Number(body.validityDays);
      if (typeof body.active === "boolean") plan.active = body.active;
    });
  }
  return NextResponse.json({ plans: readDb().plans });
}
