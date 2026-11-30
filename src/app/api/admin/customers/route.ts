import { NextResponse } from "next/server";
import { ageFromDob } from "@/lib/age";
import { publicCustomer, readDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  const customers = db.customers.map((customer) => {
    const points = db.loyaltyLedger.filter((entry) => entry.customerId === customer.id).reduce((sum, entry) => sum + entry.points, 0);
    return { ...publicCustomer(customer), age: ageFromDob(customer.dob), points };
  });
  return NextResponse.json({ customers });
}
