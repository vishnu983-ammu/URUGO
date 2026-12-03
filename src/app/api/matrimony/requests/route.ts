import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { oppositeGender } from "@/lib/matrimony";
import { getSession } from "@/lib/session";
import type { MatrimonyField, MatrimonyInterest, MatrimonyPhotoRequest, MatrimonyShortlist } from "@/lib/types";

const FIELDS = new Set<MatrimonyField>(["photo", "star", "address"]);

function mine(db: ReturnType<typeof readDb>, session: { userId: string; role: string } | null) {
  if (!session || (session.role !== "customer" && session.role !== "partner")) return null;
  return db.matrimonyProfiles.find((item) => item.ownerId === session.userId && item.status === "approved") ?? null;
}

export async function POST(request: Request) {
  const session = await getSession();
  const db = readDb();
  const profile = mine(db, session);
  if (!profile) return NextResponse.json({ error: "Only a verified Matrimony profile can do that." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const targetId = String(body?.profile_id ?? body?.profileId ?? "");
  const target = db.matrimonyProfiles.find((item) => item.id === targetId && item.status === "approved");
  if (!target || target.id === profile.id) return NextResponse.json({ error: "Choose a listed profile." }, { status: 404 });
  if (target.gender !== oppositeGender(profile.gender)) return NextResponse.json({ error: "Only the opposite gender can be viewed or contacted." }, { status: 403 });
  const kind = String(body?.kind ?? "photo");
  if (kind === "shortlist") {
    const existing = db.matrimonyShortlists.find((item) => item.ownerProfileId === profile.id && item.profileId === target.id);
    await updateDb((store) => {
      if (existing) store.matrimonyShortlists = store.matrimonyShortlists.filter((item) => item.id !== existing.id);
      else store.matrimonyShortlists.push({ id: newId(), ownerProfileId: profile.id, profileId: target.id, createdAt: new Date().toISOString() } satisfies MatrimonyShortlist);
    });
    return NextResponse.json({ ok: true, shortlisted: !existing });
  }
  if (FIELDS.has(kind as MatrimonyField)) {
    const field = kind as MatrimonyField;
    const locked = field === "photo" ? target.photoLocked : field === "star" ? target.starLocked : target.addressLocked;
    if (!locked) return NextResponse.json({ error: "That detail is already visible." }, { status: 409 });
    if (db.matrimonyPhotoRequests.some((item) => item.profileId === target.id && item.requesterProfileId === profile.id && item.field === field && item.status !== "rejected")) {
      return NextResponse.json({ error: "A request is already in progress." }, { status: 409 });
    }
    const row: MatrimonyPhotoRequest = { id: newId(), profileId: target.id, requesterProfileId: profile.id, field, status: "pending", createdAt: new Date().toISOString() };
    await updateDb((store) => { store.matrimonyPhotoRequests.push(row); });
    return NextResponse.json({ ok: true });
  }
  if (kind !== "interest") return NextResponse.json({ error: "Choose a request type." }, { status: 400 });
  if (db.matrimonyInterests.some((item) => item.fromProfileId === profile.id && item.toProfileId === target.id && item.status !== "rejected")) {
    return NextResponse.json({ error: "Interest is already sent." }, { status: 409 });
  }
  const row: MatrimonyInterest = { id: newId(), fromProfileId: profile.id, toProfileId: target.id, status: "pending", mobileShared: false, mobileAnswered: false, createdAt: new Date().toISOString() };
  await updateDb((store) => { store.matrimonyInterests.push(row); });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  const db = readDb();
  const profile = mine(db, session);
  if (!profile) return NextResponse.json({ error: "Only a verified Matrimony profile can do that." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const id = String(body?.id ?? "");
  const decision = body?.status === "accepted" || body?.status === "rejected" ? body.status : "";
  if (!id || !decision) return NextResponse.json({ error: "Choose accept or decline." }, { status: 400 });
  if (body?.kind === "interest") {
    const current = db.matrimonyInterests.find((item) => item.id === id && item.toProfileId === profile.id);
    if (!current) return NextResponse.json({ error: "That interest was not found." }, { status: 404 });
    await updateDb((store) => {
      const row = store.matrimonyInterests.find((item) => item.id === id && item.toProfileId === profile.id);
      if (!row) return;
      if (typeof body.shareMobile === "boolean") {
        row.mobileAnswered = true;
        row.mobileShared = body.shareMobile === true && row.status === "accepted";
        return;
      }
      row.status = decision;
      if (decision === "rejected") {
        row.mobileShared = false;
        row.mobileAnswered = true;
      }
    });
    return NextResponse.json({ ok: true });
  }
  const current = db.matrimonyPhotoRequests.find((item) => item.id === id && item.profileId === profile.id);
  if (!current) return NextResponse.json({ error: "That request was not found." }, { status: 404 });
  await updateDb((store) => {
    const row = store.matrimonyPhotoRequests.find((item) => item.id === id && item.profileId === profile.id);
    if (row) row.status = decision;
  });
  return NextResponse.json({ ok: true });
}
