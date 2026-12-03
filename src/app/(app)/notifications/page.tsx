"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LoadError } from "@/components/LoadError";
import { VerifiedTick } from "@/components/VerifiedTick";
import { fetchJson } from "@/lib/client-fetch";
import { useAppName } from "@/components/BrandingProvider";

type Item = {
  id: string;
  kind: "offer" | "message";
  title: string;
  details: string;
  imageUrl: string;
  whatsappUrl: string;
  shop: { id: string; name: string; area: string; district: string; isVerifiedBadge?: boolean } | null;
  validUntil: string;
  isRead: boolean;
  createdAt: string;
};

export default function NotificationsPage() {
  const appName = useAppName();
  const [items, setItems] = useState<Item[] | null>(null);
  const [needAuth, setNeedAuth] = useState(false);
  const [failed, setFailed] = useState(false);
  const [alerts, setAlerts] = useState("");
  const [orders, setOrders] = useState<{ id: string; shopName: string; status: string; total: number; fulfillment: string; etaMinutes: number; readyMinutes: number; deliveryPartnerName: string; deliveryPartnerPhone: string; deliveryOtp: string; rejectReason: string }[]>([]);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let stop = false;
    void fetchJson<{ notifications?: Item[] }>("/api/notifications", { notifications: [] }).then(async ({ ok, status, data }) => {
      if (stop) return;
      if (status === 401) {
        setNeedAuth(true);
        setItems([]);
        setFailed(false);
        return;
      }
      if (!ok) {
        setFailed(true);
        setItems([]);
        return;
      }
      const list = data.notifications ?? [];
      setItems(list);
      setFailed(false);
      const mine = await fetch("/api/orders", { cache: "no-store" }).then((res) => res.ok ? res.json() : null).catch(() => null);
      if (!stop) setOrders(mine?.orders ?? []);
      const unread = list.filter((item) => item.kind === "offer" && !item.isRead).map((item) => item.id);
      if (unread.length) {
        await fetchJson("/api/notifications", {}, 12000, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: unread }) });
      }
    });
    return () => {
      stop = true;
    };
  }, [reloadTick]);

  async function enableAlerts() {
    if (typeof Notification === "undefined") {
      setAlerts("This browser does not show device alerts.");
      return;
    }
    const permission = await Notification.requestPermission();
    setAlerts(permission === "granted" ? "Alerts are on for this device while the app is open." : "Alerts stay inside the app.");
  }

  if (needAuth) {
    return (
      <div className="px-4 py-8 text-center">
        <p>Sign in to see alerts from {appName}.</p>
        <Link href="/login" className="mt-3 inline-block font-semibold text-emerald-800">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="px-3 py-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Notifications</h1>
        <button type="button" onClick={() => void enableAlerts()} className="text-xs font-semibold text-blue-700">Enable alerts</button>
      </div>
      {alerts ? <p className="mt-2 text-xs text-slate-500">{alerts}</p> : null}
      {failed ? <LoadError onRetry={() => { setFailed(false); setItems(null); setReloadTick((n) => n + 1); }} /> : null}
      {items === null && !failed ? <div className="mt-3 h-28 animate-pulse rounded-3xl bg-white" /> : null}
      {orders.length ? (
        <div className="mt-3 space-y-2">
          <h2 className="text-sm font-bold">Your orders</h2>
          {orders.map((order) => {
            const phone = order.deliveryPartnerPhone.replace(/\D/g, "");
            const label = order.status === "new" ? "New / Pending" : order.status === "accepted" ? "Accepted" : order.status === "out_for_delivery" ? (order.fulfillment === "pickup" ? "Ready for pickup" : "Out for delivery") : order.status === "rejected" ? "Rejected" : "Delivered / Completed";
            return (
              <article key={order.id} className="rounded-3xl bg-white p-3 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold">{order.shopName}</p>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold">{label}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">₹{order.total} · {order.fulfillment === "pickup" ? "Pickup" : "Delivery"}</p>
                {order.etaMinutes ? <p className="text-sm">Estimated delivery: {order.etaMinutes} mins</p> : null}
                {order.readyMinutes ? <p className="text-sm">Pickup ready in {order.readyMinutes} mins</p> : null}
                {order.deliveryPartnerName ? <p className="text-sm">{order.deliveryPartnerName} · {order.deliveryPartnerPhone}</p> : null}
                {order.deliveryOtp ? (
                  <div className="mt-2 rounded-2xl bg-amber-50 px-3 py-3 text-center">
                    <p className="text-xs font-bold uppercase tracking-wide text-amber-900">Delivery OTP</p>
                    <p className="mt-1 text-3xl font-black tracking-[0.35em] text-[#102a56]">{order.deliveryOtp}</p>
                    <p className="mt-1 text-xs text-slate-600">Share this code with the delivery partner when you receive the items.</p>
                  </div>
                ) : null}
                {order.rejectReason ? <p className="text-sm text-red-700">{order.rejectReason}</p> : null}
                {phone ? (
                  <div className="mt-2 flex gap-2">
                    <a href={`tel:${phone}`} className="rounded-full bg-blue-600 px-3 py-1.5 text-xs font-bold text-white">Call</a>
                    <a href={`https://wa.me/91${phone}`} target="_blank" rel="noreferrer" className="rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-bold text-slate-900">WhatsApp</a>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
      <div className="mt-3 space-y-3">
        {(items ?? []).map((item) => (
          <article key={item.id} className="overflow-hidden rounded-3xl bg-white shadow-sm">
            {item.imageUrl ? <img src={item.imageUrl} alt="" className="h-36 w-full object-cover" /> : null}
            <div className="p-3">
              <p className="font-bold">{item.title}</p>
              <p className="mt-1 text-sm text-slate-600">{item.details}</p>
              {item.validUntil ? <p className="mt-1 text-xs text-slate-400">Valid until {item.validUntil}</p> : null}
              {item.shop ? <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"><span className="inline-flex items-center gap-1 font-semibold">{item.shop.name}{item.shop.isVerifiedBadge ? <VerifiedTick /> : null}</span><span className="block text-xs text-slate-500">{item.shop.area}{item.shop.district ? ` · ${item.shop.district}` : ""}</span></p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                {item.whatsappUrl ? <a href={item.whatsappUrl} target="_blank" rel="noreferrer" className="rounded-full bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">Chat on WhatsApp</a> : null}
                {item.shop ? <Link href={`/shop/${item.shop.id}`} className="rounded-full bg-[#102a56] px-3 py-2 text-sm font-semibold text-white">View shop details</Link> : null}
              </div>
            </div>
          </article>
        ))}
        {items?.length === 0 ? <p className="text-sm text-slate-500">No messages yet.</p> : null}
      </div>
    </div>
  );
}
