"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { Vendor } from "@/lib/types";

export default function ApprovalsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [filter, setFilter] = useState("pending");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetch(`/api/admin/vendors?status=${filter}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        setVendors(d.vendors ?? []);
      })
      .catch(() => setError("Could not load vendors"));
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  async function patch(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/vendors/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) setError("Could not update shop");
    load();
  }

  async function setStatus(id: string, status: string) {
    const res = await fetch(`/api/admin/vendors/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) setError("Could not update status");
    load();
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Vendor approvals</h1>
      <p className="mt-1 text-sm text-emerald-900/55">Only approved shops appear in the customer app.</p>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      <div className="mt-4 flex gap-2">
        {["pending", "approved", "rejected"].map((s) => (
          <button key={s} type="button" onClick={() => setFilter(s)} className={`rounded-full px-3 py-1 text-sm capitalize ${filter === s ? "bg-emerald-800 text-white" : "bg-white"}`}>{s}</button>
        ))}
      </div>
      <div className="mt-4 space-y-3">
        {vendors.map((v) => (
          <article key={v.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{v.name}</p>
                <p className="text-sm text-emerald-900/55">{v.category} · {v.area} · {v.phone} · code {v.shopCode || "none"} · {v.planType === "pro" ? `Pro until ${v.verifiedUntil || "—"}` : "Free plan"}</p>
                <p className="mt-1 max-w-xl text-sm">{v.description}</p>
              </div>
              <div className="flex gap-2">
                {v.status !== "approved" ? <button type="button" onClick={() => setStatus(v.id, "approved")} className="rounded-xl bg-emerald-800 px-3 py-2 text-sm font-semibold text-white">Approve</button> : null}
                {v.status !== "rejected" ? <button type="button" onClick={() => setStatus(v.id, "rejected")} className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">Reject</button> : null}
                {v.planType === "pro" ? <button type="button" onClick={() => patch(v.id, { plan_type: "free" })} className="rounded-xl bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">Revoke Pro tick</button> : null}
              </div>
            </div>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); patch(v.id, { plan_type: "pro", verified_until: data.get("verifiedUntil") }); }}>
              <input name="verifiedUntil" type="date" required className="rounded-xl border px-3 py-2 text-sm" />
              <button className="rounded-xl bg-blue-800 px-3 py-2 text-sm font-semibold text-white">Grant Pro tick</button>
            </form>
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); patch(v.id, { shopCode: new FormData(e.currentTarget).get("shopCode") }); }}>
              <input name="shopCode" defaultValue={v.shopCode ?? ""} placeholder="Shop code" className="w-28 rounded-xl border px-3 py-2 text-sm" />
              <button className="rounded-xl bg-slate-900 px-3 py-2 text-sm text-white">Save code</button>
            </form>
          </article>
        ))}
        {vendors.length === 0 ? <p className="text-sm text-emerald-900/50">Nothing in this queue.</p> : null}
      </div>
    </AdminChrome>
  );
}
