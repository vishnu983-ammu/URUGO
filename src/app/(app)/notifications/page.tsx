"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Item = {
  id: string;
  kind: "offer" | "message";
  title: string;
  details: string;
  imageUrl: string;
  whatsappUrl: string;
  shop: { id: string; name: string; area: string; district: string } | null;
  validUntil: string;
  isRead: boolean;
  createdAt: string;
};

export default function NotificationsPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [needAuth, setNeedAuth] = useState(false);
  const [alerts, setAlerts] = useState("");

  useEffect(() => {
    fetch("/api/notifications").then(async (res) => {
      if (res.status === 401) {
        setNeedAuth(true);
        setItems([]);
        return;
      }
      const data = await res.json();
      const list = (data.notifications ?? []) as Item[];
      setItems(list);
      const unread = list.filter((item) => item.kind === "offer" && !item.isRead).map((item) => item.id);
      if (unread.length) {
        await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: unread }) });
      }
    });
  }, []);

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
        <p>Sign in to see alerts from Cherthala Hub.</p>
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
      <div className="mt-3 space-y-3">
        {(items ?? []).map((item) => (
          <article key={item.id} className="overflow-hidden rounded-3xl bg-white shadow-sm">
            {item.imageUrl ? <img src={item.imageUrl} alt="" className="h-36 w-full object-cover" /> : null}
            <div className="p-3">
              <p className="font-bold">{item.title}</p>
              <p className="mt-1 text-sm text-slate-600">{item.details}</p>
              {item.validUntil ? <p className="mt-1 text-xs text-slate-400">Valid until {item.validUntil}</p> : null}
              {item.shop ? <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"><span className="font-semibold">{item.shop.name}</span><span className="block text-xs text-slate-500">{item.shop.area}{item.shop.district ? ` · ${item.shop.district}` : ""}</span></p> : null}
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
