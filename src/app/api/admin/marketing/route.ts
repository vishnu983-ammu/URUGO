import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireAdmin } from "@/lib/session";
import type { MarketingPackage } from "@/lib/types";

function clean(body: Record<string, unknown>, current?: MarketingPackage) {
  const title = String(body.title ?? body.heading ?? current?.title ?? "").trim();
  const days = Number(body.durationDays ?? body.duration_days ?? current?.durationDays);
  const amount = Number(body.amount ?? current?.amount);
  const description = String(body.description ?? current?.description ?? "").trim();
  const active = typeof body.active === "boolean" ? body.active : current?.active !== false;
  if (!title) return { error: "Enter a heading" };
  if (!Number.isInteger(days) || days < 1 || days > 365) return { error: "Duration must be a whole number of days" };
  if (!Number.isInteger(amount) || amount < 0) return { error: "Amount must be a whole number of rupees" };
  return { title, durationDays: days, amount, description, active };
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({
    packages: db.marketingPackages,
    inquiries: db.marketingInquiries,
  });
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const fields = clean(body);
  if ("error" in fields) return NextResponse.json({ error: fields.error ?? "Could not save" }, { status: 400 });
  const item: MarketingPackage = { id: newId(), ...fields, createdAt: new Date().toISOString() };
  await updateDb((db) => {
    db.marketingPackages.push(item);
  });
  return NextResponse.json({ package: item });
}

export async function PATCH(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || typeof body.id !== "string") return NextResponse.json({ error: "Choose a package" }, { status: 400 });
  let error = "";
  await updateDb((db) => {
    const item = db.marketingPackages.find((pkg) => pkg.id === body.id);
    if (!item) {
      error = "Package not found";
      return;
    }
    const fields = clean(body, item);
    if ("error" in fields) {
      error = fields.error ?? "Could not save";
      return;
    }
    item.title = fields.title;
    item.durationDays = fields.durationDays;
    item.amount = fields.amount;
    item.description = fields.description;
    item.active = fields.active;
  });
  if (error) return NextResponse.json({ error }, { status: error === "Package not found" ? 404 : 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Choose a package" }, { status: 400 });
  let found = false;
  await updateDb((db) => {
    const before = db.marketingPackages.length;
    db.marketingPackages = db.marketingPackages.filter((pkg) => pkg.id !== id);
    found = db.marketingPackages.length < before;
    if (found) db.marketingInquiries = db.marketingInquiries.filter((item) => item.packageId !== id);
  });
  if (!found) return NextResponse.json({ error: "Package not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
