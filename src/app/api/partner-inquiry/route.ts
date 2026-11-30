import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const businessName = String(body?.businessName ?? "").trim();
  const ownerName = String(body?.ownerName ?? "").trim();
  const phone = String(body?.phone ?? "").replace(/\s+/g, "");
  const address = String(body?.address ?? "").trim();
  const category = String(body?.category ?? "").trim();
  const area = String(body?.area ?? "Cherthala").trim();
  if (businessName.length < 2 || ownerName.length < 2) return NextResponse.json({ error: "Business and owner name are required" }, { status: 400 });
  if (phone.length < 10 || address.length < 6) return NextResponse.json({ error: "Phone and address are required" }, { status: 400 });
  const db = readDb();
  if (!db.categories.some((c) => c.slug === category && c.active)) return NextResponse.json({ error: "Choose a category" }, { status: 400 });
  const request = { id: newId(), businessName, ownerName, phone, address, category, area, status: "pending" as const, createdAt: new Date().toISOString() };
  await updateDb((store) => {
    store.partnerRequests.unshift(request);
  });
  const text = `Partner inquiry: ${businessName}, owner ${ownerName}, ${phone}, ${area}, ${address}, category ${category}`;
  return NextResponse.json({ ok: true, id: request.id, whatsapp: `https://wa.me/919876543210?text=${encodeURIComponent(text)}` });
}
