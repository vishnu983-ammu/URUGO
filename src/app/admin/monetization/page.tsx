"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { ExpiryAlert, MonetizationSettings, PaidFeatureKey, PaymentUpgradeRequest } from "@/lib/types";

const KEYS: PaidFeatureKey[] = ["products", "photos", "offers", "verified_badge", "order_channels"];
const LABELS: Record<PaidFeatureKey, string> = {
  products: "Product limit",
  photos: "Photo limit",
  offers: "Front-screen offers",
  verified_badge: "Verified badge",
  order_channels: "Order channels",
};

export default function MonetizationPage() {
  const [settings, setSettings] = useState<MonetizationSettings | null>(null);
  const [note, setNote] = useState("");
  const [upi, setUpi] = useState("");
  const [qr, setQr] = useState("");
  const [requests, setRequests] = useState<PaymentUpgradeRequest[]>([]);
  const [alerts, setAlerts] = useState<ExpiryAlert[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [override, setOverride] = useState({ categoryId: "", feature: "products" as PaidFeatureKey, fee: "" });
  const [message, setMessage] = useState("");
  const [reasons, setReasons] = useState<Record<string, string>>({});

  function load() {
    fetch("/api/admin/monetization", { cache: "no-store" }).then((res) => res.json()).then((data) => {
      setSettings(data.settings);
      setNote(data.media?.paymentNote ?? "");
      setUpi(data.media?.paymentUpi ?? "");
      setQr(data.media?.paymentQrUrl ?? "");
      setRequests(data.requests ?? []);
      setAlerts(data.alerts ?? []);
      setCategories(data.categories ?? []);
    });
  }
  useEffect(() => { load(); }, []);

  async function save() {
    if (!settings) return;
    const res = await fetch("/api/admin/monetization", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rules: settings.rules, alert_days: settings.alertDays, category_overrides: settings.categoryOverrides, payment_note: note, payment_upi: upi }),
    });
    setMessage(res.ok ? "Rules saved." : "Could not save the rules.");
    load();
  }

  async function uploadQr(file: File) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const res = await fetch("/api/admin/monetization", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payment_qr_url: canvas.toDataURL("image/jpeg", 0.85), payment_note: note, payment_upi: upi, rules: settings?.rules, alert_days: settings?.alertDays }),
    });
    setMessage(res.ok ? "Payment QR saved." : "Could not save the QR.");
    load();
  }

  async function decide(id: string, status: "approved" | "rejected") {
    const res = await fetch("/api/payment-upgrades", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, reason: reasons[id] ?? "" }),
    });
    setMessage(res.ok ? `Request ${status}.` : "Could not update the request.");
    load();
  }

  function setRule(key: PaidFeatureKey, field: "freeLimit" | "proLimit" | "fee" | "validityDays", value: string) {
    setSettings((current) => current ? { ...current, rules: { ...current.rules, [key]: { ...current.rules[key], [field]: Number(value) } } } : current);
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Trial vs Pro</h1>
      <p className="mt-1 text-sm text-slate-500">Trial limits stay free. Pro is the paid price and validity. Partners pay by scanning the QR or the UPI ID.</p>
      {message ? <p className="mt-2 text-sm font-semibold text-blue-800">{message}</p> : null}
      {alerts.length ? (
        <div className="mt-4 grid gap-2">
          {alerts.slice(0, 6).map((alert) => <p key={alert.id} className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-950">{alert.message}</p>)}
        </div>
      ) : null}
      <section className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="font-bold">Payment QR and UPI</h2>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional payment note" className="mt-2 w-full rounded-xl border px-3 py-2 text-sm" rows={3} />
        <label className="mt-2 block text-sm font-semibold">UPI ID
          <input value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@upi" className="mt-1 w-full rounded-xl border px-3 py-2" />
        </label>
        {qr ? <img src={qr} alt="Current payment QR" className="mt-3 h-32 w-32 rounded-xl border object-contain" /> : null}
        <label className="mt-2 block text-sm">QR image
          <input type="file" accept="image/*" className="mt-1 block text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadQr(file); }} />
        </label>
      </section>
      {settings ? (
        <section className="mt-4 overflow-x-auto rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">Feature rules</h2>
          <label className="mt-2 block text-sm">Alert when this many days remain
            <input value={settings.alertDays.join(", ")} onChange={(e) => setSettings({ ...settings, alertDays: e.target.value.split(",").map((part) => Number(part.trim())).filter((day) => day > 0) })} className="mt-1 w-full rounded-xl border px-3 py-2" />
          </label>
          <table className="mt-3 w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr><th>Feature</th><th>Trial</th><th>Pro</th><th>Fee ₹</th><th>Days</th><th>Benefits</th></tr></thead>
            <tbody>
              {KEYS.map((key) => (
                <tr key={key} className="border-t">
                  <td className="py-2 font-semibold">{LABELS[key]}</td>
                  {(["freeLimit", "proLimit", "fee", "validityDays"] as const).map((field) => (
                    <td key={field}><input value={settings.rules[key][field]} onChange={(e) => setRule(key, field, e.target.value)} className="w-20 rounded-lg border px-2 py-1" /></td>
                  ))}
                  <td><textarea value={settings.rules[key].benefits ?? ""} onChange={(e) => setSettings((current) => current ? { ...current, rules: { ...current.rules, [key]: { ...current.rules[key], benefits: e.target.value } } } : current)} rows={2} className="w-56 rounded-lg border px-2 py-1" placeholder="One benefit per line" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={() => void save()} className="mt-3 rounded-full bg-[#102a56] px-4 py-2 text-sm font-semibold text-white">Save rules</button>
          <div className="mt-4 grid gap-2 md:grid-cols-4">
            <select value={override.categoryId} onChange={(e) => setOverride({ ...override, categoryId: e.target.value })} className="rounded-xl border px-3 py-2">
              <option value="">Category override</option>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <select value={override.feature} onChange={(e) => setOverride({ ...override, feature: e.target.value as PaidFeatureKey })} className="rounded-xl border px-3 py-2">
              {KEYS.map((key) => <option key={key} value={key}>{LABELS[key]}</option>)}
            </select>
            <input value={override.fee} onChange={(e) => setOverride({ ...override, fee: e.target.value })} placeholder="Override fee ₹" className="rounded-xl border px-3 py-2" />
            <button type="button" onClick={() => {
              if (!override.categoryId || !settings) return;
              setSettings({ ...settings, categoryOverrides: [...settings.categoryOverrides.filter((item) => !(item.categoryId === override.categoryId && item.feature === override.feature)), { categoryId: override.categoryId, feature: override.feature, fee: Number(override.fee) }] });
            }} className="rounded-full bg-slate-100 px-3 py-2 text-sm font-semibold">Add override</button>
          </div>
          {settings.categoryOverrides.map((item) => <p key={`${item.categoryId}-${item.feature}`} className="mt-2 text-xs text-slate-500">{categories.find((category) => category.id === item.categoryId)?.name} · {LABELS[item.feature]} · ₹{item.fee ?? "default"}</p>)}
        </section>
      ) : <p className="mt-4 text-sm">Loading…</p>}
      <section className="mt-4 grid gap-3">
        <h2 className="font-bold">Payment upgrade requests</h2>
        {requests.length === 0 ? <p className="text-sm text-slate-500">No payment requests yet.</p> : null}
        {requests.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4 text-sm shadow-sm">
            <p className="font-bold">{item.shopName} · {LABELS[item.featureKey]} · ₹{item.amount}</p>
            <p className="text-slate-500">Txn {item.transactionId} · {item.status} · {item.createdAt.slice(0, 16).replace("T", " ")}{item.expiresAt ? ` · until ${item.expiresAt.slice(0, 10)}` : ""}</p>
            {item.reason ? <p className="text-red-700">{item.reason}</p> : null}
            {item.receiptUrl ? <img src={item.receiptUrl} alt="Payment receipt" className="mt-2 h-36 rounded-xl object-contain" /> : null}
            {item.status === "pending" ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <input value={reasons[item.id] ?? ""} onChange={(e) => setReasons({ ...reasons, [item.id]: e.target.value })} placeholder="Reject reason" className="rounded-xl border px-3 py-2" />
                <button type="button" onClick={() => void decide(item.id, "approved")} className="rounded-full bg-emerald-700 px-3 py-2 font-semibold text-white">Approve</button>
                <button type="button" onClick={() => void decide(item.id, "rejected")} className="rounded-full bg-red-50 px-3 py-2 font-semibold text-red-800">Reject</button>
              </div>
            ) : null}
          </article>
        ))}
      </section>
    </AdminChrome>
  );
}
