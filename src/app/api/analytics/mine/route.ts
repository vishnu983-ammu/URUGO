import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import { ownerTraffic } from "@/lib/visits";

export async function GET() {
  const session = await getSession();
  if (!session || (session.role !== "customer" && session.role !== "partner")) {
    return NextResponse.json({ error: "Sign in to see your visit counts." }, { status: 401 });
  }
  const db = readDb();
  return NextResponse.json(ownerTraffic(db, session));
}
