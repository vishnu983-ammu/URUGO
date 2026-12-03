import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireAdmin } from "@/lib/session";
import { readServiceFields } from "@/lib/freelancers";
import { photoAllowance } from "@/lib/media";
import type { Freelancer, FreelancerStatus } from "@/lib/types";

function statusOf(value: unknown, fallback: FreelancerStatus): FreelancerStatus {
  return value === "approved" || value === "rejected" || value === "pending" ? value : fallback;
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  const freelancers = [...db.freelancers].sort((a, b) => a.fullName.localeCompare(b.fullName));
  return NextResponse.json({ freelancers, subcategories: db.freelancerSubcategories });
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const fullName = String(body?.full_name ?? body?.fullName ?? "").trim();
  const subcategoryId = String(body?.subcategory_id ?? body?.subcategoryId ?? "");
  const phone = String(body?.phone ?? "").trim();
  if (fullName.length < 2) return NextResponse.json({ error: "Name is required" }, { status: 400 });
  if (!phone) return NextResponse.json({ error: "Phone is required" }, { status: 400 });
  const db = readDb();
  if (!db.freelancerSubcategories.some((item) => item.id === subcategoryId)) {
    return NextResponse.json({ error: "Choose a sub-category" }, { status: 400 });
  }
  const photo = String(body?.profile_photo_url ?? body?.profilePhotoUrl ?? "").trim();
  if (photo.length > 1_800_000) return NextResponse.json({ error: "Photo is too large" }, { status: 400 });
  const latitude = Number(body?.latitude);
  const longitude = Number(body?.longitude);
  const service = readServiceFields(body ?? {});
  const allowance = photoAllowance(0, db.settings.media);
  if (service.workPhotos.length > allowance) {
    return NextResponse.json({ error: `Free profiles can include ${allowance} work photos`, code: "photo_limit", limit: allowance }, { status: 403 });
  }
  const person: Freelancer = {
    id: newId(),
    partnerId: body?.partner_id ? String(body.partner_id) : body?.partnerId ? String(body.partnerId) : undefined,
    fullName,
    subcategoryId,
    phone,
    whatsappNumber: String(body?.whatsapp_number ?? body?.whatsappNumber ?? phone).replace(/\s/g, ""),
    district: String(body?.district ?? "Alappuzha").trim() || "Alappuzha",
    locality: String(body?.locality ?? "").trim(),
    latitude: Number.isFinite(latitude) ? latitude : 9.6849,
    longitude: Number.isFinite(longitude) ? longitude : 76.3375,
    experienceYears: Math.max(0, Number(body?.experience_years ?? body?.experienceYears ?? 0) || 0),
    bio: String(body?.bio ?? "").trim(),
    profilePhotoUrl: photo,
    ...service,
    photoQuota: 0,
    isVerified: false,
    planType: "free",
    verifiedUntil: "",
    isVerifiedBadge: false,
    rating: 0,
    reviewCount: 0,
    isAvailable: body?.is_available !== false && body?.isAvailable !== false,
    status: statusOf(body?.status, "approved"),
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => {
    store.freelancers.push(person);
  });
  return NextResponse.json({ freelancer: person });
}
