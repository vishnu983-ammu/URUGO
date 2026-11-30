"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { CategoryGlyph, ICON_OPTIONS } from "@/components/Icons";
import type { Category, Vendor } from "@/lib/types";

const empty = { name: "", slug: "", malayalam: "", icon: "bag", image: "", color: "#0F6B4C", displayOrder: "", active: true };

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeOnly, setActiveOnly] = useState(false);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [selected, setSelected] = useState<Category | null>(null);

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
    const payload = { ...form, displayOrder: form.displayOrder === "" ? undefined : Number(form.displayOrder) };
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
    });
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Category tiles</h1>
      <p className="mt-1 text-sm text-slate-500">The home grid shows active tiles in display order. Turn a tile off to hide it.</p>
      {activeOnly ? <p className="mt-2 text-sm font-semibold text-blue-800">Showing active tiles. <button type="button" className="underline" onClick={() => setActiveOnly(false)}>Show all</button></p> : null}
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      <form onSubmit={save} className="mt-5 grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
        <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-emerald-900/10 px-3 py-3" />
        <input placeholder="Slug (optional)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="rounded-xl border border-emerald-900/10 px-3 py-3" />
        <input placeholder="Malayalam label" value={form.malayalam} onChange={(e) => setForm({ ...form, malayalam: e.target.value })} className="rounded-xl border border-emerald-900/10 px-3 py-3" />
        <label className="text-sm">Icon image
          <input type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void fileToIcon(file); }} />
        </label>
        <input placeholder="Or icon image URL" value={form.image.startsWith("data:") ? "" : form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} className="rounded-xl border border-emerald-900/10 px-3 py-3" />
        <select value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} className="rounded-xl border border-emerald-900/10 px-3 py-3">
          {ICON_OPTIONS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
        </select>
        <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-12 rounded-xl border border-emerald-900/10 px-2" />
        <input type="number" placeholder="Display order" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} className="rounded-xl border border-emerald-900/10 px-3 py-3" />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active
        </label>
        <div className="flex gap-2 md:col-span-2">
          <button type="submit" className="rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white">{editing ? "Save changes" : "Add new category tile"}</button>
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
              <button type="button" onClick={() => remove(cat)} className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">Delete</button>
            </div>
          </article>
        ))}
      </div>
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
