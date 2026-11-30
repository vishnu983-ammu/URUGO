import { NextResponse } from "next/server";
import { matchesAge } from "@/lib/age";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireAdmin } from "@/lib/session";
import type { Gender, NotificationTarget } from "@/lib/types";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ notifications: readDb().notifications });
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const title = String(body?.title ?? "").trim();
  const message = String(body?.body ?? "").trim();
  if (!title || !message) return NextResponse.json({ error: "Title and message required" }, { status: 400 });
  const target: NotificationTarget = {
    all: Boolean(body?.all),
    gender: body?.gender as Gender | undefined,
    ageMin: body?.ageMin != null && body.ageMin !== "" ? Number(body.ageMin) : undefined,
    ageMax: body?.ageMax != null && body.ageMax !== "" ? Number(body.ageMax) : undefined,
    category: body?.category ? String(body.category) : undefined,
  };
  if (!target.all && !target.gender && target.ageMin == null && target.ageMax == null && !target.category) target.all = true;
  const db = readDb();
  if (target.category && !db.categories.some((c) => c.slug === target.category)) {
    return NextResponse.json({ error: "Unknown category" }, { status: 400 });
  }
  const recipientIds = db.customers
    .filter((c) => {
      if (target.all) return true;
      if (target.gender && c.gender !== target.gender) return false;
      if (!matchesAge(c.dob, target.ageMin, target.ageMax)) return false;
      if (target.category && !c.interests.includes(target.category)) return false;
      return true;
    })
    .map((c) => c.id);
  const notification = { id: newId(), title, body: message, target, recipientIds, createdAt: new Date().toISOString() };
  await updateDb((store) => {
    store.notifications.unshift(notification);
  });
  return NextResponse.json({ notification, sent: recipientIds.length });
}
