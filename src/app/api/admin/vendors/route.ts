import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function GET(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const status = new URL(req.url).searchParams.get("status");
  const db = readDb();
  const vendors = status && ["pending", "approved", "rejected"].includes(status) ? db.vendors.filter((v) => v.status === status) : db.vendors;
  return NextResponse.json({ vendors });
}
