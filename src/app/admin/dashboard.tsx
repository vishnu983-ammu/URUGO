"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";

const tiles = [
  { label: "Customers", key: "customers", href: "/admin/customers" },
  { label: "Approved shops", key: "approved", href: "/admin/shops" },
  { label: "Pending", key: "pending", href: "/admin/pending" },
  { label: "Active categories", key: "categories", href: "/admin/categories?active=1" },
  { label: "Live banners", key: "banners", href: "/admin/offers?live=1" },
];

export default function AdminHome() {
  const [stats, setStats] = useState<Record<string, number | boolean> | null>(null);
  const [alerts, setAlerts] = useState<{ id: string; message: string }[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/stats")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setStats(d);
      })
      .catch(() => setError("Could not load stats"));
    fetch("/api/admin/monetization", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setAlerts(d.alerts ?? []))
      .catch(() => undefined);
  }, []);

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Overview</h1>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      {alerts.length ? (
        <div className="mt-4 grid gap-2">
          {alerts.slice(0, 5).map((alert) => <p key={alert.id} className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-950">{alert.message}</p>)}
        </div>
      ) : null}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => (
          <Link key={tile.key} href={tile.href} className="rounded-2xl bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <p className="text-xs text-emerald-900/50">{tile.label}</p>
            <p className="mt-1 text-3xl font-bold">{stats?.[tile.key] ?? "—"}</p>
            <p className="mt-2 text-xs font-semibold text-blue-700">Open</p>
          </Link>
        ))}
        <Link href="/admin/analytics" className="rounded-2xl bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
          <p className="text-xs text-emerald-900/50">Analytics / Usage Graphs</p>
          <p className="mt-1 text-lg font-bold leading-tight">Weekly, monthly, yearly</p>
          <p className="mt-2 text-xs font-semibold text-blue-700">Users and partners</p>
        </Link>
        <Link href="/admin/payments" className="rounded-2xl bg-[#102a56] p-4 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
          <p className="text-xs text-blue-100">Payment Received</p>
          <p className="mt-1 text-3xl font-bold">{stats?.paymentReceived ?? "—"}</p>
          <p className="mt-2 text-xs font-semibold text-yellow-200">Verify or reject</p>
        </Link>
        <Link href="/admin/features" className="rounded-2xl bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
          <p className="text-xs text-emerald-900/50">Moving banner</p>
          <p className="mt-1 text-3xl font-bold">{stats ? (stats.movingBannerEnabled ? "ON" : "OFF") : "—"}</p>
          <p className="mt-2 text-xs font-semibold text-blue-700">Feature switches</p>
        </Link>
      </div>
    </AdminChrome>
  );
}
