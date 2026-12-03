"use client";

import { useEffect } from "react";

type Row = { id: string; shopName: string; status: string; etaMinutes: number; deliveryPartnerName: string; deliveryPartnerPhone: string; deliveryOtp: string };

export function OrderAlerts() {
  useEffect(() => {
    let stop = false;
    async function look() {
      const res = await fetch("/api/orders", { cache: "no-store" }).catch(() => null);
      if (!res || !res.ok || stop) return;
      const data = await res.json().catch(() => ({}));
      const orders = (data.orders ?? []) as Row[];
      if (typeof Notification === "undefined" || Notification.permission !== "granted") {
        for (const order of orders) sessionStorage.setItem(`chl_order:${order.id}`, order.status);
        return;
      }
      for (const order of orders) {
        const key = `chl_order:${order.id}`;
        const previous = sessionStorage.getItem(key);
        sessionStorage.setItem(key, order.status);
        if (!previous || previous === order.status || order.status === "new") continue;
        const detail = order.status === "accepted" && order.etaMinutes
          ? `Accepted. About ${order.etaMinutes} mins. ${order.deliveryPartnerName} ${order.deliveryPartnerPhone}`.trim()
          : order.status === "out_for_delivery" ? (order.deliveryOtp ? `Out for delivery. Delivery OTP ${order.deliveryOtp}. Share it when you receive the items.` : "Out for delivery.")
            : order.status === "delivered" ? "Delivered."
              : order.status === "rejected" ? "Rejected."
                : order.status;
        new Notification(`${order.shopName}: ${detail}`);
      }
    }
    void look();
    const timer = window.setInterval(() => void look(), 20000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, []);
  return null;
}
