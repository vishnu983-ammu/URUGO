"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { BadgeToggle } from "@/components/VerifiedTick";
import { TRAVEL_LABELS } from "@/lib/travel";
import type { TravelAgency } from "@/lib/types";

export default function AdminTravelPage() {
  const [agencies, setAgencies] = useState<TravelAgency[]>([]);
  const [message, setMessage] = useState("");

  function load() {
    fetch("/api/admin/travel-agencies", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setAgencies(data.agencies ?? []))
      .catch(() => setMessage("Could not load travel agencies."));
  }

  useEffect(() => { load(); }, []);

  async function save(id: string, patch: Record<string, unknown>) {
    const res = await fetch("/api/admin/travel-agencies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    setMessage(res.ok ? "Saved." : "Could not update that agency.");
    load();
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Travel Agencies</h1>
      <p className="mt-1 text-sm text-slate-500">Approve agencies before they appear in the directory. The verified tick and Pro dates use the same listing rules as shops.</p>
      {message ? <p className="mt-3 text-sm font-semibold text-blue-800">{message}</p> : null}
      <div className="mt-4 grid gap-3">
        {agencies.length === 0 ? <p className="text-sm text-slate-500">No travel agencies yet.</p> : null}
        {agencies.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-bold">{item.name}</p>
            <p className="text-sm text-slate-600">{item.ownerName} · {item.phone} · {item.location} · {item.status}</p>
            <p className="mt-1 text-sm">{item.services.map((service) => TRAVEL_LABELS[service]).join(" · ")}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => void save(item.id, { status: "approved" })} className="rounded-full bg-emerald-700 px-3 py-1.5 text-sm font-bold text-white">Approve</button>
              <button type="button" onClick={() => void save(item.id, { status: "rejected" })} className="rounded-full bg-red-50 px-3 py-1.5 text-sm font-bold text-red-800">Reject</button>
              <BadgeToggle on={item.isVerifiedBadge === true} onChange={(on) => void save(item.id, { isVerifiedBadge: on })} />
              <label className="text-xs font-semibold">Priority
                <input type="number" min={0} max={99} defaultValue={item.listingPriority ?? 0} onBlur={(e) => void save(item.id, { listingPriority: Number(e.target.value) })} className="ml-2 w-16 rounded-lg border px-2 py-1 font-normal" />
              </label>
              <label className="text-xs font-semibold">Pro until
                <input type="date" defaultValue={item.verifiedUntil ?? ""} onBlur={(e) => void save(item.id, { planType: e.target.value ? "pro" : "free", isVerified: Boolean(e.target.value), verifiedUntil: e.target.value })} className="ml-2 rounded-lg border px-2 py-1 font-normal" />
              </label>
            </div>
          </article>
        ))}
      </div>
    </AdminChrome>
  );
}
