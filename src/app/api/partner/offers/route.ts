import { NextResponse } from "next/server";
import { updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requirePartner } from "@/lib/session";

export async function POST(req: Request) {
  const access = await requirePartner();
  if (!access) return NextResponse.json({ error: "Partner sign-in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const title = String(body?.title ?? "").trim();
  const detail = String(body?.detail ?? "").trim();
  if (title.length < 2 || detail.length < 2) return NextResponse.json({ error: "Title and details are required" }, { status: 400 });
  await updateDb((db) => {
    const shop = db.vendors.find((v) => v.id === access.vendor.id);
    if (!shop) return;
    shop.offers.unshift({
      id: newId(),
      title,
      detail,
      active: body?.active !== false,
      startsAt: body?.startsAt ? String(body.startsAt) : undefined,
      endsAt: body?.endsAt ? String(body.endsAt) : undefined,
    });
  });
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request) {
  const access = await requirePartner();
  if (!access) return NextResponse.json({ error: "Partner sign-in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? "");
  let found = false;
  await updateDb((db) => {
    const shop = db.vendors.find((v) => v.id === access.vendor.id);
    const offer = shop?.offers.find((item) => item.id === id);
    if (!offer) return;
    if (typeof body?.active === "boolean") offer.active = body.active;
    if (body?.endsAt != null) offer.endsAt = String(body.endsAt);
    found = true;
  });
  if (!found) return NextResponse.json({ error: "Offer not found on your shop" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
