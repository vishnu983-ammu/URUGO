"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { LoyaltyClaim } from "@/lib/types";

export default function AdminLoyaltyPage() {
  const [claims, setClaims] = useState<LoyaltyClaim[]>([]);
  const [rule, setRule] = useState(100);

  function load() {
    fetch("/api/admin/loyalty").then((r) => r.json()).then((d) => {
      setClaims(d.claims ?? []);
      setRule(d.pointsPerRupees ?? 100);
    });
  }
  useEffect(() => { load(); }, []);

  async function decide(id: string, action: "approve" | "reject") {
    await fetch("/api/admin/loyalty", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    load();
  }

  async function saveRule(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get("pointsPerRupees");
    await fetch("/api/admin/plans", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pointsPerRupees: value }) });
    load();
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Loyalty claims</h1>
      <form onSubmit={saveRule} className="mt-3 flex gap-2">
        <input name="pointsPerRupees" type="number" defaultValue={rule} className="rounded-xl border px-3 py-2" />
        <button className="rounded-xl bg-emerald-800 px-3 py-2 text-sm text-white">Rupees per point</button>
      </form>
      <div className="mt-4 space-y-3">
        {claims.map((claim) => (
          <article key={claim.id} className="rounded-2xl bg-white p-4 text-sm">
            <p className="font-semibold">{claim.status} · shop {claim.shopCode} · ₹{claim.billAmount} · {claim.points} pts</p>
            {claim.status === "pending" ? (
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => decide(claim.id, "approve")} className="rounded-xl bg-emerald-800 px-3 py-2 text-white">Approve</button>
                <button type="button" onClick={() => decide(claim.id, "reject")} className="rounded-xl bg-red-50 px-3 py-2 text-red-800">Reject</button>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </AdminChrome>
  );
}
