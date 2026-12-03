import { NextResponse } from "next/server";
import { BUY_SELL_CATEGORIES, buySellSettings, expireListings, listingLive, looksLikeProperty, publicListing, trialEligibility } from "@/lib/buy-sell";
import { slicePage } from "@/lib/paging";
import { readDb, updateDb } from "@/lib/db";
import { canonicalDistrict, textOrCoordinatesDistrict } from "@/lib/districts";
import { newId } from "@/lib/hash";
import { addDays } from "@/lib/monetization";
import { getSession } from "@/lib/session";
import type { BuySellCategory, BuySellListing } from "@/lib/types";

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

function hideReceipt(listing: BuySellListing): BuySellListing {
  return {
    ...listing,
    receiptUrl: listing.receiptUrl ? "saved" : "",
    pendingUpgrade: listing.pendingUpgrade ? { ...listing.pendingUpgrade, receiptUrl: listing.pendingUpgrade.receiptUrl ? "saved" : "" } : undefined,
  };
}

export async function GET(request: Request) {
  const session = await getSession();
  const db = readDb();
  if (expireListings(db.buySellListings)) {
    await updateDb((store) => { expireListings(store.buySellListings); });
  }
  const fresh = readDb();
  const settings = buySellSettings(fresh.settings);
  const owner = poster(fresh, session);
  if (!owner) {
    return NextResponse.json({ signedIn: false, enabled: settings.enabled, listings: [], mine: [] });
  }
  const trial = trialEligibility(fresh.buySellListings, owner.id);
  const districtName = canonicalDistrict(new URL(request.url).searchParams.get("district") || "");
  const listings = slicePage(settings.enabled ? fresh.buySellListings.filter((item) => listingLive(item) && districtName && textOrCoordinatesDistrict(item.location) === districtName).map(publicListing) : [], request);
  const mine = fresh.buySellListings.filter((item) => item.ownerId === owner.id).map(hideReceipt);
  return NextResponse.json({
    signedIn: true,
    enabled: settings.enabled,
    freeTrialDays: settings.freeTrialDays,
    paidFee: settings.paidFee,
    paidDurationDays: settings.paidDurationDays,
    paymentQrUrl: fresh.settings.media?.paymentQrUrl ?? "",
    paymentNote: fresh.settings.media?.paymentNote ?? "",
    paymentUpi: fresh.settings.media?.paymentUpi ?? "",
    trial,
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
  if (!owner) return NextResponse.json({ error: "Sign in to use Buy & Sell." }, { status: 401 });
  const settings = buySellSettings(db.settings);
  if (!settings.enabled) return NextResponse.json({ error: "Buy & Sell is turned off." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const transactionId = String(body.transaction_id ?? body.transactionId ?? "").trim();
  const receipt = String(body.receipt_url ?? body.receiptUrl ?? "").trim();
  if (transactionId && transactionId.length < 4) return NextResponse.json({ error: "Enter the full transaction ID" }, { status: 400 });
  if (receipt.length > 1_800_000) return NextResponse.json({ error: "Receipt image is too large" }, { status: 400 });

  const upgradeId = String(body.upgrade_id ?? body.upgradeId ?? "");
  if (upgradeId) {
    if (!receipt && transactionId.length < 4) return NextResponse.json({ error: "Upload a receipt or enter the transaction ID" }, { status: 400 });
    const current = db.buySellListings.find((item) => item.id === upgradeId && item.ownerId === owner.id);
    if (!current) return NextResponse.json({ error: "That ad was not found." }, { status: 404 });
    if (current.pendingUpgrade || current.status === "pending") return NextResponse.json({ error: "This ad is already waiting for verification." }, { status: 409 });
    await updateDb((store) => {
      const listing = store.buySellListings.find((item) => item.id === upgradeId && item.ownerId === owner.id);
      if (!listing) return;
      listing.pendingUpgrade = { transactionId, receiptUrl: receipt, amount: settings.paidFee, durationDays: settings.paidDurationDays, createdAt: new Date().toISOString() };
    });
    return NextResponse.json({ ok: true, upgrade: true });
  }

  const category = String(body.category ?? "") as BuySellCategory;
  const title = String(body.title ?? "").trim();
  const brand = String(body.brand ?? "").trim();
  const price = Math.round(Number(body.price));
  const location = String(body.location ?? "").trim();
  const description = String(body.description ?? "").trim();
  const phone = digits(String(body.phone ?? ""));
  const whatsapp = digits(String(body.whatsapp ?? body.phone ?? ""));
  const itemType = String(body.item_type ?? body.itemType ?? "").trim();
  const vehicleType = String(body.vehicle_type ?? body.vehicleType ?? "").trim();
  const model = String(body.model ?? "").trim();
  const year = Math.round(Number(body.year));
  const fuel = String(body.fuel ?? "").trim();
  const km = Math.round(Number(body.km));
  const photos: string[] = Array.isArray(body.photos) ? body.photos.map((item: unknown) => String(item)).filter(Boolean).slice(0, 3) : [];
  const plan = body.plan === "paid" ? "paid" : body.plan === "trial" ? "trial" : "";

  if (!BUY_SELL_CATEGORIES.includes(category)) return NextResponse.json({ error: "Choose Vehicles, Mobile Phones, Appliances, Computer Items, or Other." }, { status: 400 });
  if (!plan) return NextResponse.json({ error: "Choose the free trial or the paid ad." }, { status: 400 });
  if (title.length < 3) return NextResponse.json({ error: "Add a title." }, { status: 400 });
  if (brand.length < 2) return NextResponse.json({ error: "Add the brand." }, { status: 400 });
  if (!Number.isFinite(price) || price < 1) return NextResponse.json({ error: "Enter the price in rupees." }, { status: 400 });
  if (location.length < 2) return NextResponse.json({ error: "Add the location." }, { status: 400 });
  if (description.length < 4) return NextResponse.json({ error: "Add a short description." }, { status: 400 });
  if (phone.length < 10) return NextResponse.json({ error: "Add a contact phone number." }, { status: 400 });
  if (photos.some((photo: string) => photo.length > 700_000) || photos.join("").length > 1_800_000) return NextResponse.json({ error: "Photos are too large." }, { status: 400 });
  if (category === "other" && itemType.length < 2) return NextResponse.json({ error: "Add the item or product type." }, { status: 400 });
  if (category === "vehicles") {
    const maxYear = new Date().getFullYear() + 1;
    if (vehicleType.length < 2) return NextResponse.json({ error: "Add the vehicle type." }, { status: 400 });
    if (model.length < 1) return NextResponse.json({ error: "Add the model." }, { status: 400 });
    if (!Number.isFinite(year) || year < 1980 || year > maxYear) return NextResponse.json({ error: "Add a valid year." }, { status: 400 });
    if (fuel.length < 2) return NextResponse.json({ error: "Add the fuel type." }, { status: 400 });
    if (!Number.isFinite(km) || km < 0) return NextResponse.json({ error: "Add the kilometres driven." }, { status: 400 });
  }
  const text = [title, brand, description, location, itemType, vehicleType, model].join(" ");
  if (looksLikeProperty(text)) return NextResponse.json({ error: "Plots, land, houses, villas, and flats belong in Real Estate, not Buy & Sell." }, { status: 400 });

  const now = new Date().toISOString();
  if (plan === "trial") {
    const trial = trialEligibility(db.buySellListings, owner.id);
    if (!trial.eligible) return NextResponse.json({ error: `Free trial used. Next free ad on ${trial.nextFreeAt.slice(0, 10)} (${trial.daysLeft} days left).` }, { status: 403 });
    const listing: BuySellListing = {
      id: newId(),
      ownerId: owner.id,
      ownerRole: owner.role,
      ownerName: owner.name,
      status: "active",
      plan: "trial",
      category,
      title,
      brand,
      price,
      location,
      description,
      phone,
      whatsapp: whatsapp.length >= 10 ? whatsapp : phone,
      photos,
      itemType: category === "other" ? itemType : "",
      vehicleType: category === "vehicles" ? vehicleType : "",
      model: category === "vehicles" ? model : "",
      year: category === "vehicles" ? year : undefined,
      fuel: category === "vehicles" ? fuel : "",
      km: category === "vehicles" ? km : undefined,
      transactionId: "",
      receiptUrl: "",
      amount: 0,
      durationDays: settings.freeTrialDays,
      createdAt: now,
      approvedAt: now,
      expiresAt: addDays(now, settings.freeTrialDays),
      freeUsedAt: now,
    };
    await updateDb((store) => { store.buySellListings.push(listing); });
    return NextResponse.json({ ok: true, id: listing.id, plan: "trial" });
  }

  if (!receipt && transactionId.length < 4) return NextResponse.json({ error: "Upload a receipt or enter the transaction ID" }, { status: 400 });
  const listing: BuySellListing = {
    id: newId(),
    ownerId: owner.id,
    ownerRole: owner.role,
    ownerName: owner.name,
    status: "pending",
    plan: "paid",
    category,
    title,
    brand,
    price,
    location,
    description,
    phone,
    whatsapp: whatsapp.length >= 10 ? whatsapp : phone,
    photos,
    itemType: category === "other" ? itemType : "",
    vehicleType: category === "vehicles" ? vehicleType : "",
    model: category === "vehicles" ? model : "",
    year: category === "vehicles" ? year : undefined,
    fuel: category === "vehicles" ? fuel : "",
    km: category === "vehicles" ? km : undefined,
    transactionId,
    receiptUrl: receipt,
    amount: settings.paidFee,
    durationDays: settings.paidDurationDays,
    createdAt: now,
  };
  await updateDb((store) => { store.buySellListings.push(listing); });
  return NextResponse.json({ ok: true, id: listing.id, plan: "paid" });
}
