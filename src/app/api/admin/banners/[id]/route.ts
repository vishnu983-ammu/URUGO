import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import type { Banner } from "@/lib/types";

function dateKey(value: unknown) {
  const text = String(value ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const vendors = readDb().vendors;
  let error = "";
  let banner: Banner | null = null;
  await updateDb((db) => {
    const current = db.banners.find((item) => item.id === id);
    if (!current) {
      error = "notfound";
      return;
    }
    const onlyToggle = typeof body.active === "boolean" && Object.keys(body).every((key) => key === "active" || key === "is_active");
    if (onlyToggle) {
      current.active = Boolean(body.active ?? body.is_active);
      banner = { ...current };
      return;
    }
    const title = body.title != null ? String(body.title).trim() : current.title;
    const subtitle = body.subtitle != null ? String(body.subtitle).trim() : current.subtitle;
    const image = body.image != null ? String(body.image).trim() : current.image;
    const actionType = String(body.action_type ?? body.actionType ?? current.actionType ?? "shop");
    const startsAt = body.start_date != null || body.startsAt != null ? dateKey(body.start_date ?? body.startsAt) : (current.startsAt || "").slice(0, 10);
    const endsAt = body.end_date != null || body.endsAt != null ? dateKey(body.end_date ?? body.endsAt) : (current.endsAt || "").slice(0, 10);
    const whatsappNumber = String(body.whatsapp_number ?? body.whatsappNumber ?? current.whatsappNumber ?? "").replace(/\D/g, "");
    const whatsappMessage = String(body.whatsapp_message ?? body.whatsappMessage ?? current.whatsappMessage ?? "").trim();
    const linked = String(body.linked_shop_id ?? body.vendorId ?? "");
    if (title.length < 2) {
      error = "Banner title is required";
      return;
    }
    if (subtitle.length < 2) {
      error = "Description is required";
      return;
    }
    if (!image || image.length > 1_800_000) {
      error = "Banner image is required";
      return;
    }
    if (actionType !== "whatsapp" && actionType !== "shop") {
      error = "Choose WhatsApp or a shop page";
      return;
    }
    if (!startsAt || !endsAt || endsAt < startsAt) {
      error = "Enter a valid start and end date";
      return;
    }
    if (actionType === "whatsapp" && whatsappNumber.length < 10) {
      error = "Enter a WhatsApp number with country code";
      return;
    }
    if (actionType === "shop" && !vendors.some((vendor) => vendor.id === linked)) {
      error = "Choose a registered shop";
      return;
    }
    current.title = title;
    current.subtitle = subtitle || title;
    current.image = image;
    current.actionType = actionType;
    current.startsAt = startsAt;
    current.endsAt = endsAt;
    current.whatsappNumber = actionType === "whatsapp" ? whatsappNumber : "";
    current.whatsappMessage = actionType === "whatsapp" ? whatsappMessage : "";
    current.vendorId = actionType === "shop" ? linked : undefined;
    if (typeof body.active === "boolean") current.active = body.active;
    if (typeof body.is_active === "boolean") current.active = body.is_active;
    if (body.display_order != null && body.display_order !== "") current.displayOrder = Number(body.display_order);
    if (body.displayOrder != null && body.displayOrder !== "") current.displayOrder = Number(body.displayOrder);
    banner = { ...current };
  });
  if (error === "notfound") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (error) return NextResponse.json({ error }, { status: 400 });
  return NextResponse.json({ banner });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  await updateDb((db) => {
    db.banners = db.banners.filter((banner) => banner.id !== id);
  });
  return NextResponse.json({ ok: true });
}
