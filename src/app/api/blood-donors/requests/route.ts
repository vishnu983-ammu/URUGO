import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireCustomer } from "@/lib/session";
import { contactModes } from "../route";

export async function POST(request: Request) {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in as a registered user." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const donorId = String(body?.donorId ?? body?.donor_id ?? "");
  const db = readDb();
  const donor = db.bloodDonors.find((row) => row.id === donorId && row.consentGiven && row.available !== false);
  if (!donor) return NextResponse.json({ error: "That donor is not available." }, { status: 404 });
  if (donor.userId === customer.id) return NextResponse.json({ error: "You cannot request your own listing." }, { status: 400 });
  if (!contactModes(donor).request) {
    return NextResponse.json({ error: "This donor can be contacted directly." }, { status: 400 });
  }
  const open = db.bloodRequests.find((row) => row.donorId === donorId && row.requesterId === customer.id && row.status !== "rejected");
  if (open) return NextResponse.json({ ok: true, status: open.status });
  await updateDb((store) => {
    store.bloodRequests.push({
      id: newId(),
      requesterId: customer.id,
      donorId,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
  });
  return NextResponse.json({ ok: true, status: "pending" });
}

export async function PATCH(request: Request) {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in as a registered user." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const id = String(body?.id ?? "");
  const status = body?.status === "approved" || body?.status === "rejected" ? body.status : "";
  if (!id || !status) return NextResponse.json({ error: "Choose approve or reject." }, { status: 400 });
  const db = readDb();
  const donor = db.bloodDonors.find((row) => row.userId === customer.id);
  const row = db.bloodRequests.find((item) => item.id === id && item.donorId === donor?.id);
  if (!row) return NextResponse.json({ error: "That request was not found." }, { status: 404 });
  await updateDb((store) => {
    const current = store.bloodRequests.find((item) => item.id === id);
    if (current) current.status = status;
  });
  return NextResponse.json({ ok: true });
}
