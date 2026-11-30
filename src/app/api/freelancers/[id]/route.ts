import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { distanceKm } from "@/lib/geo";
import { isProVerified } from "@/lib/pro";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const db = readDb();
  const person = db.freelancers.find((item) => item.id === id);
  if (!person || person.status !== "approved") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const reviews = db.freelancerReviews.filter((review) => review.freelancerId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({
    freelancer: {
      ...person,
      manageToken: undefined,
      subcategoryName: db.freelancerSubcategories.find((item) => item.id === person.subcategoryId)?.name ?? "Freelancer",
      distanceKm: Number.isFinite(lat) && Number.isFinite(lng) ? distanceKm(lat, lng, person.latitude, person.longitude) : null,
      proVerified: isProVerified(person),
    },
    reviews,
  });
}
