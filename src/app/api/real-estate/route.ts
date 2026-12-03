import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { canonicalDistrict, textOrCoordinatesDistrict } from "@/lib/districts";
import { newId } from "@/lib/hash";
import { LISTING_TYPES, PROPERTY_CATEGORIES, expireListings, listingLive, publicListing, realEstateSettings } from "@/lib/real-estate";
import { slicePage } from "@/lib/paging";
import { getSession } from "@/lib/session";
import type { RealEstateCategory, RealEstateKind, RealEstateListing } from "@/lib/types";

function poster(db: ReturnType<typeof readDb>, session: { userId: string; role: string } | null) {
  if (!session) return null;
  if (session.role === "customer") {
    const customer = db.customers.find((item) => item.id === session.userId && !item.blocked);
    if (!customer) return null;
    return { id: customer.id, role: "customer" as const, name: customer.name };
  }
  if (session.role === "partner") {
    const partner = db.partners.find((item) => item.id === session.userId);
    if (!partner) return null;
    return { id: partner.id, role: "partner" as const, name: partner.name };
  }
  return null;
}

function digits(value: string) {
  return value.replace(/\D/g, "");
}

export async function GET(request: Request) {
  const session = await getSession();
  let mine: RealEstateListing[] = [];
  const db = readDb();
  const settings = realEstateSettings(db.settings);
  if (expireListings(db.realEstateListings)) {
    await updateDb((store) => { expireListings(store.realEstateListings); });
  }
  const fresh = readDb();
  const owner = poster(fresh, session);
  if (owner) mine = fresh.realEstateListings.filter((item) => item.ownerId === owner.id).map((item) => ({ ...item, receiptUrl: item.receiptUrl ? "saved" : "", pendingRenewal: item.pendingRenewal ? { ...item.pendingRenewal, receiptUrl: item.pendingRenewal.receiptUrl ? "saved" : "" } : undefined }));
  const districtName = canonicalDistrict(new URL(request.url).searchParams.get("district") || "");
  const listings = slicePage(settings.enabled ? fresh.realEstateListings.filter((item) => listingLive(item) && districtName && textOrCoordinatesDistrict(`${item.location} ${item.area}`) === districtName).map(publicListing) : [], request);
  return NextResponse.json({
    enabled: settings.enabled,
    fee: settings.fee,
    durationDays: settings.durationDays,
    paymentQrUrl: fresh.settings.media?.paymentQrUrl ?? "",
    paymentNote: fresh.settings.media?.paymentNote ?? "",
    paymentUpi: fresh.settings.media?.paymentUpi ?? "",
    signedIn: Boolean(owner),
    listings: listings.items,
    total: listings.total,
    page: listings.page,
    hasMore: listings.hasMore,
    mine,
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  const db = readDb();
  const owner = poster(db, session);
  if (!owner) return NextResponse.json({ error: "Sign in to post a property ad." }, { status: 401 });
  const settings = realEstateSettings(db.settings);
  if (!settings.enabled) return NextResponse.json({ error: "Real Estate ads are turned off." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const transactionId = String(body.transaction_id ?? body.transactionId ?? "").trim();
  const receipt = String(body.receipt_url ?? body.receiptUrl ?? "").trim();
  if (transactionId && transactionId.length < 4) return NextResponse.json({ error: "Enter the full transaction ID" }, { status: 400 });
  if (!receipt && transactionId.length < 4) return NextResponse.json({ error: "Upload a receipt or enter the transaction ID" }, { status: 400 });
  if (receipt.length > 1_800_000) return NextResponse.json({ error: "Receipt image is too large" }, { status: 400 });

  const renewId = String(body.renew_id ?? body.renewId ?? "");
  if (renewId) {
    const current = db.realEstateListings.find((item) => item.id === renewId && item.ownerId === owner.id);
    if (!current) return NextResponse.json({ error: "That listing was not found." }, { status: 404 });
    if (current.pendingRenewal || current.status === "pending") return NextResponse.json({ error: "This ad is already waiting for verification." }, { status: 409 });
    await updateDb((store) => {
      const listing = store.realEstateListings.find((item) => item.id === renewId && item.ownerId === owner.id);
      if (!listing) return;
      listing.pendingRenewal = { transactionId, receiptUrl: receipt, amount: settings.fee, durationDays: settings.durationDays, createdAt: new Date().toISOString() };
    });
    return NextResponse.json({ ok: true, renewal: true });
  }

  const listingType = String(body.listing_type ?? body.listingType ?? "") as RealEstateKind;
  const propertyCategory = String(body.property_category ?? body.propertyCategory ?? "") as RealEstateCategory;
  const title = String(body.title ?? "").trim();
  const price = Math.round(Number(body.price));
  const location = String(body.location ?? "").trim();
  const area = String(body.area ?? "").trim();
  const description = String(body.description ?? "").trim();
  const phone = digits(String(body.phone ?? ""));
  const whatsapp = digits(String(body.whatsapp ?? body.phone ?? ""));
  const photos: string[] = Array.isArray(body.photos) ? body.photos.map((item: unknown) => String(item)).filter(Boolean).slice(0, 3) : [];
  if (!LISTING_TYPES.includes(listingType)) return NextResponse.json({ error: "Choose Sale, Rent, or Lease." }, { status: 400 });
  if (!PROPERTY_CATEGORIES.includes(propertyCategory)) return NextResponse.json({ error: "Choose a property category." }, { status: 400 });
  if (title.length < 3) return NextResponse.json({ error: "Add a title." }, { status: 400 });
  if (!Number.isFinite(price) || price < 1) return NextResponse.json({ error: "Enter the price in rupees." }, { status: 400 });
  if (location.length < 2) return NextResponse.json({ error: "Add the location." }, { status: 400 });
  if (area.length < 1) return NextResponse.json({ error: "Add the area." }, { status: 400 });
  if (description.length < 4) return NextResponse.json({ error: "Add a short description." }, { status: 400 });
  if (phone.length < 10) return NextResponse.json({ error: "Add a contact phone number." }, { status: 400 });
  if (photos.some((photo: string) => photo.length > 700_000) || photos.join("").length > 1_800_000) return NextResponse.json({ error: "Property photos are too large." }, { status: 400 });

  const listing: RealEstateListing = {
    id: newId(),
    ownerId: owner.id,
    ownerRole: owner.role,
    ownerName: owner.name,
    status: "pending",
    listingType,
    propertyCategory,
    title,
    price,
    location,
    area,
    description,
    phone,
    whatsapp: whatsapp.length >= 10 ? whatsapp : phone,
    photos,
    transactionId,
    receiptUrl: receipt,
    amount: settings.fee,
    durationDays: settings.durationDays,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => {
    store.realEstateListings.push(listing);
  });
  return NextResponse.json({ ok: true, id: listing.id });
}
