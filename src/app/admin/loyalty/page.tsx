"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { LoyaltyClaim } from "@/lib/types";

type CategoryRow = { id: string; name: string; loyaltyPoints: number };
type ShopRow = { id: string; name: string; shopCode: string; partnerPoints: number; products: { id: string; name: string; loyaltyPoints: number }[] };

export default function AdminLoyaltyPage() {
  const [claims, setClaims] = useState<LoyaltyClaim[]>([]);
  const [rule, setRule] = useState(100);
  const [enabled, setEnabled] = useState(true);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [shopId, setShopId] = useState("");
  const [note, setNote] = useState("");

  function load() {
    fetch("/api/admin/loyalty").then((r) => r.json()).then((d) => {
      setClaims(d.claims ?? []);
      setRule(d.pointsPerRupees ?? 100);
      setEnabled(d.loyaltyPointsEnabled !== false);
      setCategories(d.categories ?? []);
      setShops(d.shops ?? []);
      setShopId((current) => current || d.shops?.[0]?.id || "");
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

  async function saveToggle(next: boolean) {
    setEnabled(next);
    setNote("");
    const res = await fetch("/api/admin/loyalty", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ loyaltyPointsEnabled: next }) });
    setNote(res.ok ? `Loyalty points are ${next ? "ON" : "OFF"}.` : "Could not save");
  }

  async function saveCategory(id: string, loyaltyPoints: number) {
    const res = await fetch("/api/admin/loyalty", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ categoryId: id, loyaltyPoints }) });
    setNote(res.ok ? "Category points saved." : "Could not save category points");
    if (res.ok) load();
  }

  async function saveProduct(vendorId: string, productId: string, loyaltyPoints: number) {
    const res = await fetch("/api/admin/loyalty", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vendorId, productId, loyaltyPoints }) });
    setNote(res.ok ? "Product points saved." : "Could not save product points");
    if (res.ok) load();
  }

  const selected = shops.find((shop) => shop.id === shopId);

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Loyalty Points</h1>
      {note ? <p className="mt-2 text-sm text-emerald-800">{note}</p> : null}
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
        <div>
          <p className="font-semibold">Enable / Disable Loyalty Points</p>
          <p className="text-sm text-slate-500">Turns the points badge, transfers, and new claims on or off.</p>
        </div>
        <button type="button" aria-pressed={enabled} onClick={() => void saveToggle(!enabled)} className={`relative h-8 w-14 rounded-full ${enabled ? "bg-blue-700" : "bg-slate-300"}`}>
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white ${enabled ? "left-7" : "left-1"}`} />
        </button>
      </div>
      <h2 className="mt-6 font-bold">Points per category</h2>
      <div className="mt-2 space-y-2">
        {categories.map((category) => (
          <form key={`${category.id}-${category.loyaltyPoints}`} className="flex items-center gap-2 rounded-2xl bg-white p-3" onSubmit={(event) => { event.preventDefault(); void saveCategory(category.id, Number(new FormData(event.currentTarget).get("points"))); }}>
            <p className="min-w-0 flex-1 text-sm font-semibold">{category.name}</p>
            <input name="points" type="number" min="0" step="1" defaultValue={category.loyaltyPoints} className="w-24 rounded-xl border px-3 py-2 text-sm" />
            <button className="rounded-xl bg-[#102a56] px-3 py-2 text-xs font-bold text-white">Save</button>
          </form>
        ))}
      </div>
      <h2 className="mt-6 font-bold">Points per product</h2>
      <select value={shopId} onChange={(event) => setShopId(event.target.value)} className="mt-2 w-full rounded-xl border bg-white px-3 py-2 text-sm">
        {shops.map((shop) => <option key={shop.id} value={shop.id}>{shop.name} · {shop.shopCode} · partner {shop.partnerPoints} pts</option>)}
      </select>
      <div className="mt-2 space-y-2">
        {(selected?.products ?? []).map((product) => (
          <form key={`${product.id}-${product.loyaltyPoints}`} className="flex items-center gap-2 rounded-2xl bg-white p-3" onSubmit={(event) => { event.preventDefault(); void saveProduct(selected!.id, product.id, Number(new FormData(event.currentTarget).get("points"))); }}>
            <p className="min-w-0 flex-1 text-sm font-semibold">{product.name}</p>
            <input name="points" type="number" min="0" step="1" defaultValue={product.loyaltyPoints} className="w-24 rounded-xl border px-3 py-2 text-sm" />
            <button className="rounded-xl bg-[#102a56] px-3 py-2 text-xs font-bold text-white">Save</button>
          </form>
        ))}
      </div>
      <h2 className="mt-6 font-bold">Loyalty claims</h2>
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
