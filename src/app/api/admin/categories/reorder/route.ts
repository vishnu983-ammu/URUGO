import { NextResponse } from "next/server";
import { updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const ids = Array.isArray(body?.ids) ? (body.ids as string[]) : [];
  if (ids.length === 0) return NextResponse.json({ error: "ids array required" }, { status: 400 });
  await updateDb((db) => {
    ids.forEach((id, index) => {
      const cat = db.categories.find((c) => c.id === id);
      if (cat) cat.displayOrder = index + 1;
    });
  });
  return NextResponse.json({ ok: true });
}
