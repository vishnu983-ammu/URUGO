import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = [...readDb().freelancerSubcategories].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
  return NextResponse.json({ subcategories: items });
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  if (name.length < 2) return NextResponse.json({ error: "Sub-category name is required" }, { status: 400 });
  const image = String(body?.icon_url ?? body?.image ?? "").trim();
  if (image.length > 1_800_000) return NextResponse.json({ error: "Icon image is too large" }, { status: 400 });
  const db = readDb();
  const orderRaw = body?.display_order ?? body?.displayOrder;
  const order = orderRaw != null && orderRaw !== "" ? Number(orderRaw) : Math.max(0, ...db.freelancerSubcategories.map((item) => item.displayOrder)) + 1;
  const subcategory = {
    id: newId(),
    name,
    icon: String(body?.icon ?? "wrench"),
    image,
    displayOrder: Number.isFinite(order) ? order : db.freelancerSubcategories.length + 1,
    active: body?.is_active !== false && body?.active !== false,
    mode: body?.mode === "product" ? "product" as const : "service" as const,
  };
  await updateDb((store) => {
    store.freelancerSubcategories.push(subcategory);
  });
  return NextResponse.json({ subcategory });
}
