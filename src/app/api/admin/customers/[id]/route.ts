import { NextResponse } from "next/server";
import { ageFromDob } from "@/lib/age";
import { publicCustomer, readDb, updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const db = readDb();
  const customer = db.customers.find((item) => item.id === id);
  if (!customer) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const points = db.loyaltyLedger.filter((entry) => entry.customerId === id).reduce((sum, entry) => sum + entry.points, 0);
  return NextResponse.json({
    customer: { ...publicCustomer(customer), age: ageFromDob(customer.dob), points },
    claims: db.loyaltyClaims.filter((item) => item.customerId === id),
    reviews: [
      ...db.reviews.filter((item) => item.customerId === id).map((item) => ({ ...item, target: db.vendors.find((shop) => shop.id === item.vendorId)?.name ?? "Shop" })),
      ...db.freelancerReviews.filter((item) => item.customerId === id).map((item) => ({ ...item, target: db.freelancers.find((person) => person.id === item.freelancerId)?.fullName ?? "Freelancer" })),
    ],
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (typeof body?.blocked !== "boolean") return NextResponse.json({ error: "Choose block or unblock" }, { status: 400 });
  let found = false;
  await updateDb((db) => {
    const customer = db.customers.find((item) => item.id === id);
    if (!customer) return;
    customer.blocked = body.blocked;
    if (body.blocked) db.sessions = db.sessions.filter((session) => session.userId !== id);
    found = true;
  });
  if (!found) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
