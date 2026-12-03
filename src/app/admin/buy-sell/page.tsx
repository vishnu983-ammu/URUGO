"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";

export default function BuySellSettingsPage() {
  const [enabled, setEnabled] = useState(true);
  const [trial, setTrial] = useState("10");
  const [fee, setFee] = useState("199");
  const [days, setDays] = useState("30");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/admin/buy-sell", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setEnabled(data.settings?.enabled !== false);
        setTrial(String(data.settings?.freeTrialDays ?? 10));
        setFee(String(data.settings?.paidFee ?? 199));
        setDays(String(data.settings?.paidDurationDays ?? 30));
      })
      .catch(() => setMessage("Could not load Buy & Sell settings."));
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    const res = await fetch("/api/admin/buy-sell", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled, free_trial_days: Number(trial), paid_fee: Number(fee), paid_duration_days: Number(days) }),
    });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? `Saved. Free trial ${data.settings?.freeTrialDays} days, one every 6 months. Paid ₹${data.settings?.paidFee} for ${data.settings?.paidDurationDays} days.` : (data.error ?? "Could not save."));
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Buy & Sell Settings</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Each signed-in user gets one free ad every 6 months. The free ad stays up for the trial length below, at most 10 days. Paid ads use the QR payment queue.</p>
      {message ? <p className="mt-3 text-sm font-semibold text-blue-800">{message}</p> : null}
      <form onSubmit={(event) => { void save(event); }} className="mt-5 grid max-w-lg gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Buy & Sell enabled
        </label>
        <label className="text-sm font-semibold">Free trial duration (days, 1–10)
          <input required type="number" min="1" max="10" value={trial} onChange={(e) => setTrial(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
        </label>
        <p className="text-sm text-slate-600">Free trial cooldown is fixed at 6 months. A user can post one free ad in that window.</p>
        <label className="text-sm font-semibold">Paid ad fee (₹)
          <input required type="number" min="0" value={fee} onChange={(e) => setFee(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
        </label>
        <label className="text-sm font-semibold">Paid ad duration (days)
          <input required type="number" min="1" max="365" value={days} onChange={(e) => setDays(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
        </label>
        <button type="submit" className="rounded-xl bg-[#0b2f66] px-4 py-3 font-semibold text-white">Save settings</button>
      </form>
    </AdminChrome>
  );
}
