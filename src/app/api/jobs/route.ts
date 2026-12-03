import { NextResponse } from "next/server";
import { KERALA_DISTRICTS, canonicalDistrict, sameDistrict } from "@/lib/districts";
import { slicePage } from "@/lib/paging";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { expireJobs, freeJobsUsed, isJobCategory, isJobShift, jobSettings, knownDistrict, placeFor, publicJob, publishWindow } from "@/lib/jobs";
import { getSession } from "@/lib/session";
import type { JobPost } from "@/lib/types";

function poster(db: ReturnType<typeof readDb>, session: { userId: string; role: string } | null) {
  if (!session) return null;
  if (session.role === "customer") {
    const customer = db.customers.find((item) => item.id === session.userId && !item.blocked);
    if (!customer) return null;
    return { id: customer.id, role: "customer" as const, name: customer.name, company: "" };
  }
  if (session.role === "partner") {
    const partner = db.partners.find((item) => item.id === session.userId);
    if (!partner) return null;
    const shop = db.vendors.find((item) => item.id === partner.vendorId);
    if (partner.blacklisted || shop?.blacklisted) return null;
    return { id: partner.id, role: "partner" as const, name: partner.name, company: shop?.name ?? "" };
  }
  return null;
}

function digits(value: string) {
  return value.replace(/\D/g, "");
}

export async function GET(request: Request) {
  const session = await getSession();
  const db = readDb();
  if (expireJobs(db.jobPosts)) await updateDb((store) => { expireJobs(store.jobPosts); });
  const fresh = readDb();
  const settings = jobSettings(fresh.settings);
  const owner = poster(fresh, session);
  const { searchParams } = new URL(request.url);
  const district = canonicalDistrict(searchParams.get("district") || "");
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const origin = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : undefined;
  const used = owner?.role === "partner" ? freeJobsUsed(fresh.jobPosts, owner.id, settings.quotaPeriod) : 0;
  const posts = settings.enabled ? fresh.jobPosts.filter((item) => item.status === "active").filter((item) => {
    if (!district || !sameDistrict(item.district, district)) return false;
    if (!q) return true;
    return [item.title, item.company, item.location, item.district, item.category].join(" ").toLowerCase().includes(q);
  }).map((item) => publicJob(item, origin)).sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999)) : [];
  const paged = slicePage(posts, request);
  return NextResponse.json({
    enabled: settings.enabled,
    fee: settings.fee,
    durationDays: settings.durationDays,
    yearlyFreeQuota: settings.yearlyFreeQuota,
    quotaPeriod: settings.quotaPeriod,
    signedIn: Boolean(owner),
    role: owner?.role ?? "",
    companySuggestion: owner?.company ?? "",
    freeRemaining: owner?.role === "partner" ? Math.max(0, settings.yearlyFreeQuota - used) : 0,
    paymentQrUrl: fresh.settings.media?.paymentQrUrl ?? "",
    paymentNote: fresh.settings.media?.paymentNote ?? "",
    paymentUpi: fresh.settings.media?.paymentUpi ?? "",
    districts: KERALA_DISTRICTS.map((item) => item.name),
    posts: paged.items,
    total: paged.total,
    page: paged.page,
    hasMore: paged.hasMore,
    mine: owner ? fresh.jobPosts.filter((item) => item.ownerId === owner.id).map((item) => ({ ...item, receiptUrl: item.receiptUrl ? "saved" : "" })) : [],
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  const db = readDb();
  const owner = poster(db, session);
  if (!owner) return NextResponse.json({ error: "Sign in to post a job vacancy." }, { status: 401 });
  const settings = jobSettings(db.settings);
  if (!settings.enabled) return NextResponse.json({ error: "Job vacancies are turned off." }, { status: 403 });
  if (settings.bannedOwnerIds.includes(owner.id)) return NextResponse.json({ error: "This account cannot post job vacancies." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  if (body.confirm_locked !== true && body.confirmLocked !== true) return NextResponse.json({ error: "Confirm that this post cannot be edited after it is published." }, { status: 400 });
  const title = String(body.title ?? "").trim();
  const company = String(body.company ?? "").trim();
  const location = String(body.location ?? "").trim();
  const district = String(body.district ?? "").trim();
  const category = String(body.category ?? "");
  const shift = String(body.shift ?? "");
  const salary = Math.round(Number(body.salary));
  const qualification = String(body.qualification ?? "").trim();
  const description = String(body.description ?? "").trim();
  const phone = digits(String(body.phone ?? ""));
  const whatsapp = digits(String(body.whatsapp ?? body.phone ?? ""));
  const image = String(body.image_url ?? body.imageUrl ?? "").trim();
  const transactionId = String(body.transaction_id ?? body.transactionId ?? "").trim();
  const receipt = String(body.receipt_url ?? body.receiptUrl ?? "").trim();
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (title.length < 2) return NextResponse.json({ error: "Add the job title or role." }, { status: 400 });
  if (company.length < 2) return NextResponse.json({ error: "Add the company or shop name." }, { status: 400 });
  if (location.length < 2) return NextResponse.json({ error: "Add the town or area." }, { status: 400 });
  if (!knownDistrict(district)) return NextResponse.json({ error: "Choose a Kerala district." }, { status: 400 });
  if (!isJobCategory(category)) return NextResponse.json({ error: "Choose a job category." }, { status: 400 });
  if (!isJobShift(shift)) return NextResponse.json({ error: "Choose full-time, part-time, or shift." }, { status: 400 });
  if (!Number.isFinite(salary) || salary < 1) return NextResponse.json({ error: "Enter the pay in rupees." }, { status: 400 });
  if (qualification.length < 2) return NextResponse.json({ error: "Add the qualification or experience." }, { status: 400 });
  if (description.length < 8) return NextResponse.json({ error: "Add a short job description." }, { status: 400 });
  if (phone.length < 10) return NextResponse.json({ error: "Add a contact phone number." }, { status: 400 });
  if (image && (!image.startsWith("data:image/") || image.length > 900_000)) return NextResponse.json({ error: "Job image is too large." }, { status: 400 });
  const withinQuota = owner.role === "partner" && freeJobsUsed(db.jobPosts, owner.id, settings.quotaPeriod) < settings.yearlyFreeQuota;
  const free = withinQuota || settings.fee === 0;
  if (!free) {
    if (transactionId && transactionId.length < 4) return NextResponse.json({ error: "Enter the full transaction ID" }, { status: 400 });
    if (!receipt && transactionId.length < 4) return NextResponse.json({ error: "Upload a receipt or enter the transaction ID" }, { status: 400 });
    if (receipt.length > 1_200_000) return NextResponse.json({ error: "Receipt image is too large" }, { status: 400 });
  }
  const point = placeFor(district, lat, lng);
  const now = new Date().toISOString();
  const post: JobPost = {
    id: newId(),
    ownerId: owner.id,
    ownerRole: owner.role,
    ownerName: owner.name,
    title,
    company,
    location,
    district,
    lat: point.lat,
    lng: point.lng,
    category,
    shift,
    salary,
    qualification,
    description,
    phone,
    whatsapp: whatsapp.length >= 10 ? whatsapp : phone,
    imageUrl: image,
    status: free ? "active" : "pending_payment",
    usedFreeQuota: withinQuota && settings.fee > 0,
    transactionId: free ? "" : transactionId,
    receiptUrl: free ? "" : receipt,
    amount: free ? 0 : settings.fee,
    durationDays: settings.durationDays,
    expiresAt: "",
    reportCount: 0,
    createdAt: now,
  };
  if (free) publishWindow(post, now);
  await updateDb((store) => { store.jobPosts.push(post); });
  return NextResponse.json({ ok: true, id: post.id, status: post.status, free });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  const db = readDb();
  const owner = poster(db, session);
  if (!owner) return NextResponse.json({ error: "Sign in to manage your job post." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const id = String(body?.id ?? "");
  if (!id || body?.action !== "close") return NextResponse.json({ error: "A posted job cannot be edited. You can only close or remove it." }, { status: 403 });
  const current = db.jobPosts.find((item) => item.id === id && item.ownerId === owner.id);
  if (!current) return NextResponse.json({ error: "That job was not found." }, { status: 404 });
  if (current.status === "closed") return NextResponse.json({ ok: true });
  await updateDb((store) => {
    const row = store.jobPosts.find((item) => item.id === id && item.ownerId === owner.id);
    if (!row) return;
    row.status = "closed";
    row.reason = "Closed by the poster";
  });
  return NextResponse.json({ ok: true });
}
