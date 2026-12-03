"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/components/LocaleProvider";
import { offerIsLive, unitModeOf } from "@/lib/catalog";
import { deliveryQuote, type DeliverySettings } from "@/lib/delivery";
import type { Product } from "@/lib/types";

type Line = { id: string; name: string; mode: "kg" | "pack"; unit: string; qty: number; price: number };

const KG_STEPS = [0.5, 1, 2, 5];
const PACK_STEPS = [1, 2, 3, 5];

export function ProductCatalog({ products, shopId, whatsapp, whatsappOrders = false, inAppOrders = true, delivery, distanceKm, showLoyalty = false }: { products: Product[]; shopId: string; whatsapp?: string; whatsappOrders?: boolean; inAppOrders?: boolean; delivery: DeliverySettings; distanceKm: number; showLoyalty?: boolean }) {
  const listed = products.filter((item) => item.active !== false);
  const [cart, setCart] = useState<Line[]>([]);
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState<Product | null>(null);
  const [qty, setQty] = useState(1);
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup" | null>(null);
  const [pickupTime, setPickupTime] = useState("");
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);
  const [dock, setDock] = useState<HTMLElement | null>(null);
  const [notice, setNotice] = useState("");
  const [placed, setPlaced] = useState(false);
  const [address, setAddress] = useState("");
  const { t } = useLocale();

  function start(product: Product) {
    const mode = unitModeOf(product);
    setPicking(product);
    setQty(mode === "kg" ? 1 : 1);
  }

  function add() {
    if (!picking || qty <= 0) return;
    const mode = unitModeOf(picking);
    const price = sellingPrice(picking);
    setCart((current) => {
      const existing = current.find((line) => line.id === picking.id);
      if (!existing) return [...current, { id: picking.id, name: picking.name, mode, unit: picking.unit || (mode === "kg" ? "kg" : "pack"), qty, price }];
      return current.map((line) => line.id === picking.id ? { ...line, qty: roundQty(line.qty + qty), price } : line);
    });
    setPicking(null);
  }

  const quote = deliveryQuote(delivery, distanceKm);
  const fulfillmentMode = quote.available && fulfillment !== "pickup" ? "delivery" : "pickup";
  useEffect(() => {
    setNowMinutes(kolkataMinutes(new Date()));
    setDock(document.getElementById("shop-cart-dock"));
    fetch("/api/auth/me").then((res) => res.json()).then((data) => {
      if (typeof data?.user?.address === "string" && data.user.address.trim()) setAddress(data.user.address);
    }).catch(() => undefined);
  }, []);

  function changeQty(id: string, delta: number) {
    setCart((current) => current.flatMap((line) => {
      if (line.id !== id) return [line];
      const next = roundQty(line.qty + delta);
      return next > 0 ? [{ ...line, qty: next }] : [];
    }));
  }

  const lines = cart.map((line) => {
    const product = listed.find((item) => item.id === line.id);
    const price = product ? sellingPrice(product) : line.price;
    return { ...line, price };
  });
  const itemsSubtotal = rupees(lines.reduce((sum, line) => sum + line.qty * line.price, 0));
  const delivering = fulfillmentMode === "delivery";
  const fee = delivering ? quote.fee : 0;
  const grandTotal = rupees(itemsSubtotal + fee);
  const pickupLabel = pickupTime ? `Pickup Today at ${clockLabel(pickupTime)}` : "";
  const pickupReady = fulfillmentMode === "pickup" && Boolean(pickupLabel) && (nowMinutes == null || timeMinutes(pickupTime) > nowMinutes);
  const phone = (whatsapp || "").replace(/\D/g, "");
  const channelOpen = whatsappOrders || inAppOrders;
  const addressReady = !delivering || address.trim().length >= 8;
  const canOrder = channelOpen && (!whatsappOrders || Boolean(phone)) && (delivering || pickupReady) && addressReady;

  async function order() {
    if (!canOrder || cart.length === 0) return;
    setNotice("");
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorId: shopId,
        fulfillment: fulfillmentMode,
        pickupTime: fulfillmentMode === "pickup" ? pickupTime : "",
        distanceKm: quote.distanceKm,
        address: fulfillmentMode === "delivery" ? address.trim() : "",
        items: lines.map((line) => ({ productId: line.id, qty: line.qty })),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNotice(data.error ?? "Could not place the order");
      setOpen(true);
      return;
    }
    if (data.placedInApp) {
      setCart([]);
      setOpen(false);
      setPlaced(true);
    }
    if (data.whatsappUrl) window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
  }

  function proceed() {
    if (!canOrder) {
      setOpen(true);
      return;
    }
    order();
  }

  return (
    <section className="mt-6">
      <h2 className="font-bold">Products</h2>
      {listed.length === 0 ? <p className="mt-2 text-sm text-slate-500">No products listed yet.</p> : (
        <div className="mt-2 grid grid-cols-3 gap-2">
          {listed.map((product) => {
            const live = offerIsLive(product);
            const mode = unitModeOf(product);
            return (
              <article key={product.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-sm">
                {product.image ? <img src={product.image} alt="" width={120} height={64} loading="lazy" decoding="async" className="h-16 w-full object-cover" /> : <div className="h-16 bg-slate-100" />}
                <div className="flex flex-1 flex-col p-1.5">
                  <p className="line-clamp-2 text-[11px] font-semibold leading-tight">{product.name}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">{mode === "kg" ? "Sold by kg" : product.unit || "1 pack"}</p>
                  {live ? <p className="mt-1 w-fit rounded-full bg-red-600 px-1.5 py-0.5 text-[9px] font-bold text-white">Offer</p> : null}
                  {showLoyalty && product.loyaltyPoints ? <p className="mt-1 text-[10px] font-bold text-amber-700">+{product.loyaltyPoints} pts</p> : null}
                  <p className="mt-1 text-[11px] font-bold">
                    {live ? <><span className="mr-1 font-medium text-slate-400 line-through">₹{product.price}</span>₹{product.offerPrice}</> : <>₹{product.price}</>}
                  </p>
                  <button type="button" onClick={() => start(product)} className="mt-auto rounded-full bg-[#102a56] py-1 text-[11px] font-bold text-white">Add</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {placed ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40" onClick={() => setPlaced(false)}>
          <div className="w-full max-w-[430px] rounded-t-3xl bg-white p-5 text-center" onClick={(event) => event.stopPropagation()}>
            <p className="text-lg font-extrabold text-[#102a56]">{t("orderPlaced")}</p>
            <p className="mt-1 text-sm text-slate-500">{whatsappOrders ? "The shop also received this order on WhatsApp." : "The shop can see this order in the partner app."}</p>
            <button type="button" onClick={() => setPlaced(false)} className="mt-4 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Close</button>
          </div>
        </div>
      ) : null}
      {picking ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40" onClick={() => setPicking(null)}>
          <div className="w-full max-w-[430px] rounded-t-3xl bg-white p-4" onClick={(event) => event.stopPropagation()}>
            <p className="font-bold">{picking.name}</p>
            {unitModeOf(picking) === "kg" ? (
              <>
                <p className="mt-1 text-sm text-slate-500">How many kg?</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {KG_STEPS.map((step) => <button key={step} type="button" onClick={() => setQty(step)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${qty === step ? "bg-[#102a56] text-white" : "bg-slate-100"}`}>{step} kg</button>)}
                </div>
                <label className="mt-3 block text-sm font-semibold">Custom kg
                  <input type="number" min="0.1" step="0.1" value={qty} onChange={(event) => setQty(Number(event.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2" />
                </label>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm text-slate-500">{picking.unit || "1 pack"}</p>
                <p className="mt-3 text-sm font-semibold">Pack count</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {PACK_STEPS.map((step) => <button key={step} type="button" onClick={() => setQty(step)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${qty === step ? "bg-[#102a56] text-white" : "bg-slate-100"}`}>{step}</button>)}
                </div>
                <label className="mt-3 block text-sm font-semibold">How many packs
                  <input type="number" min="1" step="1" value={qty} onChange={(event) => setQty(Math.max(1, Math.round(Number(event.target.value) || 1)))} className="mt-1 w-full rounded-xl border px-3 py-2" />
                </label>
              </>
            )}
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={add} className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Add to Cart</button>
              <button type="button" onClick={() => setPicking(null)} className="rounded-full bg-slate-100 px-4 py-2 text-sm font-bold">Close</button>
            </div>
          </div>
        </div>
      ) : null}
      {dock && lines.length ? createPortal(
        open ? (
          <div className="absolute inset-x-0 bottom-0 z-40 flex h-[50vh] flex-col overflow-hidden rounded-t-3xl bg-[#102a56] text-white shadow-2xl">
            <div className="flex items-center justify-between px-3 pt-3">
              <p className="text-sm font-bold">{lines.length} {lines.length === 1 ? "item" : "items"} · ₹{money(grandTotal)}</p>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold">Close</button>
            </div>
            <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-3 pb-3">
              <ul className="space-y-2 text-sm">
                {lines.map((line) => (
                  <li key={line.id} className="rounded-2xl bg-white/10 px-2 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold">{line.name}</span>
                      <button type="button" onClick={() => setCart((current) => current.filter((item) => item.id !== line.id))} className="text-xs font-bold text-amber-200">{t("remove")}</button>
                    </div>
                    <p className="text-[11px] text-white/70">{quantityLabel(line)} · ₹{money(line.price)} {t("each")}</p>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <button type="button" onClick={() => changeQty(line.id, line.mode === "kg" ? -0.5 : -1)} className="grid h-7 w-7 place-items-center rounded-full bg-white/15 text-sm font-bold">−</button>
                        <span className="min-w-6 text-center text-sm font-bold">{trimNumber(line.qty)}</span>
                        <button type="button" onClick={() => changeQty(line.id, line.mode === "kg" ? 0.5 : 1)} className="grid h-7 w-7 place-items-center rounded-full bg-white/15 text-sm font-bold">+</button>
                      </span>
                      <span className="font-bold">₹{money(lineAmount(line))}</span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" disabled={!quote.available} onClick={() => setFulfillment("delivery")} className={`rounded-2xl px-2 py-2 text-xs font-bold disabled:opacity-50 ${fulfillmentMode === "delivery" ? "bg-white text-[#102a56]" : "bg-white/10"}`}>{t("homeDelivery")}</button>
                <button type="button" onClick={() => setFulfillment("pickup")} className={`rounded-2xl px-2 py-2 text-xs font-bold ${fulfillmentMode === "pickup" ? "bg-white text-[#102a56]" : "bg-white/10"}`}>{t("shopPickup")}</button>
              </div>
              {!quote.available ? <p className="mt-2 text-[11px] text-amber-200">{t("deliveryUnavailable")} {t("pickupAvailable")}</p> : null}
              {delivering ? (
                <label className="mt-3 block text-xs font-semibold">Delivery address
                  <textarea value={address} onChange={(event) => setAddress(event.target.value)} rows={2} placeholder="House, street, and area" className="mt-1 w-full rounded-xl border-0 px-3 py-2 text-sm text-slate-900" />
                </label>
              ) : null}
              {fulfillmentMode === "pickup" ? (
                <label className="mt-3 block text-xs font-semibold">{t("pickupToday")}
                  <input type="time" value={pickupTime} min={nowMinutes == null ? undefined : minutesToTime(nowMinutes + 1)} onChange={(event) => setPickupTime(event.target.value)} className="mt-1 w-full rounded-xl border-0 px-3 py-2 text-sm text-slate-900" />
                  {pickupLabel ? <span className="mt-1 block text-sm font-bold text-white">{pickupLabel}</span> : <span className="mt-1 block font-normal text-white/70">{t("pickupLater")}</span>}
                </label>
              ) : null}
              <div className="mt-3 space-y-1 text-sm">
                <p className="flex justify-between"><span>{t("itemsSubtotal")}</span><span>₹{money(itemsSubtotal)}</span></p>
                <p className="flex justify-between font-bold"><span>{t("deliveryCharge")}</span><span>{fee === 0 ? "₹0" : `+₹${money(fee)}`}</span></p>
                {delivering ? <p className="text-[11px] font-normal text-white/70">{fee === 0 ? `${t("freeDelivery")} (${trimNumber(delivery.freeDeliveryKm)} ${t("kmFree")})` : `${trimNumber(delivery.freeDeliveryKm)} ${t("kmFree")} • ${t("totalKm")} ${trimNumber(quote.distanceKm)} km • ${t("balanceKm")} ${trimNumber(quote.extraKm)} km × ₹${delivery.perKmCharge}${t("perKm")}${delivery.paidDeliveryBaseFee > 0 ? ` • ${t("baseFee")} ₹${delivery.paidDeliveryBaseFee}` : ""}`}</p> : null}
              </div>
            </div>
            <div className="shrink-0 border-t border-white/15 px-3 pb-3 pt-2">
              <p className="mb-2 flex justify-between text-sm font-bold"><span>{t("totalIncl")}</span><span>₹{money(grandTotal)}</span></p>
              {notice ? <p className="mb-1 text-center text-[11px] text-amber-200">{notice}{notice.startsWith("Sign in") ? <> <a href="/login" className="font-bold underline">Sign in</a></> : null}</p> : null}
              {!channelOpen ? <p className="mb-1 text-center text-[11px] text-white/70">This shop is not taking orders right now.</p> : null}
              {whatsappOrders && !phone ? <p className="mb-1 text-center text-[11px] text-white/70">This shop has no WhatsApp number yet.</p> : null}
              {fulfillmentMode === "pickup" && !pickupReady ? <p className="mb-1 text-center text-[11px] text-white/70">Choose a pickup time later today to place the order.</p> : null}
              {delivering && !addressReady ? <p className="mb-1 text-center text-[11px] text-white/70">Add the delivery address to place the order.</p> : null}
              <button type="button" disabled={!canOrder} onClick={() => void order()} className={`w-full rounded-full py-2 text-sm font-bold disabled:opacity-50 ${whatsappOrders ? "bg-[#25D366] text-slate-900" : "bg-white text-[#102a56]"}`}>{t("proceed")}</button>
            </div>
          </div>
        ) : (
          <div className="mx-2 mb-1 flex items-center gap-1.5 rounded-full bg-[#102a56] px-3 py-2 text-white shadow-lg">
            <p className="min-w-0 flex-1 text-xs font-bold leading-tight">{lines.length} {lines.length === 1 ? t("item") : t("items")}<span className="block text-sm">₹{money(grandTotal)}</span></p>
            <button type="button" onClick={() => setOpen(true)} className="shrink-0 rounded-full bg-white/15 px-2.5 py-1.5 text-[11px] font-bold">{t("viewDetails")}</button>
            <button type="button" onClick={proceed} className={`shrink-0 rounded-full px-2.5 py-1.5 text-[11px] font-bold ${whatsappOrders ? "bg-[#25D366] text-slate-900" : "bg-white text-[#102a56]"}`}>{t("proceed")}</button>
          </div>
        ),
        dock,
      ) : null}
    </section>
  );
}

function sellingPrice(product: Product) {
  const regular = Number(product.price);
  const offer = numericOffer(product);
  if (offer != null && offerIsLive(product)) return offer;
  return Number.isFinite(regular) ? regular : 0;
}

function numericOffer(product: Product) {
  const extra = product as Product & { salePrice?: unknown; sale_price?: unknown };
  const offer = Number(product.offerPrice ?? extra.salePrice ?? extra.sale_price);
  const regular = Number(product.price);
  if (!Number.isFinite(offer) || offer < 0) return null;
  if (Number.isFinite(regular) && offer >= regular) return null;
  return offer;
}

function lineAmount(line: Line) {
  return rupees(line.qty * line.price);
}

function rupees(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function quantityLabel(line: Line) {
  if (line.mode === "kg") return `${trimNumber(line.qty)} kg`;
  const size = line.unit || "1 pack";
  const labeled = /pack|packet|pkt/i.test(size) ? size : `${size} pack`;
  return `${trimNumber(line.qty)} x ${labeled}`;
}

function trimNumber(value: number) {
  return Number(value.toFixed(2)).toString();
}

function roundQty(value: number) {
  return Math.round(value * 100) / 100;
}

function money(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function kolkataMinutes(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  return Number(parts.find((part) => part.type === "hour")?.value) * 60 + Number(parts.find((part) => part.type === "minute")?.value);
}

function timeMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return -1;
  return hour * 60 + minute;
}

function minutesToTime(total: number) {
  const capped = Math.min(23 * 60 + 59, Math.max(0, total));
  return `${String(Math.floor(capped / 60)).padStart(2, "0")}:${String(capped % 60).padStart(2, "0")}`;
}

function clockLabel(value: string) {
  const minutes = timeMinutes(value);
  const date = new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);
  return date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}
