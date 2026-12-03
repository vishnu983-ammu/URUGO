import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { whatsappHref } from "@/lib/remote-config";
import { requireCustomer } from "@/lib/session";

export async function GET() {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const db = readDb();
  const legacy = db.notifications
    .filter((item) => item.recipientIds.includes(customer.id))
    .map((item) => ({
      id: item.id,
      kind: "message" as const,
      title: item.title,
      details: item.body,
      imageUrl: "",
      whatsappUrl: "",
      shop: null,
      validUntil: "",
      isRead: true,
      createdAt: item.createdAt,
    }));
  const offers = db.userNotifications
    .filter((item) => item.userId === customer.id)
    .map((item) => {
      const campaign = db.targetedNotifications.find((offer) => offer.id === item.notificationId);
      if (!campaign) return null;
      const shop = db.vendors.find((vendor) => vendor.id === campaign.linkedShopId);
      return {
        id: item.id,
        kind: "offer" as const,
        title: campaign.title,
        details: campaign.details,
        imageUrl: campaign.imageUrl,
        whatsappUrl: campaign.whatsappNumber ? whatsappHref(campaign.whatsappNumber, campaign.whatsappMessage) : "",
        shop: shop ? { id: shop.id, name: shop.name, area: shop.area, district: shop.district || "", isVerifiedBadge: shop.isVerifiedBadge === true } : null,
        validUntil: campaign.validUntil,
        isRead: item.isRead,
        showLaunchPopup: campaign.showLaunchPopup === true,
        dismissedAt: item.dismissedAt || "",
        createdAt: item.createdAt,
      };
    })
    .filter((item) => item != null);
  const notifications = [...offers, ...legacy].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unread = offers.filter((item) => !item.isRead);
  const launch = [...offers]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .find((item) => item.showLaunchPopup && !item.isRead && !item.dismissedAt);
  return NextResponse.json({
    notifications,
    unreadCount: unread.length,
    latestUnread: unread[0] ? { id: unread[0].id, title: unread[0].title, details: unread[0].details } : null,
    launchPopup: launch
      ? {
          id: launch.id,
          title: launch.title,
          details: launch.details,
          imageUrl: launch.imageUrl,
          whatsappUrl: launch.whatsappUrl,
          shop: launch.shop,
        }
      : null,
  });
}

export async function PATCH(req: Request) {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const dismissId = String(body?.dismiss_popup_id ?? "");
  await updateDb((db) => {
    if (Array.isArray(body?.ids)) {
      const ids = new Set(body.ids.map(String));
      for (const item of db.userNotifications) {
        if (item.userId === customer.id && (ids.size === 0 || ids.has(item.id))) item.isRead = true;
      }
    }
    if (dismissId) {
      const row = db.userNotifications.find((item) => item.id === dismissId && item.userId === customer.id);
      if (row && !row.dismissedAt) row.dismissedAt = new Date().toISOString();
    }
  });
  return NextResponse.json({ ok: true });
}
