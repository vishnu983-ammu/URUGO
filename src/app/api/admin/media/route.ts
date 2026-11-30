import { NextResponse } from "next/server";
import { parseTiers } from "@/lib/catalog";
import { readDb, updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({
    media: db.settings.media,
    requests: [...db.photoUpgrades].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    categories: db.categories.map((item) => ({ id: item.id, name: item.name, slug: item.slug, mode: item.mode, freePhotoLimit: item.freePhotoLimit ?? null, proPhotoLimit: item.proPhotoLimit ?? null, freeProductLimit: item.freeProductLimit ?? null, proProductTiers: item.proProductTiers ?? null })),
    subcategories: db.freelancerSubcategories.map((item) => ({ id: item.id, name: item.name, mode: item.mode ?? "service" })),
    shops: db.vendors.map((item) => ({ id: item.id, name: item.name, category: item.category, photoQuota: item.photoQuota ?? 0, productQuota: item.productQuota ?? 0, products: item.products.length })),
  });
}

export async function PATCH(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const free = Number(body?.free_photo_limit ?? body?.freePhotoLimit);
  const pro = Number(body?.pro_photo_limit ?? body?.proPhotoLimit);
  if (!Number.isFinite(free) || free < 1 || free > 30) return NextResponse.json({ error: "Free photo limit must be from 1 to 30" }, { status: 400 });
  if (!Number.isFinite(pro) || pro < free || pro > 60) return NextResponse.json({ error: "Pro photo limit must be at least the free limit" }, { status: 400 });
  const freeProducts = Number(body?.free_product_limit ?? body?.freeProductLimit);
  if (!Number.isFinite(freeProducts) || freeProducts < 1 || freeProducts > 100) return NextResponse.json({ error: "Free product limit must be from 1 to 100" }, { status: 400 });
  const tiers = parseTiers(body?.pro_product_tiers ?? body?.proProductTiers, freeProducts);
  if (!tiers.length) return NextResponse.json({ error: "Add at least one Pro product tier above the free limit" }, { status: 400 });
  const qr = String(body?.payment_qr_url ?? body?.paymentQrUrl ?? "");
  if (qr.length > 1_800_000) return NextResponse.json({ error: "QR image is too large" }, { status: 400 });
  await updateDb((db) => {
    db.settings.media.freePhotoLimit = free;
    db.settings.media.proPhotoLimit = pro;
    db.settings.media.freeProductLimit = freeProducts;
    db.settings.media.proProductTiers = tiers;
    db.settings.media.paymentQrUrl = qr;
    db.settings.media.paymentNote = String(body?.payment_note ?? body?.paymentNote ?? db.settings.media.paymentNote).slice(0, 400);
  });
  return NextResponse.json({ media: readDb().settings.media });
}
