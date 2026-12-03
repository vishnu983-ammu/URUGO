import { NextResponse } from "next/server";
import { defaultMode } from "@/lib/catalog";
import { sortedCategories } from "@/lib/default-categories";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireAdmin } from "@/lib/session";
import { slugify } from "@/lib/slug";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ categories: sortedCategories(readDb().categories) });
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  if (name.length < 2) return NextResponse.json({ error: "Category name is required" }, { status: 400 });
  const db = readDb();
  const slug = slugify(String(body?.slug || name));
  if (db.categories.some((c) => c.slug === slug)) {
    return NextResponse.json({ error: "That slug is already in use" }, { status: 409 });
  }
  const orderRaw = body?.display_order ?? body?.displayOrder;
  const order = orderRaw != null && orderRaw !== "" ? Number(orderRaw) : Math.max(0, ...db.categories.map((c) => c.displayOrder)) + 1;
  const image = String(body?.icon_url ?? body?.image ?? "").trim();
  if (image.length > 1_800_000) return NextResponse.json({ error: "Icon image is too large" }, { status: 400 });
  const modeRaw = String(body?.category_mode ?? body?.mode ?? "");
  const mode = modeRaw === "service" || modeRaw === "service_freelancer" ? "service" : modeRaw === "product" || modeRaw === "product_catalog" ? "product" : defaultMode(slug);
  const category = {
    id: newId(),
    name,
    slug,
    malayalam: String(body?.malayalam ?? "").trim(),
    icon: String(body?.icon ?? "bag"),
    image,
    color: String(body?.color ?? "#0F6B4C"),
    displayOrder: Number.isFinite(order) ? order : db.categories.length + 1,
    active: body?.is_active !== false && body?.active !== false,
    mode,
  };
  await updateDb((store) => {
    store.categories.push(category);
  });
  return NextResponse.json({ category });
}
