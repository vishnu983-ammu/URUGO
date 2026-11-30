import { NextResponse } from "next/server";
import { updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { parseTiers } from "@/lib/catalog";
import { slugify } from "@/lib/slug";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  let error = "";
  let category = null as null | Record<string, unknown>;
  await updateDb((db) => {
    const current = db.categories.find((c) => c.id === id);
    if (!current) {
      error = "notfound";
      return;
    }
    const nextName = body.name != null ? String(body.name).trim() : current.name;
    if (nextName.length < 2) {
      error = "name";
      return;
    }
    const nextSlug = body.slug != null && String(body.slug).trim() ? slugify(String(body.slug)) : current.slug;
    if (db.categories.some((c) => c.id !== id && c.slug === nextSlug)) {
      error = "slug";
      return;
    }
    const oldSlug = current.slug;
    current.name = nextName;
    current.slug = nextSlug;
    if (body.malayalam != null) current.malayalam = String(body.malayalam).trim();
    if (body.icon != null) current.icon = String(body.icon);
    if (body.image != null || body.icon_url != null) {
      const image = String(body.icon_url ?? body.image).trim();
      if (image.length > 1_800_000) {
        error = "image";
        return;
      }
      current.image = image;
    }
    if (body.color != null) current.color = String(body.color);
    if (body.displayOrder != null && body.displayOrder !== "") current.displayOrder = Number(body.displayOrder);
    if (body.display_order != null && body.display_order !== "") current.displayOrder = Number(body.display_order);
    if (typeof body.active === "boolean") current.active = body.active;
    if (typeof body.is_active === "boolean") current.active = body.is_active;
    if (body.mode === "service" || body.mode === "product") current.mode = body.mode;
    if (body.free_photo_limit === "" || body.freePhotoLimit === "") current.freePhotoLimit = null;
    if (body.free_product_limit === "" || body.freeProductLimit === "") current.freeProductLimit = null;
    const freePhoto = Number(body.free_photo_limit ?? body.freePhotoLimit);
    const proPhoto = Number(body.pro_photo_limit ?? body.proPhotoLimit);
    const freeProduct = Number(body.free_product_limit ?? body.freeProductLimit);
    if (Number.isFinite(freePhoto) && freePhoto > 0) current.freePhotoLimit = freePhoto;
    if (Number.isFinite(proPhoto) && proPhoto > 0) current.proPhotoLimit = proPhoto;
    if (Number.isFinite(freeProduct) && freeProduct > 0) current.freeProductLimit = freeProduct;
    if (body.pro_product_tiers != null || body.proProductTiers != null) {
      current.proProductTiers = parseTiers(body.pro_product_tiers ?? body.proProductTiers, freeProduct > 0 ? freeProduct : 1);
    }
    if (oldSlug !== nextSlug) {
      for (const v of db.vendors) if (v.category === oldSlug) v.category = nextSlug;
      for (const c of db.customers) c.interests = c.interests.map((s) => (s === oldSlug ? nextSlug : s));
    }
    category = { ...current };
  });
  if (error === "notfound") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (error === "name") return NextResponse.json({ error: "Category name is required" }, { status: 400 });
  if (error === "slug") return NextResponse.json({ error: "That slug is already in use" }, { status: 409 });
  if (error === "image") return NextResponse.json({ error: "Icon image is too large" }, { status: 400 });
  return NextResponse.json({ category });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  let error = "";
  await updateDb((db) => {
    const current = db.categories.find((c) => c.id === id);
    if (!current) {
      error = "notfound";
      return;
    }
    if (db.vendors.some((v) => v.category === current.slug)) {
      error = "inuse";
      return;
    }
    db.categories = db.categories.filter((c) => c.id !== id);
  });
  if (error === "notfound") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (error === "inuse") {
    return NextResponse.json({ error: "Shops still use this category. Deactivate it instead of deleting." }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
