import { offerIsLive, unitModeOf } from "./catalog";
import { deliveryQuote, deliverySettingsOf } from "./delivery";
import type { Product, ShopOrder, ShopOrderItem, Vendor } from "./types";

export function orderChannels(vendor: { whatsappOrderEnabled?: boolean; inAppOrderEnabled?: boolean }) {
  return {
    whatsapp: vendor.whatsappOrderEnabled === true,
    inApp: vendor.inAppOrderEnabled !== false,
  };
}

export function sellingPrice(product: Product) {
  const regular = Number(product.price);
  const extra = product as Product & { salePrice?: unknown; sale_price?: unknown };
  const offer = Number(product.offerPrice ?? extra.salePrice ?? extra.sale_price);
  if (offerIsLive(product) && Number.isFinite(offer) && offer >= 0 && (!Number.isFinite(regular) || offer < regular)) return offer;
  return Number.isFinite(regular) ? regular : 0;
}

function money(value: number) {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function trimNumber(value: number) {
  return Number(value.toFixed(2)).toString();
}

export function quantityLabel(item: Pick<ShopOrderItem, "mode" | "qty" | "unit">) {
  if (item.mode === "kg") return `${trimNumber(item.qty)} kg`;
  const size = item.unit || "1 pack";
  const labeled = /pack|packet|pkt/i.test(size) ? size : `${size} pack`;
  return `${trimNumber(item.qty)} x ${labeled}`;
}

export function buildOrderMessage(shopName: string, order: Pick<ShopOrder, "fulfillment" | "address" | "distanceKm" | "deliveryFee" | "deliveryBreakdown" | "pickupTime" | "items" | "itemsSubtotal" | "total" | "customerName" | "customerPhone">) {
  const deliveryLine = order.fulfillment === "delivery"
    ? `Home Delivery\n${order.address || shopName}\nDistance: ${trimNumber(order.distanceKm)} km\n${order.deliveryFee === 0 ? "Free Delivery" : `Delivery Charge ₹${money(order.deliveryFee)}`}${order.deliveryBreakdown ? `\n${order.deliveryBreakdown}` : ""}`
    : `Pickup Today at ${order.pickupTime}`;
  return [
    `Hi ${shopName}, I would like to order:`,
    order.customerName ? `Customer: ${order.customerName}${order.customerPhone ? ` · ${order.customerPhone}` : ""}` : "",
    "",
    deliveryLine,
    "",
    ...order.items.map((item, index) => `${index + 1}. ${item.name} — ${quantityLabel(item)} — ₹${money(item.lineTotal)}`),
    "",
    `Items subtotal ₹${money(order.itemsSubtotal)}`,
    `Delivery Charge ₹${money(order.deliveryFee)}`,
    `Total Amount (Incl. Delivery): ₹${money(order.total)}`,
    "",
    "Sent from Alappuzha local discovery.",
  ].filter((line, index, all) => line !== "" || all[index - 1] !== "").join("\n");
}

export function quoteOrder(vendor: Vendor, distanceKm: number, fulfillment: "delivery" | "pickup") {
  const quote = deliveryQuote(deliverySettingsOf(vendor), distanceKm);
  if (fulfillment === "delivery" && !quote.available) return { error: "Home delivery is not available for this distance" as const };
  const fee = fulfillment === "delivery" ? quote.fee : 0;
  return { quote, fee };
}

export function priceLines(vendor: Vendor, requested: { productId?: string; qty?: number }[]) {
  const items: ShopOrderItem[] = [];
  for (const row of requested) {
    const product = vendor.products.find((item) => item.id === row.productId && item.active !== false);
    if (!product) return { error: "One of the products is no longer available" as const };
    const mode = unitModeOf(product);
    const qty = Number(row.qty);
    if (!Number.isFinite(qty) || qty <= 0 || (mode === "pack" && !Number.isInteger(qty))) return { error: "Check the item quantities" as const };
    const price = Math.round((sellingPrice(product) + Number.EPSILON) * 100) / 100;
    const lineTotal = Math.round((qty * price + Number.EPSILON) * 100) / 100;
    items.push({ productId: product.id, name: product.name, mode, unit: product.unit || (mode === "kg" ? "kg" : "pack"), qty, price, lineTotal });
  }
  if (items.length === 0) return { error: "Add an item before ordering" as const };
  const itemsSubtotal = Math.round((items.reduce((sum, item) => sum + item.lineTotal, 0) + Number.EPSILON) * 100) / 100;
  return { items, itemsSubtotal };
}
