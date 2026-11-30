import { NextResponse } from "next/server";
import { productAllowance, productLimits, readProductInput } from "@/lib/catalog";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requirePartner } from "@/lib/session";

export async function POST(req: Request) {
  const access = await requirePartner();
  if (!access) return NextResponse.json({ error: "Partner sign-in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = readProductInput(body ?? {});
  if ("error" in parsed && parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const db = readDb();
  const shop = db.vendors.find((item) => item.id === access.vendor.id);
  if (!shop) return NextResponse.json({ error: "Shop not found" }, { status: 404 });
  const category = db.categories.find((item) => item.slug === shop.category);
  const limit = productAllowance(shop.productQuota, db.settings.media, category);
  if (shop.products.length >= limit) {
    return NextResponse.json({ error: "Product limit reached", code: "product_limit", limit, tiers: productLimits(db.settings.media, category).tiers }, { status: 403 });
  }
  await updateDb((store) => {
    const current = store.vendors.find((item) => item.id === shop.id);
    if (!current || !("product" in parsed)) return;
    current.products.push({ id: newId(), ...parsed.product });
  });
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request) {
  const access = await requirePartner();
  if (!access) return NextResponse.json({ error: "Partner sign-in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? "");
  const parsed = readProductInput(body ?? {});
  if ("error" in parsed && parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });
  let found = false;
  await updateDb((store) => {
    const shop = store.vendors.find((item) => item.id === access.vendor.id);
    const product = shop?.products.find((item) => item.id === id);
    if (!product || !("product" in parsed)) return;
    Object.assign(product, parsed.product);
    found = true;
  });
  if (!found) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
