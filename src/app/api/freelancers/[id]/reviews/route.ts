import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireCustomer } from "@/lib/session";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in to review" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const stars = Number(body?.stars);
  const comment = String(body?.comment ?? "").trim();
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return NextResponse.json({ error: "Choose a star rating from 1 to 5" }, { status: 400 });
  if (comment.length < 2) return NextResponse.json({ error: "Write a short review" }, { status: 400 });
  if (!readDb().freelancers.some((person) => person.id === id && person.status === "approved")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await updateDb((db) => {
    const existing = db.freelancerReviews.find((review) => review.freelancerId === id && review.customerId === customer.id);
    if (existing) {
      existing.stars = stars;
      existing.comment = comment;
      existing.createdAt = new Date().toISOString();
    } else {
      db.freelancerReviews.push({
        id: newId(),
        freelancerId: id,
        customerId: customer.id,
        customerName: customer.name,
        stars,
        comment,
        createdAt: new Date().toISOString(),
      });
    }
    const mine = db.freelancerReviews.filter((review) => review.freelancerId === id);
    const person = db.freelancers.find((item) => item.id === id);
    if (person) {
      person.reviewCount = mine.length;
      person.rating = Math.round((mine.reduce((sum, review) => sum + review.stars, 0) / mine.length) * 10) / 10;
    }
  });
  return NextResponse.json({ ok: true });
}
