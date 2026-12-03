import { NextResponse } from "next/server";
import { KERALA_DISTRICTS, canonicalDistrict, sameDistrict } from "@/lib/districts";
import { distanceKm } from "@/lib/geo";
import { slicePage } from "@/lib/paging";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireCustomer } from "@/lib/session";
import { BLOOD_GROUPS, type BloodDonor, type BloodGroup } from "@/lib/types";

const DISTRICTS = new Set(KERALA_DISTRICTS.map((item) => item.name));

function profileOf(customer: { name: string; phone: string; district?: string; location?: { district: string } }) {
  return {
    fullName: customer.name.trim(),
    phoneNumber: customer.phone.trim(),
    district: (customer.district || customer.location?.district || "").trim(),
  };
}

function isAnonymous(donor: BloodDonor) {
  return donor.anonymous === true || donor.showNamePublicly !== true;
}

export function contactModes(donor: BloodDonor) {
  const chosen = typeof donor.contactRequest === "boolean" || typeof donor.contactCall === "boolean" || typeof donor.contactWhatsapp === "boolean";
  if (!chosen) {
    const hidden = isAnonymous(donor);
    return { request: hidden, call: !hidden, whatsapp: false };
  }
  return {
    request: donor.contactRequest === true,
    call: donor.contactCall === true,
    whatsapp: donor.contactWhatsapp === true,
  };
}

function whatsappLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.length === 10 ? `91${digits}` : digits.length === 11 && digits.startsWith("0") ? `91${digits.slice(1)}` : digits;
  return local.length >= 12 ? `https://wa.me/${local}` : "";
}

function present(donor: BloodDonor) {
  return {
    user_id: donor.userId,
    full_name: donor.fullName,
    phone_number: donor.phoneNumber,
    district: donor.district,
    town: donor.town ?? "",
    age: donor.age ?? 0,
    blood_group: donor.bloodGroup,
    consent_given: donor.consentGiven,
    show_name_publicly: !isAnonymous(donor),
    anonymous: isAnonymous(donor),
    available: donor.available !== false,
    contact_request: contactModes(donor).request,
    contact_call: contactModes(donor).call,
    contact_whatsapp: contactModes(donor).whatsapp,
    updated_at: donor.updatedAt,
  };
}

function directoryCard(donor: BloodDonor, reveal: boolean, self: boolean) {
  const hidden = isAnonymous(donor);
  const modes = contactModes(donor);
  const digits = donor.phoneNumber.replace(/\D/g, "");
  const shareNumber = modes.call || (modes.request && reveal);
  return {
    id: donor.id,
    anonymous: hidden,
    full_name: hidden ? "" : donor.fullName,
    district: donor.district,
    town: donor.town ?? "",
    age: donor.age ?? 0,
    blood_group: donor.bloodGroup,
    available: donor.available !== false,
    call: shareNumber && digits ? `tel:${digits}` : "",
    whatsapp: modes.whatsapp ? whatsappLink(donor.phoneNumber) : "",
    request: modes.request && !self ? (reveal ? "approved" : "needed") : "",
  };
}

export async function GET(request: Request) {
  const customer = await requireCustomer();
  const db = readDb();
  const { searchParams } = new URL(request.url);
  const group = searchParams.get("group") || "";
  const district = canonicalDistrict(searchParams.get("district") || "");
  const town = (searchParams.get("town") || "").trim().toLowerCase();
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const origin = Number.isFinite(lat) && Number.isFinite(lng) && lat >= 8 && lat <= 13 && lng >= 74 && lng <= 78.6 ? { lat, lng } : null;
  const donor = customer ? db.bloodDonors.find((row) => row.userId === customer.id) ?? null : null;
  const approved = new Set(customer ? db.bloodRequests.filter((row) => row.requesterId === customer.id && row.status === "approved").map((row) => row.donorId) : []);
  const pending = new Set(customer ? db.bloodRequests.filter((row) => row.requesterId === customer.id && row.status === "pending").map((row) => row.donorId) : []);
  const directory = db.bloodDonors.filter((row) => row.consentGiven && row.available !== false).filter((row) => {
    if (group && row.bloodGroup !== group) return false;
    if (!district || !sameDistrict(row.district, district)) return false;
    if (town && !`${row.town ?? ""} ${row.district}`.toLowerCase().includes(town)) return false;
    return true;
  }).map((row) => {
    const spot = KERALA_DISTRICTS.find((item) => item.name === row.district);
    const km = origin && spot ? Math.round(distanceKm(origin.lat, origin.lng, spot.lat, spot.lng) * 10) / 10 : null;
    return { row, km };
  }).sort((a, b) => (a.km ?? 99999) - (b.km ?? 99999) || (a.row.town ?? "").localeCompare(b.row.town ?? "") || a.row.district.localeCompare(b.row.district)).map(({ row, km }) => {
    const card = directoryCard(row, approved.has(row.id), Boolean(customer) && row.userId === customer?.id);
    if (pending.has(row.id) && card.request === "needed") card.request = "pending";
    return { ...card, distance_km: km };
  });
  const incoming = donor ? db.bloodRequests.filter((row) => row.donorId === donor.id).map((row) => ({
    id: row.id,
    status: row.status,
    createdAt: row.createdAt,
  })) : [];
  const paged = slicePage(directory, request);
  return NextResponse.json({ signedIn: Boolean(customer), profile: customer ? profileOf(customer) : null, donor: donor ? present(donor) : null, directory: paged.items, total: paged.total, page: paged.page, hasMore: paged.hasMore, incoming, districts: KERALA_DISTRICTS.map((item) => item.name) });
}

export async function PUT(request: Request) {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in as a registered user." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const bloodGroup = String(body.blood_group ?? body.bloodGroup ?? "");
  const consent = body.consent_given === true || body.consentGiven === true || body.is_consent_checked === true;
  const anonymous = body.anonymous === true || body.show_name_publicly === false || body.showNamePublicly === false;
  const available = body.available !== false && body.is_available !== false;
  const age = Math.round(Number(body.age));
  const town = String(body.town ?? "").trim().slice(0, 80);
  const requestedDistrict = String(body.district ?? "").trim();
  if (!BLOOD_GROUPS.includes(bloodGroup as BloodGroup)) {
    return NextResponse.json({ error: "Choose a blood group." }, { status: 400 });
  }
  if (!consent) return NextResponse.json({ error: "Consent is required before saving." }, { status: 400 });
  if (!Number.isFinite(age) || age < 18 || age > 65) return NextResponse.json({ error: "Age must be from 18 to 65." }, { status: 400 });
  if (town.length < 2) return NextResponse.json({ error: "Add your town or location." }, { status: 400 });
  const contactRequest = body.contact_request === true || body.contactRequest === true;
  const contactCall = body.contact_call === true || body.contactCall === true;
  const contactWhatsapp = body.contact_whatsapp === true || body.contactWhatsapp === true;
  if (!contactRequest && !contactCall && !contactWhatsapp) {
    return NextResponse.json({ error: "Choose at least one contact mode." }, { status: 400 });
  }
  const profile = profileOf(customer);
  const district = DISTRICTS.has(requestedDistrict) ? requestedDistrict : profile.district;
  if (!DISTRICTS.has(district)) return NextResponse.json({ error: "Choose a Kerala district." }, { status: 400 });
  if (profile.fullName.length < 2 || profile.phoneNumber.length < 8) {
    return NextResponse.json({ error: "Your profile needs a name and mobile number first." }, { status: 400 });
  }
  const now = new Date().toISOString();
  let saved: BloodDonor | null = null;
  await updateDb((db) => {
    const existing = db.bloodDonors.find((row) => row.userId === customer.id);
    const next: BloodDonor = {
      id: existing?.id ?? newId(),
      userId: customer.id,
      fullName: profile.fullName,
      phoneNumber: profile.phoneNumber,
      district,
      town,
      age,
      bloodGroup: bloodGroup as BloodGroup,
      consentGiven: true,
      showNamePublicly: !anonymous,
      anonymous,
      available,
      contactRequest,
      contactCall,
      contactWhatsapp,
      updatedAt: now,
    };
    db.bloodDonors = db.bloodDonors.filter((row) => row.userId !== customer.id);
    db.bloodDonors.push(next);
    saved = next;
  });
  return NextResponse.json({ donor: saved ? present(saved) : null });
}
