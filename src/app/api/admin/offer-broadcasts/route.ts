import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { sendPush } from "@/lib/push";
import { requireAdmin } from "@/lib/session";
import { whatsappHref } from "@/lib/remote-config";
import type { TargetedNotification } from "@/lib/types";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  const campaigns = [...db.targetedNotifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((item) => ({
    ...item,
    shopName: db.vendors.find((shop) => shop.id === item.linkedShopId)?.name ?? "",
  }));
  return NextResponse.json({ campaigns });
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const title = String(body?.title ?? "").trim();
  const details = String(body?.details ?? "").trim();
  const imageUrl = String(body?.offer_image_url ?? body?.imageUrl ?? "").trim();
  const whatsappNumber = String(body?.whatsapp_number ?? "").replace(/\D/g, "");
  const linkedShopId = String(body?.linked_shop_id ?? "").trim();
  const validUntil = String(body?.valid_until ?? "").slice(0, 10);
  const rawIds: unknown[] = Array.isArray(body?.recipient_user_ids) ? body.recipient_user_ids : [];
  const recipientUserIds = [...new Set(rawIds.map((id) => String(id)))];
  if (title.length < 2) return NextResponse.json({ error: "Offer headline is required" }, { status: 400 });
  if (details.length < 2) return NextResponse.json({ error: "Offer details are required" }, { status: 400 });
  if (imageUrl.length > 1_800_000) return NextResponse.json({ error: "Offer image is too large" }, { status: 400 });
  if (!whatsappNumber && !linkedShopId) return NextResponse.json({ error: "Add a WhatsApp number, a shop, or both" }, { status: 400 });
  if (whatsappNumber && whatsappNumber.length < 10) return NextResponse.json({ error: "Enter a WhatsApp number with country code" }, { status: 400 });
  if (validUntil && !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return NextResponse.json({ error: "Validity date is not valid" }, { status: 400 });
  if (recipientUserIds.length === 0) return NextResponse.json({ error: "Select at least one customer" }, { status: 400 });
  const db = readDb();
  const shop = linkedShopId ? db.vendors.find((item) => item.id === linkedShopId && item.status === "approved") : undefined;
  if (linkedShopId && !shop) return NextResponse.json({ error: "Choose an approved shop" }, { status: 400 });
  const allowed = new Set(db.customers.filter((item) => !item.blocked).map((item) => item.id));
  if (recipientUserIds.some((id) => !allowed.has(id))) return NextResponse.json({ error: "A selected customer is not available" }, { status: 400 });
  const message = String(body?.whatsapp_message ?? "").trim() || `${title}\n${details}`;
  const actionType = whatsappNumber && linkedShopId ? "both" : whatsappNumber ? "whatsapp" : "shop";
  const showLaunchPopup = body?.show_launch_popup === true;
  const campaign: TargetedNotification = {
    id: newId(),
    title,
    details,
    imageUrl,
    actionType,
    whatsappNumber,
    whatsappMessage: message,
    linkedShopId,
    validUntil,
    targetFiltersJson: JSON.stringify(body?.target_filters ?? {}),
    recipientUserIds,
    createdAt: new Date().toISOString(),
    showLaunchPopup,
  };
  await updateDb((store) => {
    store.targetedNotifications.unshift(campaign);
    for (const userId of recipientUserIds) {
      store.userNotifications.unshift({
        id: newId(),
        userId,
        notificationId: campaign.id,
        isRead: false,
        createdAt: campaign.createdAt,
      });
    }
  });
  const tokens = db.customers.filter((item) => recipientUserIds.includes(item.id) && item.fcmToken).map((item) => item.fcmToken || "");
  const push = await sendPush(tokens, title, details);
  return NextResponse.json({
    campaign,
    sent: recipientUserIds.length,
    pushed: push.pushed,
    whatsappPreview: whatsappNumber ? whatsappHref(whatsappNumber, message) : "",
    shopName: shop?.name ?? "",
  });
}
