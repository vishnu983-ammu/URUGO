import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { KERALA_DISTRICTS, canonicalDistrict, sameDistrict } from "@/lib/districts";
import { slicePage } from "@/lib/paging";
import { newId } from "@/lib/hash";
import { biodataFrom, hasPrivateFiles, matrimonySettings, oppositeGender, publicCard, registrationOffer } from "@/lib/matrimony";
import { getSession } from "@/lib/session";
import type { MatrimonyField, MatrimonyGender, MatrimonyProfile } from "@/lib/types";

const DISTRICTS = new Set(KERALA_DISTRICTS.map((item) => item.name));

function owner(db: ReturnType<typeof readDb>, session: { userId: string; role: string } | null) {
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

function fileOk(value: string, label: string) {
  if (!value.startsWith("data:image/") && !value.startsWith("data:application/pdf")) return `${label} is required.`;
  if (value.length < 32) return `${label} is required.`;
  if (value.length > 1_200_000) return `${label} is too large.`;
  return "";
}

function ownerView(profile: MatrimonyProfile) {
  return { ...profile, proofUrl: profile.proofUrl ? "saved" : "", selfieUrl: profile.selfieUrl ? "saved" : "", receiptUrl: profile.receiptUrl ? "saved" : "" };
}

export async function GET(request: Request) {
  const session = await getSession();
  const db = readDb();
  const person = owner(db, session);
  const mine = person
    ? db.matrimonyProfiles.find((item) => item.ownerId === person.id && item.status !== "rejected")
      ?? [...db.matrimonyProfiles].reverse().find((item) => item.ownerId === person.id)
      ?? null
    : null;
  const settings = matrimonySettings(db.settings);
  const base = {
    signedIn: Boolean(person),
    access: !person ? "guest" : !mine ? "unregistered" : mine.status === "approved" ? "approved" : mine.status,
    offer: registrationOffer(db.settings, db.matrimonyProfiles),
    enabled: settings.enabled,
    privacy: { lockStar: settings.lockStar, lockAddress: settings.lockAddress, lockPhoto: settings.lockPhoto, lockMobile: true },
    districts: KERALA_DISTRICTS.map((item) => item.name),
    paymentQrUrl: db.settings.media?.paymentQrUrl ?? "",
    paymentNote: db.settings.media?.paymentNote ?? "",
    paymentUpi: db.settings.media?.paymentUpi ?? "",
  };
  if (!person || !mine || mine.status !== "approved") {
    return NextResponse.json({ ...base, profiles: [], total: 0, page: 1, hasMore: false, alerts: 0, activity: emptyActivity(), mine: mine ? ownerView(mine) : null });
  }
  const { searchParams } = new URL(request.url);
  const district = (searchParams.get("district") || "").trim();
  const education = (searchParams.get("education") || "").trim().toLowerCase();
  const profession = (searchParams.get("profession") || "").trim().toLowerCase();
  const religion = (searchParams.get("religion") || "").trim().toLowerCase();
  const caste = (searchParams.get("caste") || "").trim().toLowerCase();
  const star = (searchParams.get("star") || "").trim().toLowerCase();
  const marital = (searchParams.get("marital") || "").trim().toLowerCase();
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const ageMin = Number(searchParams.get("ageMin"));
  const ageMax = Number(searchParams.get("ageMax"));
  const heightMin = Number(searchParams.get("heightMin"));
  const heightMax = Number(searchParams.get("heightMax"));
  const want = oppositeGender(mine.gender);
  const nameOf = (id: string) => db.matrimonyProfiles.find((item) => item.id === id)?.name ?? "Member";
  const requests = db.matrimonyPhotoRequests;
  const interests = db.matrimonyInterests.filter((item) => item.fromProfileId === mine.id || item.toProfileId === mine.id);
  const shortlisted = new Set(db.matrimonyShortlists.filter((item) => item.ownerProfileId === mine.id).map((item) => item.profileId));
  const heightOf = (value: string) => {
    const found = value.match(/\d+(\.\d+)?/);
    return found ? Number(found[0]) : 0;
  };
  const catalogue = db.matrimonyProfiles.filter((item) => item.status === "approved" && item.id !== mine.id && item.gender === want).sort((a, b) => a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
  const toCard = (item: MatrimonyProfile) => {
    const sent = interests.find((row) => row.fromProfileId === mine.id && row.toProfileId === item.id);
    const granted = (field: MatrimonyField) => requests.some((row) => row.profileId === item.id && row.requesterProfileId === mine.id && row.field === field && row.status === "accepted");
    const pending = requests.filter((row) => row.profileId === item.id && row.requesterProfileId === mine.id && row.status === "pending").map((row) => row.field);
    return publicCard(item, {
      photo: granted("photo"),
      star: granted("star"),
      address: granted("address"),
      phone: sent?.status === "accepted" && sent.mobileShared ? item.phone : "",
      interest: sent?.status ?? "none",
      shortlisted: shortlisted.has(item.id),
      pending,
    });
  };
  const profiles = catalogue.filter((item) => {
    if (district !== "*" && !sameDistrict(item.district, canonicalDistrict(district))) return false;
    if (education && !item.education.toLowerCase().includes(education)) return false;
    if (profession && !item.profession.toLowerCase().includes(profession)) return false;
    if (religion && !item.religion.toLowerCase().includes(religion)) return false;
    if (caste && !item.caste.toLowerCase().includes(caste)) return false;
    if (star && item.star.toLowerCase() !== star) return false;
    if (marital && item.maritalStatus.toLowerCase() !== marital) return false;
    if (Number.isFinite(ageMin) && ageMin > 0 && item.age < ageMin) return false;
    if (Number.isFinite(ageMax) && ageMax > 0 && item.age > ageMax) return false;
    const height = heightOf(item.height);
    if (Number.isFinite(heightMin) && heightMin > 0 && height < heightMin) return false;
    if (Number.isFinite(heightMax) && heightMax > 0 && height > heightMax) return false;
    if (q && ![item.name, item.education, item.profession, item.religion, item.caste, item.district, item.about].join(" ").toLowerCase().includes(q)) return false;
    return true;
  }).map(toCard);
  const incomingRequests = requests.filter((item) => item.profileId === mine.id);
  const outgoingRequests = requests.filter((item) => item.requesterProfileId === mine.id);
  const activity = {
    pending: [
      ...interests.filter((item) => item.status === "pending").map((item) => ({ id: item.id, kind: "interest", direction: item.fromProfileId === mine.id ? "sent" : "received", name: nameOf(item.fromProfileId === mine.id ? item.toProfileId : item.fromProfileId), profileId: item.fromProfileId === mine.id ? item.toProfileId : item.fromProfileId, status: item.status })),
      ...[...incomingRequests, ...outgoingRequests].filter((item) => item.status === "pending").map((item) => ({ id: item.id, kind: item.field, direction: item.requesterProfileId === mine.id ? "sent" : "received", name: nameOf(item.requesterProfileId === mine.id ? item.profileId : item.requesterProfileId), profileId: item.requesterProfileId === mine.id ? item.profileId : item.requesterProfileId, status: item.status })),
    ],
    interested: interests.filter((item) => item.status !== "rejected").map((item) => ({
      id: item.id,
      direction: item.fromProfileId === mine.id ? "sent" : "received",
      name: nameOf(item.fromProfileId === mine.id ? item.toProfileId : item.fromProfileId),
      profileId: item.fromProfileId === mine.id ? item.toProfileId : item.fromProfileId,
      status: item.status,
      mobileAnswered: item.mobileAnswered,
      mobileShared: item.mobileShared,
    })),
    rejected: [
      ...interests.filter((item) => item.status === "rejected").map((item) => ({ id: item.id, kind: "interest", direction: item.fromProfileId === mine.id ? "sent" : "received", name: nameOf(item.fromProfileId === mine.id ? item.toProfileId : item.fromProfileId), profileId: item.fromProfileId === mine.id ? item.toProfileId : item.fromProfileId })),
      ...[...incomingRequests, ...outgoingRequests].filter((item) => item.status === "rejected").map((item) => ({ id: item.id, kind: item.field, direction: item.requesterProfileId === mine.id ? "sent" : "received", name: nameOf(item.requesterProfileId === mine.id ? item.profileId : item.requesterProfileId), profileId: item.requesterProfileId === mine.id ? item.profileId : item.requesterProfileId })),
    ],
    shortlisted: catalogue.filter((item) => shortlisted.has(item.id)).map(toCard),
  };
  const alerts = incomingRequests.filter((item) => item.status === "pending").length
    + interests.filter((item) => item.toProfileId === mine.id && item.status === "pending").length
    + interests.filter((item) => item.toProfileId === mine.id && item.status === "accepted" && !item.mobileAnswered).length;
  const paged = slicePage(profiles, request);
  return NextResponse.json({ ...base, profiles: paged.items, total: paged.total, page: paged.page, hasMore: paged.hasMore, alerts, activity, mine: ownerView(mine) });
}

function emptyActivity() {
  return { pending: [], interested: [], rejected: [], shortlisted: [] };
}

export async function POST(request: Request) {
  const session = await getSession();
  const db = readDb();
  const person = owner(db, session);
  if (!person) return NextResponse.json({ error: "Sign in to create a Matrimony profile." }, { status: 401 });
  if (!matrimonySettings(db.settings).enabled) return NextResponse.json({ error: "Matrimony is turned off." }, { status: 403 });
  if (db.matrimonyProfiles.some((item) => item.ownerId === person.id && item.status !== "rejected")) {
    return NextResponse.json({ error: "You already have a Matrimony profile." }, { status: 409 });
  }
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const parsed = biodataFrom(body, matrimonySettings(db.settings));
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (!DISTRICTS.has(parsed.value.district)) return NextResponse.json({ error: "Choose a Kerala district." }, { status: 400 });
  const phone = digits(String(body.phone ?? ""));
  const photo = String(body.photo_url ?? body.photoUrl ?? "").trim();
  const proof = String(body.proof_url ?? body.proofUrl ?? "").trim();
  const selfie = String(body.selfie_url ?? body.selfieUrl ?? "").trim();
  const transactionId = String(body.transaction_id ?? body.transactionId ?? "").trim();
  const receipt = String(body.receipt_url ?? body.receiptUrl ?? "").trim();
  if (phone.length < 10) return NextResponse.json({ error: "Add your mobile number. It stays hidden until you agree to share it." }, { status: 400 });
  const proofError = fileOk(proof, "ID / address proof");
  const selfieError = fileOk(selfie, "Selfie");
  if (proofError || selfieError) return NextResponse.json({ error: proofError || selfieError }, { status: 400 });
  if (photo && (photo.length > 900_000 || !photo.startsWith("data:image/"))) return NextResponse.json({ error: "Profile photo is too large." }, { status: 400 });
  const offer = registrationOffer(db.settings, db.matrimonyProfiles);
  if (offer.required) {
    if (transactionId && transactionId.length < 4) return NextResponse.json({ error: "Enter the full transaction ID" }, { status: 400 });
    if (!receipt && transactionId.length < 4) return NextResponse.json({ error: "Upload a receipt or enter the transaction ID" }, { status: 400 });
  }
  const profile: MatrimonyProfile = {
    id: newId(),
    ownerId: person.id,
    ownerRole: person.role,
    ...parsed.value,
    phone,
    photoUrl: photo,
    proofUrl: proof,
    selfieUrl: selfie,
    status: offer.required ? "pending_payment" : "pending",
    transactionId,
    receiptUrl: receipt,
    amount: offer.fee,
    createdAt: new Date().toISOString(),
  };
  if (!hasPrivateFiles(profile)) return NextResponse.json({ error: "Upload both the ID proof and a selfie before verification." }, { status: 400 });
  await updateDb((store) => { store.matrimonyProfiles.push(profile); });
  return NextResponse.json({ ok: true, id: profile.id, status: profile.status });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  const db = readDb();
  const person = owner(db, session);
  const mine = person ? db.matrimonyProfiles.find((item) => item.ownerId === person.id && item.status !== "rejected") : null;
  if (!mine) return NextResponse.json({ error: "Create your Matrimony profile first." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  const parsed = biodataFrom(body, matrimonySettings(db.settings));
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (!DISTRICTS.has(parsed.value.district)) return NextResponse.json({ error: "Choose a Kerala district." }, { status: 400 });
  const phone = digits(String(body.phone ?? mine.phone));
  if (phone.length < 10) return NextResponse.json({ error: "Add your mobile number. It stays hidden until you agree to share it." }, { status: 400 });
  const photo = String(body.photo_url ?? body.photoUrl ?? "").trim();
  if (photo && (photo.length > 900_000 || !photo.startsWith("data:image/"))) return NextResponse.json({ error: "Profile photo is too large." }, { status: 400 });
  await updateDb((store) => {
    const row = store.matrimonyProfiles.find((item) => item.id === mine.id);
    if (!row) return;
    Object.assign(row, parsed.value, { phone, photoUrl: photo || row.photoUrl });
  });
  return NextResponse.json({ ok: true });
}
