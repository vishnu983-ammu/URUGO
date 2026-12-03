import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { todayInKolkata } from "@/lib/pro";
import { requireAdmin, requireSuperAdmin } from "@/lib/session";
import type { FreelancerStatus } from "@/lib/types";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const known = readDb().freelancerSubcategories;
  const planType = body.plan_type ?? body.planType;
  const until = String(body.verified_until ?? body.verifiedUntil ?? "").slice(0, 10);
  if (planType === "pro" && (!/^\d{4}-\d{2}-\d{2}$/.test(until) || until < todayInKolkata())) {
    return NextResponse.json({ error: "A Pro tick needs an end date that is today or later" }, { status: 400 });
  }
  if ((body.is_verified === true || body.isVerified === true) && planType !== "pro") {
    return NextResponse.json({ error: "The verified tick is only granted with a paid Pro plan" }, { status: 400 });
  }
  const badge = body.is_verified_badge ?? body.isVerifiedBadge;
  if (typeof badge === "boolean" && !(await requireSuperAdmin())) {
    return NextResponse.json({ error: "Only the Super Admin can change the verified tick." }, { status: 403 });
  }
  let error = "";
  await updateDb((db) => {
    const current = db.freelancers.find((person) => person.id === id);
    if (!current) {
      error = "notfound";
      return;
    }
    if (body.full_name != null || body.fullName != null) {
      const name = String(body.full_name ?? body.fullName).trim();
      if (name.length < 2) {
        error = "name";
        return;
      }
      current.fullName = name;
    }
    const subcategoryId = body.subcategory_id ?? body.subcategoryId;
    if (subcategoryId != null) {
      if (!known.some((item) => item.id === subcategoryId)) {
        error = "sub";
        return;
      }
      current.subcategoryId = String(subcategoryId);
    }
    if (body.phone != null) current.phone = String(body.phone).trim();
    if (body.whatsapp_number != null || body.whatsappNumber != null) current.whatsappNumber = String(body.whatsapp_number ?? body.whatsappNumber).replace(/\s/g, "");
    if (body.district != null) current.district = String(body.district).trim();
    if (body.locality != null) current.locality = String(body.locality).trim();
    if (body.latitude != null && Number.isFinite(Number(body.latitude))) current.latitude = Number(body.latitude);
    if (body.longitude != null && Number.isFinite(Number(body.longitude))) current.longitude = Number(body.longitude);
    if (body.experience_years != null || body.experienceYears != null) current.experienceYears = Math.max(0, Number(body.experience_years ?? body.experienceYears) || 0);
    if (body.bio != null) current.bio = String(body.bio).trim();
    if (body.profile_photo_url != null || body.profilePhotoUrl != null) {
      const photo = String(body.profile_photo_url ?? body.profilePhotoUrl).trim();
      if (photo.length > 1_800_000) {
        error = "photo";
        return;
      }
      current.profilePhotoUrl = photo;
    }
    if (planType === "pro") {
      current.planType = "pro";
      current.isVerified = true;
      current.verifiedUntil = until;
    }
    if (planType === "free" || body.is_verified === false || body.isVerified === false) {
      current.planType = "free";
      current.isVerified = false;
      current.verifiedUntil = "";
    }
    if (typeof badge === "boolean") current.isVerifiedBadge = badge;
    const priority = body.listing_priority ?? body.listingPriority;
    if (priority != null && priority !== "") {
      const rank = Math.round(Number(priority));
      if (Number.isFinite(rank)) current.listingPriority = Math.max(0, Math.min(99, rank));
    }
    if (typeof body.is_available === "boolean") current.isAvailable = body.is_available;
    if (typeof body.isAvailable === "boolean") current.isAvailable = body.isAvailable;
    if (body.photo_quota != null || body.photoQuota != null) {
      const quota = Number(body.photo_quota ?? body.photoQuota);
      if (Number.isFinite(quota) && quota >= 0) current.photoQuota = quota;
    }
    const status = body.status as FreelancerStatus | undefined;
    if (status === "approved" || status === "rejected" || status === "pending") current.status = status;
  });
  if (error === "notfound") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (error === "name") return NextResponse.json({ error: "Name is required" }, { status: 400 });
  if (error === "sub") return NextResponse.json({ error: "Choose a sub-category" }, { status: 400 });
  if (error === "photo") return NextResponse.json({ error: "Photo is too large" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
