import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { verifyPassword } from "@/lib/hash";
import { createSession } from "@/lib/session";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const db = readDb();
  if (email !== db.admin.email || !verifyPassword(password, db.admin.passwordHash)) {
    return NextResponse.json({ error: "Invalid admin credentials" }, { status: 401 });
  }
  await createSession(db.admin.id, "super_admin");
  return NextResponse.json({ ok: true, name: db.admin.name });
}
