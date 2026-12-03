import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireAdmin } from "@/lib/session";
import type { Banner, BannerAction } from "@/lib/types";

function dateKey(value: unknown) {
  const text = String(value ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

function parseBanner(body: Record<string, unknown>, vendors: { id: string }[], current?: Banner) {
  const title = body.title != null ? String(body.title).trim() : current?.title ?? "";
  const subtitle = body.subtitle != null ? String(body.subtitle).trim() : current?.subtitle ?? "";
  const image = body.image != null ? String(body.image).trim() : body.image_url != null ? String(body.image_url).trim() : current?.image ?? "";
  const actionType = (body.action_type ?? body.actionType ?? current?.actionType ?? "shop") as BannerAction;
  const startsAt = body.start_date != null || body.startsAt != null ? dateKey(body.start_date ?? body.startsAt) : (current?.startsAt || "").slice(0, 10);
  const endsAt = body.end_date != null || body.endsAt != null ? dateKey(body.end_date ?? body.endsAt) : (current?.endsAt || "").slice(0, 10);
  const whatsappNumber = String(body.whatsapp_number ?? body.whatsappNumber ?? current?.whatsappNumber ?? "").replace(/\D/g, "");
  const whatsappMessage = String(body.whatsapp_message ?? body.whatsappMessage ?? current?.whatsappMessage ?? "").trim();
  const linked = String(body.linked_shop_id ?? body.vendorId ?? current?.vendorId ?? "");
  const displayOrderRaw = body.display_order ?? body.displayOrder;
  const displayOrder = displayOrderRaw != null && displayOrderRaw !== "" ? Number(displayOrderRaw) : current?.displayOrder;
  if (title.length < 2) return { error: "Banner title is required" };
  if (subtitle.length < 2) return { error: "Description is required" };
  if (!image) return { error: "Banner image is required" };
  if (image.length > 1_800_000) return { error: "Banner image is too large" };
  if (actionType !== "whatsapp" && actionType !== "shop") return { error: "Choose WhatsApp or a shop page" };
  if (!startsAt || !endsAt) return { error: "Start and end dates are required" };
  if (endsAt < startsAt) return { error: "End date must be on or after the start date" };
  if (actionType === "whatsapp" && whatsappNumber.length < 10) return { error: "Enter a WhatsApp number with country code" };
  if (actionType === "shop" && !vendors.some((vendor) => vendor.id === linked)) return { error: "Choose a registered shop" };
  const order = Number.isFinite(displayOrder) ? Number(displayOrder) : undefined;
  return {
    banner: {
      title,
      subtitle: subtitle || title,
      image,
      active: typeof body.is_active === "boolean" ? body.is_active : typeof body.active === "boolean" ? body.active : current?.active ?? true,
      startsAt,
      endsAt,
      actionType,
      whatsappNumber: actionType === "whatsapp" ? whatsappNumber : "",
      whatsappMessage: actionType === "whatsapp" ? whatsappMessage : "",
      vendorId: actionType === "shop" ? linked : undefined,
      displayOrder: order,
    },
  };
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const banners = [...readDb().banners].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  return NextResponse.json({ banners });
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const db = readDb();
  const parsed = parseBanner(body, db.vendors);
  if ("error" in parsed && parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const banner: Banner = {
    id: newId(),
    createdAt: new Date().toISOString(),
    ...parsed.banner!,
    displayOrder: parsed.banner!.displayOrder ?? Math.max(0, ...db.banners.map((item) => item.displayOrder ?? 0)) + 1,
  };
  await updateDb((store) => {
    store.banners.push(banner);
  });
  return NextResponse.json({ banner });
}
