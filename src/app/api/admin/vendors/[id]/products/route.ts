import { NextResponse } from "next/server";
import { categoryMode, readProductInput } from "@/lib/catalog";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireAdmin } from "@/lib/session";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const db = readDb();
  const shop = db.vendors.find((item) => item.id === id);
  if (!shop) return NextResponse.json({ error: "Shop not found" }, { status: 404 });
  const category = db.categories.find((item) => item.slug === shop.category);
  return NextResponse.json({ products: shop.products, mode: categoryMode(category, shop.category), name: shop.name });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = readProductInput(body ?? {});
  if ("error" in parsed && parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });
  let found = false;
  await updateDb((db) => {
    const shop = db.vendors.find((item) => item.id === id);
    if (!shop || !("product" in parsed)) return;
    shop.products.push({ id: newId(), ...parsed.product });
    found = true;
  });
  if (!found) return NextResponse.json({ error: "Shop not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const productId = String(body?.id ?? "");
  const parsed = readProductInput(body ?? {});
  if ("error" in parsed && parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });
  let found = false;
  await updateDb((db) => {
    const product = db.vendors.find((item) => item.id === id)?.products.find((item) => item.id === productId);
    if (!product || !("product" in parsed)) return;
    Object.assign(product, parsed.product);
    found = true;
  });
  if (!found) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
