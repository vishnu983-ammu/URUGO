import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { readServiceFields } from "@/lib/freelancers";
import { newId } from "@/lib/hash";
import { photoAllowance } from "@/lib/media";
import type { Freelancer } from "@/lib/types";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const fullName = String(body?.full_name ?? body?.fullName ?? "").trim();
  const subcategoryId = String(body?.subcategory_id ?? body?.subcategoryId ?? "");
  const phone = String(body?.phone ?? "").trim();
  if (fullName.length < 2) return NextResponse.json({ error: "Full name is required" }, { status: 400 });
  if (!phone) return NextResponse.json({ error: "Phone is required" }, { status: 400 });
  const db = readDb();
  if (!db.freelancerSubcategories.some((item) => item.id === subcategoryId && item.active)) {
    return NextResponse.json({ error: "Choose a trade" }, { status: 400 });
  }
  const service = readServiceFields(body ?? {});
  const allowance = photoAllowance(0, db.settings.media);
  if (service.workPhotos.length > allowance && !body?.payment_screenshot) {
    return NextResponse.json({ error: `The free plan includes ${allowance} work photos`, code: "photo_limit", limit: allowance }, { status: 403 });
  }
  const photos = service.workPhotos.slice(0, allowance);
  const latitude = Number(body?.latitude);
  const longitude = Number(body?.longitude);
  const manageToken = newId();
  const person: Freelancer = {
    id: newId(),
    fullName,
    subcategoryId,
    phone,
    whatsappNumber: String(body?.whatsapp_number ?? phone).replace(/\s/g, ""),
    district: String(body?.district ?? "Alappuzha").trim() || "Alappuzha",
    locality: String(body?.locality ?? "").trim(),
    latitude: Number.isFinite(latitude) ? latitude : 9.6849,
    longitude: Number.isFinite(longitude) ? longitude : 76.3375,
    experienceYears: Math.max(0, Number(body?.experience_years ?? 0) || 0),
    bio: String(body?.bio ?? "").trim(),
    profilePhotoUrl: String(body?.profile_photo_url ?? "").trim(),
    ...service,
    workPhotos: photos,
    photoQuota: 0,
    isVerified: false,
    planType: "free",
    verifiedUntil: "",
    isVerifiedBadge: false,
    rating: 0,
    reviewCount: 0,
    isAvailable: true,
    status: "pending",
    manageToken,
    createdAt: new Date().toISOString(),
  };
  const screenshot = String(body?.payment_screenshot ?? "").trim();
  await updateDb((store) => {
    store.freelancers.push(person);
    if (screenshot) {
      store.photoUpgrades.push({
        id: newId(),
        targetType: "freelancer",
        targetId: person.id,
        targetName: person.fullName,
        screenshotUrl: screenshot,
        status: "pending_approval",
        createdAt: new Date().toISOString(),
      });
    }
  });
  return NextResponse.json({ id: person.id, manageToken, status: person.status });
}
