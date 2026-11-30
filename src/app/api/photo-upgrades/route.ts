import { NextResponse } from "next/server";
import { photoLimits, productLimits, categoryMode } from "@/lib/catalog";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requirePartner } from "@/lib/session";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const screenshot = String(body?.screenshot_url ?? body?.screenshotUrl ?? "").trim();
  if (!screenshot || screenshot.length > 1_800_000) return NextResponse.json({ error: "Upload the payment screenshot" }, { status: 400 });
  const targetType = body?.target_type === "vendor" ? "vendor" : "freelancer";
  const targetId = String(body?.target_id ?? body?.targetId ?? "");
  const token = String(body?.manage_token ?? "");
  const partner = targetType === "vendor" ? await requirePartner() : null;
  const db = readDb();
  let targetName = "";
  if (targetType === "vendor") {
    if (!partner || partner.vendor.id !== targetId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    targetName = partner.vendor.name;
  } else {
    const person = db.freelancers.find((item) => item.id === targetId);
    if (!person || !token || person.manageToken !== token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    targetName = person.fullName;
  }
  if (db.photoUpgrades.some((item) => item.targetId === targetId && item.status === "pending_approval")) {
    return NextResponse.json({ error: "A payment screenshot is already waiting for review" }, { status: 409 });
  }
  const shop = targetType === "vendor" ? db.vendors.find((item) => item.id === targetId) : undefined;
  const category = shop ? db.categories.find((item) => item.slug === shop.category) : undefined;
  const kind = body?.kind === "products" || categoryMode(category, shop?.category) === "product" ? "products" : "photos";
  const allowed = kind === "products" ? productLimits(db.settings.media, category).tiers : [photoLimits(db.settings.media, category).pro];
  const requested = Number(body?.requested_quota ?? body?.requestedQuota ?? allowed[0]);
  if (!allowed.includes(requested)) return NextResponse.json({ error: "Choose one of the Pro limits" }, { status: 400 });
  const request = {
    id: newId(),
    targetType: targetType as "freelancer" | "vendor",
    targetId,
    targetName,
    screenshotUrl: screenshot,
    status: "pending_approval" as const,
    createdAt: new Date().toISOString(),
    kind: kind as "photos" | "products",
    requestedQuota: requested,
  };
  await updateDb((store) => {
    store.photoUpgrades.push(request);
  });
  return NextResponse.json({ request });
}
