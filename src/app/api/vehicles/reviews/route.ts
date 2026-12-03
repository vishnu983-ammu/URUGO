import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { getSession } from "@/lib/session";
import type { VehicleReview } from "@/lib/types";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "customer") return NextResponse.json({ error: "Sign in as a customer to rate a driver." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const vehicleId = String(body?.vehicle_id ?? body?.vehicleId ?? "");
  const stars = Math.round(Number(body?.stars));
  if (!vehicleId || stars < 1 || stars > 5) return NextResponse.json({ error: "Choose a star rating from 1 to 5." }, { status: 400 });
  const db = readDb();
  const vehicle = db.nearbyVehicles.find((item) => item.id === vehicleId && item.status === "approved");
  if (!vehicle) return NextResponse.json({ error: "That vehicle is not listed." }, { status: 404 });
  if (vehicle.ownerId === session.userId) return NextResponse.json({ error: "You cannot rate your own vehicle." }, { status: 403 });
  const customer = db.customers.find((item) => item.id === session.userId);
  if (!customer || customer.blocked) return NextResponse.json({ error: "Sign in as a customer to rate a driver." }, { status: 401 });
  await updateDb((store) => {
    const existing = store.vehicleReviews.find((item) => item.vehicleId === vehicleId && item.customerId === customer.id);
    if (existing) {
      existing.stars = stars;
      existing.createdAt = new Date().toISOString();
    } else {
      const review: VehicleReview = { id: newId(), vehicleId, customerId: customer.id, customerName: customer.name, stars, createdAt: new Date().toISOString() };
      store.vehicleReviews.push(review);
    }
    const reviews = store.vehicleReviews.filter((item) => item.vehicleId === vehicleId);
    const row = store.nearbyVehicles.find((item) => item.id === vehicleId);
    if (!row) return;
    row.reviewCount = reviews.length;
    row.rating = reviews.length ? Math.round((reviews.reduce((sum, item) => sum + item.stars, 0) / reviews.length) * 10) / 10 : 0;
  });
  return NextResponse.json({ ok: true });
}
