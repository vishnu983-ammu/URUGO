import { NextResponse } from "next/server";
import { ageFromDob } from "@/lib/age";
import { publicCustomer, readDb } from "@/lib/db";
import { customerPoints, loyaltyEnabled } from "@/lib/loyalty";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ user: null, role: null });
  const db = readDb();
  if ((session.role === "admin" || session.role === "super_admin") && db.admin.id === session.userId) {
    return NextResponse.json({ role: "super_admin", user: { id: db.admin.id, name: db.admin.name, email: db.admin.email } });
  }
  if (session.role === "partner") {
    const partner = db.partners.find((p) => p.id === session.userId);
    if (!partner) return NextResponse.json({ user: null, role: null });
    const vendor = db.vendors.find((v) => v.id === partner.vendorId);
    return NextResponse.json({
      role: "partner",
      user: { id: partner.id, name: partner.name, email: partner.email, phone: partner.phone, vendorId: partner.vendorId, shop: vendor?.name ?? "" },
    });
  }
  const customer = db.customers.find((c) => c.id === session.userId);
  if (!customer || customer.blocked) return NextResponse.json({ user: null, role: null });
  const points = customerPoints(db.loyaltyLedger, customer.id);
  return NextResponse.json({ role: "customer", user: { ...publicCustomer(customer), age: ageFromDob(customer.dob), points }, loyaltyPointsEnabled: loyaltyEnabled(db.settings) });
}
