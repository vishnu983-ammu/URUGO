import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { usageGraphs } from "@/lib/usage";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(usageGraphs(readDb()));
}
