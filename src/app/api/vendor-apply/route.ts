import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const name = String(body.name ?? "").trim();
  const category = String(body.category ?? "").trim();
  const address = String(body.address ?? "").trim();
  const phone = String(body.phone ?? "").replace(/\s+/g, "");
  const whatsapp = String(body.whatsapp ?? phone).replace(/\D/g, "");
  if (name.length < 2) return NextResponse.json({ error: "Shop name required" }, { status: 400 });
  const db = readDb();
  if (!db.categories.some((c) => c.slug === category && c.active)) {
    return NextResponse.json({ error: "Choose a category" }, { status: 400 });
  }
  if (address.length < 6) return NextResponse.json({ error: "Enter address in Cherthala" }, { status: 400 });
  if (phone.length < 10) return NextResponse.json({ error: "Enter a contact number" }, { status: 400 });
  const gallery = Array.isArray(body.gallery) ? (body.gallery as string[]).filter(Boolean).slice(0, 10) : [];
  const vendor = {
    id: newId(),
    name,
    category,
    description: String(body.description ?? "").trim() || `${name} in Cherthala`,
    address,
    area: String(body.area ?? "Cherthala").trim() || "Cherthala",
    lat: Number(body.lat) || 9.6849,
    lng: Number(body.lng) || 76.3375,
    phone,
    whatsapp: whatsapp.startsWith("91") ? whatsapp : `91${whatsapp.slice(-10)}`,
    gallery,
    products: [],
    offers: [],
    status: "pending" as const,
    verified: false,
    isVerifiedBadge: false,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => {
    store.vendors.push(vendor);
  });
  return NextResponse.json({ ok: true, id: vendor.id });
}
