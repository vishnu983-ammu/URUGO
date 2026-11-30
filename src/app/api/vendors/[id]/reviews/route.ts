import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireCustomer } from "@/lib/session";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Please sign in to review" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const stars = Number(body?.stars);
  const comment = String(body?.comment ?? "").trim();
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return NextResponse.json({ error: "Choose 1–5 stars" }, { status: 400 });
  }
  if (comment.length < 4) return NextResponse.json({ error: "Write a short review" }, { status: 400 });
  const db = readDb();
  if (!db.vendors.some((v) => v.id === id && v.status === "approved")) {
    return NextResponse.json({ error: "Shop not found" }, { status: 404 });
  }
  if (db.reviews.some((r) => r.vendorId === id && r.customerId === customer.id)) {
    return NextResponse.json({ error: "You already reviewed this shop" }, { status: 409 });
  }
  const review = {
    id: newId(),
    vendorId: id,
    customerId: customer.id,
    customerName: customer.name,
    stars,
    comment,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => {
    store.reviews.push(review);
    const v = store.vendors.find((x) => x.id === id);
    if (v) {
      const all = store.reviews.filter((r) => r.vendorId === id);
      v.ratingCount = all.length;
      v.ratingAvg = Math.round((all.reduce((s, r) => s + r.stars, 0) / all.length) * 10) / 10;
    }
  });
  return NextResponse.json({ review });
}
