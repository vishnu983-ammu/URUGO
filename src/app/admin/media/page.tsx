"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { ProductForm } from "@/components/ProductForm";
import type { CategoryMode, Product } from "@/lib/types";

type RequestRow = { id: string; targetName: string; targetType: string; status: string; screenshotUrl: string; createdAt: string; kind?: string; requestedQuota?: number };
type CategoryRow = { id: string; name: string; slug: string; mode?: CategoryMode; freePhotoLimit?: number | null; proPhotoLimit?: number | null; freeProductLimit?: number | null; proProductTiers?: number[] | null };
type ShopRow = { id: string; name: string; category: string; photoQuota: number; productQuota: number; products: number };
type SubRow = { id: string; name: string; mode?: CategoryMode };

export default function MediaSettingsPage() {
  const [free, setFree] = useState("3");
  const [pro, setPro] = useState("12");
  const [freeProducts, setFreeProducts] = useState("5");
  const [tiers, setTiers] = useState("25, 50, 100");
  const [note, setNote] = useState("");
  const [qr, setQr] = useState("");
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [catalogShop, setCatalogShop] = useState("");
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [message, setMessage] = useState("");

  async function load() {
    const data = await fetch("/api/admin/media").then((res) => res.json());
    if (!data.media) return;
    setFree(String(data.media.freePhotoLimit));
    setPro(String(data.media.proPhotoLimit));
    setFreeProducts(String(data.media.freeProductLimit ?? 5));
    setTiers((data.media.proProductTiers ?? [25, 50, 100]).join(", "));
    setNote(data.media.paymentNote);
    setQr(data.media.paymentQrUrl);
    setRequests(data.requests ?? []);
    setCategories(data.categories ?? []);
    setSubs(data.subcategories ?? []);
    setShops(data.shops ?? []);
  }

  useEffect(() => { void load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/media", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ free_photo_limit: Number(free), pro_photo_limit: Number(pro), free_product_limit: Number(freeProducts), pro_product_tiers: tiers, payment_note: note, payment_qr_url: qr }) });
    const data = await res.json();
    setMessage(res.ok ? "Limits saved for every category that does not set its own." : data.error ?? "Could not save");
  }

  async function file(selected: File) {
    const bitmap = await createImageBitmap(selected);
    const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    setQr(canvas.toDataURL("image/jpeg", 0.85));
  }

  async function decide(id: string, status: "approved" | "rejected") {
    await fetch(`/api/admin/photo-upgrades/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    await load();
  }

  async function saveCategory(row: CategoryRow, patch: Record<string, unknown>) {
    await fetch(`/api/admin/categories/${row.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    await load();
  }

  async function saveSub(row: SubRow, mode: CategoryMode) {
    await fetch(`/api/admin/freelancer-subcategories/${row.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }) });
    await load();
  }

  async function saveShop(row: ShopRow, field: "photo_quota" | "product_quota", value: string) {
    await fetch(`/api/admin/vendors/${row.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [field]: Number(value || 0) }) });
    await load();
  }

  async function openCatalog(id: string) {
    setCatalogShop(id);
    setEditing(null);
    const data = await fetch(`/api/admin/vendors/${id}/products`).then((res) => res.json());
    setCatalog(data.products ?? []);
  }

  async function saveProduct(body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/vendors/${catalogShop}/products`, { method: body.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Could not save the product");
    setEditing(null);
    await openCatalog(catalogShop);
  }

  return (
    <AdminChrome>
      <h1 className="mb-4 text-2xl font-bold">Category limits and Pro upgrades</h1>
      <form onSubmit={save} className="grid max-w-xl gap-3 rounded-2xl border bg-white p-4">
        <p className="text-sm text-slate-600">Service categories use the photo limits. Supermarkets, shops, and other retail categories use the product limits. The same payment QR unlocks either one after you approve the screenshot.</p>
        <label className="text-sm font-semibold">Free photo limit<input value={free} onChange={(e) => setFree(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2" /></label>
        <label className="text-sm font-semibold">Pro photo limit<input value={pro} onChange={(e) => setPro(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2" /></label>
        <label className="text-sm font-semibold">Free product limit<input value={freeProducts} onChange={(e) => setFreeProducts(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2" /></label>
        <label className="text-sm font-semibold">Pro product tiers<input value={tiers} onChange={(e) => setTiers(e.target.value)} placeholder="25, 50, 100" className="mt-1 w-full rounded-xl border px-3 py-2" /></label>
        <label className="text-sm font-semibold">Payment note<textarea value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2" rows={3} /></label>
        <label className="text-sm font-semibold">Payment QR<input type="file" accept="image/*" onChange={(e) => { const selected = e.target.files?.[0]; if (selected) void file(selected); }} className="mt-1 block text-sm" /></label>
        {qr ? <img src={qr} alt="Current payment QR" className="h-36 w-36 rounded-xl border object-contain" /> : null}
        <button className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-semibold text-white">Save global limits</button>
        {message ? <p className="text-sm">{message}</p> : null}
      </form>

      <section className="mt-6 overflow-x-auto">
        <h2 className="font-bold">Categories</h2>
        <table className="mt-2 w-full min-w-[640px] text-left text-sm">
          <thead><tr className="text-slate-500"><th className="py-2">Name</th><th>Mode</th><th>Own free limit</th><th></th></tr></thead>
          <tbody>
            {categories.map((row) => (
              <tr key={row.id} className="border-t">
                <td className="py-2 font-medium">{row.name}</td>
                <td>
                  <select defaultValue={row.mode ?? "product"} onChange={(e) => saveCategory(row, { mode: e.target.value })} className="rounded-lg border px-2 py-1">
                    <option value="service">Service / freelancer</option>
                    <option value="product">Product / retail</option>
                  </select>
                </td>
                <td>
                  <input key={`${row.id}-${row.mode}-${row.freePhotoLimit}-${row.freeProductLimit}`} defaultValue={String((row.mode === "service" ? row.freePhotoLimit : row.freeProductLimit) ?? "")} placeholder="Global" id={`limit-${row.id}`} className="w-24 rounded-lg border px-2 py-1" />
                </td>
                <td><button type="button" className="text-blue-700" onClick={() => { const input = document.getElementById(`limit-${row.id}`) as HTMLInputElement | null; const value = input?.value ?? ""; saveCategory(row, row.mode === "service" ? { free_photo_limit: value } : { free_product_limit: value }); }}>Save</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-6">
        <h2 className="font-bold">Freelancer trades</h2>
        <div className="mt-2 grid gap-2">
          {subs.map((row) => (
            <label key={row.id} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm">
              <span>{row.name}</span>
              <select value={row.mode ?? "service"} onChange={(e) => saveSub(row, e.target.value === "product" ? "product" : "service")} className="rounded-lg border px-2 py-1">
                <option value="service">Service / freelancer</option>
                <option value="product">Product / retail</option>
              </select>
            </label>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <h2 className="font-bold">Per-shop quota override</h2>
        <p className="text-sm text-slate-500">Enter 0 to use the free limit. A higher number unlocks that many photos or products without waiting for a screenshot.</p>
        <div className="mt-2 grid gap-2">
          {shops.map((row) => {
            const mode = categories.find((item) => item.slug === row.category)?.mode ?? "product";
            return (
              <div key={row.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm">
                <span className="min-w-40 flex-1 font-medium">{row.name}</span>
                <span className="text-xs text-slate-500">{mode === "service" ? "photos" : "products"}</span>
                <input key={`${row.id}-${row.photoQuota}-${row.productQuota}`} defaultValue={String(mode === "service" ? row.photoQuota : row.productQuota)} className="w-20 rounded-lg border px-2 py-1" id={`shop-${row.id}`} />
                <button type="button" className="text-blue-700" onClick={() => { const input = document.getElementById(`shop-${row.id}`) as HTMLInputElement | null; saveShop(row, mode === "service" ? "photo_quota" : "product_quota", input?.value ?? "0"); }}>Save</button>
                {mode === "product" ? <button type="button" className="text-blue-700" onClick={() => openCatalog(row.id)}>Edit catalog</button> : null}
              </div>
            );
          })}
        </div>
        {catalogShop ? (
          <div className="mt-3 grid max-w-xl gap-3 rounded-2xl border bg-white p-4">
            <h3 className="font-bold">{shops.find((item) => item.id === catalogShop)?.name} catalog</h3>
            <ProductForm key={editing?.id ?? "new"} product={editing} onSave={saveProduct} />
            <ul className="text-sm">
              {catalog.map((item) => <li key={item.id} className="flex justify-between border-t py-2"><span>{item.name} · {item.unit} · ₹{item.price}</span><button type="button" className="text-blue-700" onClick={() => setEditing(item)}>Edit</button></li>)}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="mt-6 grid gap-3">
        <h2 className="font-bold">Payment screenshots</h2>
        {requests.map((item) => (
          <article key={item.id} className="flex flex-wrap items-center gap-3 rounded-2xl border bg-white p-3">
            <img src={item.screenshotUrl} alt="" className="h-20 w-20 rounded-lg object-cover" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{item.targetName}</p>
              <p className="text-xs text-slate-500">{item.targetType} · {item.kind ?? "photos"} · {item.requestedQuota ? `${item.requestedQuota} unlocked if approved · ` : ""}{item.status} · {item.createdAt.slice(0, 10)}</p>
            </div>
            {item.status === "pending_approval" ? (
              <>
                <button onClick={() => decide(item.id, "approved")} className="rounded-full bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white">Approve</button>
                <button onClick={() => decide(item.id, "rejected")} className="rounded-full bg-red-100 px-3 py-1.5 text-sm font-semibold text-red-800">Reject</button>
              </>
            ) : null}
          </article>
        ))}
      </section>
    </AdminChrome>
  );
}
