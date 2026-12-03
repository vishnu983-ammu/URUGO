"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";

export default function RealEstateSettingsPage() {
  const [enabled, setEnabled] = useState(true);
  const [fee, setFee] = useState("499");
  const [days, setDays] = useState("30");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/admin/real-estate", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setEnabled(data.settings?.enabled !== false);
        setFee(String(data.settings?.fee ?? 499));
        setDays(String(data.settings?.durationDays ?? 30));
      })
      .catch(() => setMessage("Could not load Real Estate settings."));
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    const res = await fetch("/api/admin/real-estate", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled, fee: Number(fee), duration_days: Number(days) }),
    });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? `Saved. Fee ₹${data.settings?.fee} for ${data.settings?.durationDays} days.` : (data.error ?? "Could not save."));
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Real Estate Ad Settings</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Signed-in users pay this amount. After you verify the payment, the listing stays active for the duration below.</p>
      {message ? <p className="mt-3 text-sm font-semibold text-blue-800">{message}</p> : null}
      <form onSubmit={(event) => { void save(event); }} className="mt-5 grid max-w-lg gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Real Estate ads enabled
        </label>
        <label className="text-sm font-semibold">Ad fee (₹)
          <input required type="number" min="0" value={fee} onChange={(e) => setFee(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
        </label>
        <label className="text-sm font-semibold">Ad duration (days)
          <input required type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
        </label>
        <button type="submit" className="rounded-xl bg-[#0b2f66] px-4 py-3 font-semibold text-white">Save settings</button>
      </form>
    </AdminChrome>
  );
}
