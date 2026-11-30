import { NextResponse } from "next/server";
import { updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  let error = "";
  await updateDb((db) => {
    const current = db.freelancerSubcategories.find((item) => item.id === id);
    if (!current) {
      error = "notfound";
      return;
    }
    if (body.name != null && String(body.name).trim().length < 2) {
      error = "name";
      return;
    }
    if (body.name != null) current.name = String(body.name).trim();
    if (body.icon != null) current.icon = String(body.icon);
    if (body.image != null || body.icon_url != null) {
      const image = String(body.icon_url ?? body.image).trim();
      if (image.length > 1_800_000) {
        error = "image";
        return;
      }
      current.image = image;
    }
    if (body.displayOrder != null && body.displayOrder !== "") current.displayOrder = Number(body.displayOrder);
    if (body.display_order != null && body.display_order !== "") current.displayOrder = Number(body.display_order);
    if (typeof body.active === "boolean") current.active = body.active;
    if (typeof body.is_active === "boolean") current.active = body.is_active;
    if (body.mode === "service" || body.mode === "product") current.mode = body.mode;
  });
  if (error === "notfound") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (error === "name") return NextResponse.json({ error: "Sub-category name is required" }, { status: 400 });
  if (error === "image") return NextResponse.json({ error: "Icon image is too large" }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  let error = "";
  await updateDb((db) => {
    if (!db.freelancerSubcategories.some((item) => item.id === id)) {
      error = "notfound";
      return;
    }
    if (db.freelancers.some((person) => person.subcategoryId === id)) {
      error = "inuse";
      return;
    }
    db.freelancerSubcategories = db.freelancerSubcategories.filter((item) => item.id !== id);
  });
  if (error === "notfound") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (error === "inuse") return NextResponse.json({ error: "Profiles still use this sub-category. Turn it off instead of deleting." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
