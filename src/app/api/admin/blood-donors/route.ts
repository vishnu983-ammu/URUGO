import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({
    donors: db.bloodDonors.map((donor) => ({
      id: donor.id,
      name: donor.fullName,
      phone: donor.phoneNumber,
      district: donor.district,
      town: donor.town ?? "",
      age: donor.age ?? 0,
      bloodGroup: donor.bloodGroup,
      anonymous: donor.anonymous === true || donor.showNamePublicly !== true,
      available: donor.available !== false,
    })),
    requests: db.bloodRequests.map((row) => ({
      ...row,
      donorName: db.bloodDonors.find((donor) => donor.id === row.donorId)?.fullName ?? "Donor",
    })),
  });
}

export async function PATCH(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  const id = String(body?.id ?? "");
  const status = body?.status === "approved" || body?.status === "rejected" ? body.status : "";
  if (!id || !status) return NextResponse.json({ error: "Choose approve or reject." }, { status: 400 });
  const found = readDb().bloodRequests.some((row) => row.id === id);
  if (!found) return NextResponse.json({ error: "That request was not found." }, { status: 404 });
  await updateDb((db) => {
    const row = db.bloodRequests.find((item) => item.id === id);
    if (row) row.status = status;
  });
  return NextResponse.json({ ok: true });
}
