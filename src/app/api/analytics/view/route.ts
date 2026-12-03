import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import { addVisit, isVisitType, viewerOwns, visitExists } from "@/lib/visits";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const entityType = String(body?.entityType ?? "");
  const entityId = String(body?.entityId ?? "").trim();
  if (!isVisitType(entityType) || !/^[a-zA-Z0-9:_-]{1,80}$/.test(entityId)) {
    return NextResponse.json({ error: "Unknown listing." }, { status: 400 });
  }
  const db = readDb();
  if (!visitExists(db, entityType, entityId)) return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  const session = await getSession();
  if (session && viewerOwns(db, session, entityType, entityId)) return NextResponse.json({ counted: false });
  await updateDb((store) => addVisit(store, entityType, entityId));
  return NextResponse.json({ counted: true });
}
