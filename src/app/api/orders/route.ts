import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { buildOrderMessage, orderChannels, priceLines, quoteOrder } from "@/lib/orders";
import { whatsappHref } from "@/lib/remote-config";
import { requireCustomer } from "@/lib/session";
import type { ShopOrder } from "@/lib/types";

export async function GET() {
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const db = readDb();
  const orders = db.orders.filter((order) => order.customerId === customer.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((order) => {
    const shop = db.vendors.find((vendor) => vendor.id === order.vendorId);
    return {
      id: order.id,
      shopName: shop?.name ?? "Shop",
      fulfillment: order.fulfillment,
      address: order.address,
      total: order.total,
      status: order.status === "completed" ? "delivered" : order.status,
      etaMinutes: order.etaMinutes ?? 0,
      readyMinutes: order.readyMinutes ?? 0,
      deliveryPartnerName: order.deliveryPartnerName ?? "",
      deliveryPartnerPhone: order.deliveryPartnerPhone ?? "",
      deliveryOtp: order.fulfillment === "delivery" && order.status === "out_for_delivery" ? order.deliveryOtp ?? "" : "",
      deliveryOtpVerified: order.deliveryOtpVerified === true,
      rejectReason: order.rejectReason ?? "",
      createdAt: order.createdAt,
    };
  });
  return NextResponse.json({ orders });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const vendorId = String(body.vendorId ?? body.shop_id ?? "");
  const fulfillment = body.fulfillment === "pickup" ? "pickup" : body.fulfillment === "delivery" ? "delivery" : "";
  const distanceKm = Number(body.distanceKm);
  const pickupTime = String(body.pickupTime ?? "").trim();
  if (!vendorId || !fulfillment || !Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > 500) {
    return NextResponse.json({ error: "Check the order details" }, { status: 400 });
  }
  if (fulfillment === "pickup" && !/^\d{2}:\d{2}$/.test(pickupTime)) {
    return NextResponse.json({ error: "Choose a pickup time later today" }, { status: 400 });
  }
  const db = readDb();
  const vendor = db.vendors.find((item) => item.id === vendorId && item.status === "approved");
  if (!vendor) return NextResponse.json({ error: "This shop is not available" }, { status: 404 });
  const channels = orderChannels(vendor);
  if (!channels.inApp && !channels.whatsapp) return NextResponse.json({ error: "This shop is not taking orders right now" }, { status: 403 });
  const customer = await requireCustomer();
  if (channels.inApp && !customer) return NextResponse.json({ error: "Sign in to place this order" }, { status: 401 });
  const priced = priceLines(vendor, Array.isArray(body.items) ? body.items : []);
  if ("error" in priced) return NextResponse.json({ error: priced.error }, { status: 400 });
  const quoted = quoteOrder(vendor, distanceKm, fulfillment);
  if ("error" in quoted) return NextResponse.json({ error: quoted.error }, { status: 400 });
  const digits = vendor.whatsapp.replace(/\D/g, "");
  if (channels.whatsapp && digits.length < 10) return NextResponse.json({ error: "This shop has no WhatsApp number yet" }, { status: 400 });
  const deliveryAddress = String(body.address ?? "").trim().slice(0, 240);
  if (fulfillment === "delivery" && deliveryAddress.length < 8) {
    return NextResponse.json({ error: "Add the delivery address" }, { status: 400 });
  }
  const total = Math.round((priced.itemsSubtotal + quoted.fee + Number.EPSILON) * 100) / 100;
  const draft: ShopOrder = {
    id: newId(),
    vendorId: vendor.id,
    partnerId: db.partners.find((item) => item.vendorId === vendor.id)?.id ?? "",
    customerId: customer?.id ?? "",
    customerName: customer?.name ?? "",
    customerPhone: customer?.phone ?? "",
    items: priced.items,
    fulfillment,
    address: fulfillment === "delivery" ? deliveryAddress : vendor.address,
    distanceKm: quoted.quote.distanceKm,
    deliveryFee: quoted.fee,
    deliveryBreakdown: fulfillment === "delivery" ? quoted.quote.breakdown : "",
    pickupTime: fulfillment === "pickup" ? pickupTime : "",
    itemsSubtotal: priced.itemsSubtotal,
    total,
    status: "new",
    createdAt: new Date().toISOString(),
  };
  if (channels.inApp) {
    await updateDb((next) => {
      next.orders.push(draft);
    });
  }
  const whatsappUrl = channels.whatsapp ? whatsappHref(digits, buildOrderMessage(vendor.name, draft)) : "";
  return NextResponse.json({ ok: true, orderId: channels.inApp ? draft.id : "", placedInApp: channels.inApp, whatsappUrl });
}
