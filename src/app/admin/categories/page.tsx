"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { CategoryGlyph } from "@/components/Icons";
import { CATEGORY_SYMBOLS, DimensionalIcon, symbolMark, symbolTint } from "@/components/CategorySymbols";
import type { Category, CategoryMode, Vendor } from "@/lib/types";

const empty = { name: "", slug: "", malayalam: "", icon: "cart", image: "", color: "#0F6B4C", displayOrder: "", active: true, mode: "product" as CategoryMode };

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeOnly, setActiveOnly] = useState(false);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [selected, setSelected] = useState<Category | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);

  const load = useCallback(() => {
    fetch("/api/admin/categories")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        setCategories(d.categories ?? []);
      })
      .catch(() => setError("Could not load categories"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    fetch("/api/admin/vendors").then((r) => r.json()).then((d) => setVendors(d.vendors ?? []));
    setActiveOnly(new URLSearchParams(window.location.search).get("active") === "1");
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const payload = {
      ...form,
      display_order: form.displayOrder === "" ? undefined : Number(form.displayOrder),
      category_mode: form.mode === "service" ? "service_freelancer" : "product_catalog",
    };
    const res = await fetch(editing ? `/api/admin/categories/${editing}` : "/api/admin/categories", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not save");
      return;
    }
    setForm(empty);
    setEditing(null);
    load();
  }

  async function reorder(index: number, dir: -1 | 1) {
    const next = [...categories];
    const swap = index + dir;
    if (swap < 0 || swap >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(swap, 0, item);
    setCategories(next);
    const res = await fetch("/api/admin/categories/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: next.map((c) => c.id) }),
    });
    if (!res.ok) setError("Could not reorder");
    load();
  }

  async function toggle(cat: Category) {
    await fetch(`/api/admin/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !cat.active }),
    });
    load();
  }

  async function remove(cat: Category) {
    const res = await fetch(`/api/admin/categories/${cat.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "Could not delete");
    if (editing === cat.id) {
      setEditing(null);
      setForm(empty);
    }
    setPendingDelete(null);
    setSelected(null);
    load();
  }

  async function fileToIcon(file: File) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    setForm((current) => ({ ...current, image: canvas.toDataURL("image/jpeg", 0.8) }));
  }

  function startEdit(cat: Category) {
    setEditing(cat.id);
    setForm({
      name: cat.name,
      slug: cat.slug,
      malayalam: cat.malayalam,
      icon: cat.icon,
      image: cat.image,
      color: cat.color,
      displayOrder: String(cat.displayOrder),
      active: cat.active,
      mode: cat.mode === "service" ? "service" : "product",
    });
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Category tiles</h1>
      <p className="mt-1 text-sm text-slate-500">The home grid shows active tiles in display order. Turn a tile off to hide it.</p>
      {activeOnly ? <p className="mt-2 text-sm font-semibold text-blue-800">Showing active tiles. <button type="button" className="underline" onClick={() => setActiveOnly(false)}>Show all</button></p> : null}
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      <form onSubmit={save} className="mt-5 grid gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2">
          <input required placeholder="Name, e.g. Supermarket" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-emerald-900/10 px-3 py-3" />
          <input placeholder="Slug (optional)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="rounded-xl border border-emerald-900/10 px-3 py-3" />
          <input placeholder="Malayalam label" value={form.malayalam} onChange={(e) => setForm({ ...form, malayalam: e.target.value })} className="rounded-xl border border-emerald-900/10 px-3 py-3" />
          <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value === "service" ? "service" : "product" })} className="rounded-xl border border-emerald-900/10 px-3 py-3">
            <option value="product">Product catalog</option>
            <option value="service">Service / freelancer</option>
          </select>
          <label className="text-sm font-semibold">Position
            <select value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} className="mt-1 w-full rounded-xl border border-emerald-900/10 px-3 py-3 font-normal">
              <option value="">Next open position</option>
              {Array.from({ length: categories.length + (editing ? 0 : 1) }, (_, index) => String(index + 1)).map((position) => <option key={position} value={position}>Position {position}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Or type the order
            <input type="number" min={1} placeholder="Display order" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} className="mt-1 w-full rounded-xl border border-emerald-900/10 px-3 py-3 font-normal" />
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active on the home screen
          </label>
        </div>
        <div>
          <p className="text-sm font-semibold">Symbol</p>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {CATEGORY_SYMBOLS.map((symbol) => (
              <button key={symbol.id} type="button" onClick={() => setForm({ ...form, icon: symbol.id, image: "" })} className={`rounded-2xl border px-2 py-2 text-left ${form.icon === symbol.id && !form.image ? "border-[#102a56] bg-blue-50" : "border-slate-100 bg-white"}`}>
                <span className="grid h-10 w-10 place-items-center rounded-2xl" style={{ background: `linear-gradient(180deg, #fff, ${symbol.tint})` }}><DimensionalIcon name={symbol.id} /></span>
                <span className="mt-1 block text-[11px] font-semibold leading-tight">{symbol.label}</span>
              </button>
            ))}
          </div>
        </div>
        <label className="text-sm font-semibold">Custom image, if you do not want a built-in symbol
          <input type="file" accept="image/*" className="mt-1 block w-full text-sm font-normal" onChange={(e) => { const file = e.target.files?.[0]; if (file) void fileToIcon(file); }} />
        </label>
        <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white shadow" style={{ background: `linear-gradient(180deg, #fff, ${symbolTint(symbolMark(form.icon) || "cart")})` }}>
            {form.image ? <img src={form.image} alt="" className="h-9 w-9 rounded-md object-cover" /> : <DimensionalIcon name={symbolMark(form.icon) || "cart"} />}
          </span>
          <div>
            <p className="text-xs font-semibold text-slate-500">Home preview</p>
            <p className="font-bold">{form.name || "Tile name"}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white">{editing ? "Save changes" : "Add tile"}</button>
          {editing ? <button type="button" onClick={() => { setEditing(null); setForm(empty); }} className="rounded-xl bg-emerald-50 px-4 py-3">Cancel</button> : null}
        </div>
      </form>
      {loading ? <p className="mt-4 text-sm">Loading…</p> : null}
      <div className="mt-6 space-y-3">
        {categories.filter((cat) => !activeOnly || cat.active).map((cat) => (
          <article key={cat.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4">
            <button type="button" onClick={() => setSelected(cat)} className="flex items-center gap-3 text-left">
              <CategoryGlyph icon={cat.icon} image={cat.image} color={cat.color} />
              <div>
                <p className="font-semibold">{cat.name}</p>
                <p className="text-xs text-emerald-900/50">{cat.mode === "service" ? "Service / portfolio" : "Product catalog"} · order {cat.displayOrder} · {vendors.filter((shop) => shop.category === cat.slug).length} listings · {cat.active ? "Active" : "Hidden"}</p>
              </div>
            </button>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => reorder(categories.findIndex((item) => item.id === cat.id), -1)} className="rounded-xl bg-emerald-50 px-3 py-2 text-sm">Up</button>
              <button type="button" onClick={() => reorder(categories.findIndex((item) => item.id === cat.id), 1)} className="rounded-xl bg-emerald-50 px-3 py-2 text-sm">Down</button>
              <button type="button" aria-pressed={cat.active} onClick={() => toggle(cat)} className={`relative h-7 w-12 rounded-full ${cat.active ? "bg-emerald-600" : "bg-slate-300"}`}>
                <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white ${cat.active ? "left-5" : "left-0.5"}`} />
              </button>
              <button type="button" onClick={() => startEdit(cat)} className="rounded-xl bg-emerald-50 px-3 py-2 text-sm">Edit</button>
              <button type="button" onClick={() => setPendingDelete(cat)} className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">Delete</button>
            </div>
          </article>
        ))}
      </div>
      {pendingDelete ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/45 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-bold">Delete {pendingDelete.name}?</h2>
            <p className="mt-2 text-sm text-slate-600">This tile leaves the home screen immediately. Saved shops stay in the database and show again if you add a tile with the same name. {vendors.filter((shop) => shop.category === pendingDelete.slug).length} listings use this category today.</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => void remove(pendingDelete)} className="rounded-full bg-red-700 px-4 py-2 text-sm font-semibold text-white">Delete tile</button>
              <button type="button" onClick={() => setPendingDelete(null)} className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
      {selected ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={() => setSelected(null)}>
          <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setSelected(null)} className="text-sm text-slate-500">Close</button>
            <h2 className="mt-2 text-xl font-bold">{selected.name}</h2>
            <p className="text-sm text-slate-500">{selected.mode === "service" ? "Service / portfolio" : "Product catalog"} · order {selected.displayOrder} · {selected.active ? "Active" : "Hidden"}</p>
            <p className="mt-3 text-sm">{selected.malayalam || "No Malayalam label"} · slug {selected.slug}</p>
            <button type="button" onClick={() => { startEdit(selected); setSelected(null); }} className="mt-4 rounded-full bg-emerald-800 px-4 py-2 text-sm font-semibold text-white">Edit configuration</button>
            <h3 className="mt-5 font-bold">Assigned listings</h3>
            <ul className="mt-2 text-sm">
              {vendors.filter((shop) => shop.category === selected.slug).map((shop) => <li key={shop.id} className="border-t py-2">{shop.name} · {shop.status}</li>)}
            </ul>
          </aside>
        </div>
      ) : null}
    </AdminChrome>
  );
}
