import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requirePartner } from "@/lib/session";
import type { ShopOrder } from "@/lib/types";

function localMobile(value: string) {
  const digits = value.replace(/\D/g, "");
  const local = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits;
  return /^[6-9]\d{9}$/.test(local) ? local : "";
}

function minutesOf(value: unknown) {
  const minutes = Math.round(Number(value));
  return Number.isFinite(minutes) && minutes >= 5 && minutes <= 240 ? minutes : 0;
}

function deliveryCode() {
  return String(randomInt(0, 10000)).padStart(4, "0");
}

function enteredOtp(value: unknown) {
  return String(value ?? "").replace(/\D/g, "").slice(0, 4);
}

function notify(db: ReturnType<typeof readDb>, order: ShopOrder, title: string, body: string) {
  if (!order.customerId) return;
  db.notifications.push({
    id: newId(),
    title,
    body,
    target: { all: false },
    recipientIds: [order.customerId],
    createdAt: new Date().toISOString(),
  });
}

export async function GET() {
  const auth = await requirePartner();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const orders = readDb().orders.filter((order) => order.vendorId === auth.vendor.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((order) => ({ ...order, deliveryOtp: undefined }));
  return NextResponse.json({
    orders,
    unread: orders.filter((order) => order.status === "new").length,
  });
}

export async function PATCH(req: Request) {
  const auth = await requirePartner();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? "");
  const action = String(body?.action ?? "");
  if (!id || !["accept", "reject", "dispatch", "deliver"].includes(action)) {
    return NextResponse.json({ error: "Choose accept, reject, dispatch, or delivered." }, { status: 400 });
  }
  const current = readDb().orders.find((order) => order.id === id && order.vendorId === auth.vendor.id);
  if (!current) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const shop = auth.vendor.name;
  const eta = minutesOf(body?.etaMinutes ?? body?.eta_minutes);
  const ready = minutesOf(body?.readyMinutes ?? body?.ready_minutes);
  const partnerName = String(body?.deliveryPartnerName ?? body?.delivery_partner_name ?? "").trim().slice(0, 60);
  const partnerPhone = localMobile(String(body?.deliveryPartnerPhone ?? body?.delivery_partner_phone ?? ""));
  const reason = String(body?.reason ?? "").trim().slice(0, 160);
  if (action === "accept") {
    if (current.status !== "new") return NextResponse.json({ error: "Only a new order can be accepted." }, { status: 400 });
    if (current.fulfillment === "delivery") {
      if (!eta) return NextResponse.json({ error: "Add an estimated delivery time between 5 and 240 minutes." }, { status: 400 });
      if (partnerName.length < 2) return NextResponse.json({ error: "Add the delivery partner's name." }, { status: 400 });
      if (!partnerPhone) return NextResponse.json({ error: "Add a valid delivery partner mobile number." }, { status: 400 });
    } else if (!ready) {
      return NextResponse.json({ error: "Add the pickup ready time between 5 and 240 minutes." }, { status: 400 });
    }
  }
  if (action === "reject") {
    if (current.status !== "new" && current.status !== "accepted") return NextResponse.json({ error: "This order can no longer be rejected." }, { status: 400 });
    if (reason.length < 3) return NextResponse.json({ error: "Add a short reason, such as out of stock." }, { status: 400 });
  }
  if (action === "dispatch" && current.status !== "accepted") {
    return NextResponse.json({ error: "Accept the order before sending it out." }, { status: 400 });
  }
  const otp = enteredOtp(body?.deliveryOtp ?? body?.delivery_otp);
  if (action === "deliver") {
    if (current.status !== "out_for_delivery") return NextResponse.json({ error: "Mark the order out for delivery before completing it." }, { status: 400 });
    if (body?.confirm !== true) return NextResponse.json({ error: "Confirm that the order was delivered." }, { status: 400 });
    if (current.fulfillment === "delivery" && (!current.deliveryOtp || otp !== current.deliveryOtp)) {
      return NextResponse.json({ error: "That delivery OTP does not match. This order stays out for delivery." }, { status: 400 });
    }
  }
  await updateDb((db) => {
    const order = db.orders.find((item) => item.id === id && item.vendorId === auth.vendor.id);
    if (!order) return;
    if (action === "accept") {
      order.status = "accepted";
      if (order.fulfillment === "delivery") {
        order.etaMinutes = eta;
        order.deliveryPartnerName = partnerName;
        order.deliveryPartnerPhone = partnerPhone;
        notify(db, order, "Order accepted", `${shop} accepted your order. Estimated delivery: ${eta} mins. Delivery partner: ${partnerName}, ${partnerPhone}.`);
      } else {
        order.readyMinutes = ready;
        notify(db, order, "Order accepted", `${shop} accepted your pickup order. It will be ready in ${ready} mins.`);
      }
    }
    if (action === "reject") {
      order.status = "rejected";
      order.rejectReason = reason;
      notify(db, order, "Order rejected", `${shop} could not take this order. ${reason}`);
    }
    if (action === "dispatch") {
      order.status = "out_for_delivery";
      if (order.fulfillment === "delivery") {
        order.deliveryOtp = deliveryCode();
        order.deliveryOtpVerified = false;
        notify(db, order, "Out for delivery", `Your order from ${shop} is out for delivery. Delivery OTP: ${order.deliveryOtp}. Share this code with the delivery partner when you receive the items.${order.deliveryPartnerName ? ` ${order.deliveryPartnerName}, ${order.deliveryPartnerPhone}.` : ""}`);
      } else {
        notify(db, order, "Ready for pickup", `Your order from ${shop} is ready for pickup.`);
      }
    }
    if (action === "deliver") {
      if (order.fulfillment === "delivery" && (!order.deliveryOtp || otp !== order.deliveryOtp)) return;
      order.status = "delivered";
      if (order.fulfillment === "delivery") order.deliveryOtpVerified = true;
      notify(db, order, "Order delivered", `Your order from ${shop} was delivered.`);
    }
  });
  return NextResponse.json({ ok: true });
}
