import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { getSession } from "@/lib/session";
import type { TravelReview } from "@/lib/types";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "customer") return NextResponse.json({ error: "Sign in as a customer to rate an agency." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const agencyId = String(body?.agency_id ?? body?.agencyId ?? "");
  const stars = Math.round(Number(body?.stars));
  if (!agencyId || stars < 1 || stars > 5) return NextResponse.json({ error: "Choose a star rating from 1 to 5." }, { status: 400 });
  const db = readDb();
  const agency = db.travelAgencies.find((item) => item.id === agencyId && item.status === "approved");
  if (!agency) return NextResponse.json({ error: "That agency is not listed." }, { status: 404 });
  if (agency.ownerId === session.userId) return NextResponse.json({ error: "You cannot rate your own agency." }, { status: 403 });
  const customer = db.customers.find((item) => item.id === session.userId);
  if (!customer || customer.blocked) return NextResponse.json({ error: "Sign in as a customer to rate an agency." }, { status: 401 });
  await updateDb((store) => {
    const existing = store.travelReviews.find((item) => item.agencyId === agencyId && item.customerId === customer.id);
    if (existing) {
      existing.stars = stars;
      existing.createdAt = new Date().toISOString();
    } else {
      const review: TravelReview = { id: newId(), agencyId, customerId: customer.id, customerName: customer.name, stars, createdAt: new Date().toISOString() };
      store.travelReviews.push(review);
    }
    const reviews = store.travelReviews.filter((item) => item.agencyId === agencyId);
    const row = store.travelAgencies.find((item) => item.id === agencyId);
    if (!row) return;
    row.reviewCount = reviews.length;
    row.rating = reviews.length ? Math.round((reviews.reduce((sum, item) => sum + item.stars, 0) / reviews.length) * 10) / 10 : 0;
  });
  return NextResponse.json({ ok: true });
}
