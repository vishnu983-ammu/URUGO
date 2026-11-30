import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { photoAllowance } from "@/lib/media";

export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  const token = String(body?.manage_token ?? "");
  const photos = (Array.isArray(body?.work_photos) ? body.work_photos : []).map(String).filter(Boolean);
  const db = readDb();
  const person = db.freelancers.find((item) => item.manageToken && item.manageToken === token);
  if (!person) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = photoAllowance(person.photoQuota, db.settings.media);
  if (photos.length > limit) return NextResponse.json({ error: "Photo limit reached", code: "photo_limit", limit }, { status: 403 });
  if (photos.some((photo: string) => photo.length > 1_800_000)) return NextResponse.json({ error: "A photo is too large" }, { status: 400 });
  await updateDb((store) => {
    const current = store.freelancers.find((item) => item.id === person.id);
    if (current) current.workPhotos = photos;
  });
  return NextResponse.json({ ok: true, limit });
}
