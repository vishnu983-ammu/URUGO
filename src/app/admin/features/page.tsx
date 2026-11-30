"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { FeatureFlags } from "@/lib/types";

const ROWS: { key: keyof FeatureFlags; label: string; detail: string }[] = [
  { key: "show_search_bar", label: "Search bar", detail: "Search field and Near Me on the home screen." },
  { key: "show_offer_banner", label: "Scrolling offer banner", detail: "Scheduled ad carousel. Only in-date, active banners appear." },
  { key: "show_nearby_businesses", label: "Nearby businesses", detail: "Horizontal nearby shop cards." },
  { key: "show_special_deals", label: "Today's special deals", detail: "Priced product deals strip." },
  { key: "show_loyalty_section", label: "Loyalty section", detail: "Loyalty points link on the home screen." },
];

const initial: FeatureFlags = {
  show_search_bar: true,
  show_offer_banner: true,
  show_nearby_businesses: true,
  show_special_deals: true,
  show_loyalty_section: true,
};

export default function FeatureControlsPage() {
  const [flags, setFlags] = useState<FeatureFlags>(initial);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const load = useCallback(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.features) setFlags(d.features);
      })
      .catch(() => setError("Could not load feature switches"));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(key: keyof FeatureFlags) {
    const next = !flags[key];
    setFlags({ ...flags, [key]: next });
    setSaved("");
    setError("");
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value: next }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFlags((current) => ({ ...current, [key]: !next }));
      setError(data.error ?? "Could not save");
      return;
    }
    setFlags(data.features);
    setSaved("Saved. The home screen picks this up within a few seconds.");
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Feature switches</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Turn home-screen sections on or off. These settings are stored with the app data and only a Super Admin session can change them.</p>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {saved ? <p className="mt-3 text-sm text-emerald-700">{saved}</p> : null}
      <div className="mt-5 grid gap-3">
        {ROWS.map((row) => {
          const on = flags[row.key];
          return (
            <div key={row.key} className="flex items-center justify-between gap-4 rounded-2xl bg-white p-4 shadow-sm">
              <div>
                <p className="font-semibold">{row.label}</p>
                <p className="text-sm text-slate-500">{row.detail}</p>
              </div>
              <button type="button" aria-pressed={on} onClick={() => toggle(row.key)} className={`relative h-8 w-14 shrink-0 rounded-full ${on ? "bg-blue-700" : "bg-slate-300"}`}>
                <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${on ? "left-7" : "left-1"}`} />
              </button>
              <span className={`hidden w-12 text-xs font-bold sm:inline ${on ? "text-emerald-700" : "text-slate-400"}`}>{on ? "ON" : "OFF"}</span>
            </div>
          );
        })}
      </div>
    </AdminChrome>
  );
}
