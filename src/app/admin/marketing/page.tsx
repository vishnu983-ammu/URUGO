"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { MarketingInquiry, MarketingPackage } from "@/lib/types";

const empty = { id: "", title: "", durationDays: "7", amount: "", description: "", active: true };

export default function MarketingAdminPage() {
  const [packages, setPackages] = useState<MarketingPackage[]>([]);
  const [inquiries, setInquiries] = useState<MarketingInquiry[]>([]);
  const [form, setForm] = useState(empty);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  function load() {
    fetch("/api/admin/marketing", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setPackages(d.packages ?? []);
        setInquiries(d.inquiries ?? []);
      })
      .catch(() => setError("Could not load marketing packages."));
  }

  useEffect(() => { load(); }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNote("");
    const body = {
      id: form.id || undefined,
      title: form.title,
      durationDays: Number(form.durationDays),
      amount: Number(form.amount),
      description: form.description,
      active: form.active,
    };
    const res = await fetch("/api/admin/marketing", {
      method: form.id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not save");
      return;
    }
    setForm(empty);
    setNote(form.id ? "Package updated." : "Package added.");
    load();
  }

  async function toggle(item: MarketingPackage) {
    setError("");
    const res = await fetch("/api/admin/marketing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...item, active: !item.active }),
    });
    if (!res.ok) setError("Could not update that package");
    else load();
  }

  async function remove(id: string) {
    setError("");
    const res = await fetch(`/api/admin/marketing?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) setError("Could not delete that package");
    else {
      if (form.id === id) setForm(empty);
      setNote("Package deleted.");
      load();
    }
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Marketing</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Advertisement headings, durations, and amounts shown to logged-in partners.</p>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {note ? <p className="mt-3 text-sm text-emerald-800">{note}</p> : null}
      <form onSubmit={(event) => void save(event)} className="mt-4 grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
        <label className="text-sm font-semibold md:col-span-2">Heading
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Banner Ad" className="mt-1 w-full rounded-xl border px-3 py-2" />
        </label>
        <label className="text-sm font-semibold">Duration (days)
          <input required type="number" min={1} max={365} step={1} value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2" />
        </label>
        <label className="text-sm font-semibold">Amount (₹)
          <input required type="number" min={0} step={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2" />
        </label>
        <label className="text-sm font-semibold md:col-span-2">Description (optional)
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short offer text" className="mt-1 w-full rounded-xl border px-3 py-2" />
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
          Active
        </label>
        <div className="flex items-center justify-end gap-2">
          {form.id ? <button type="button" onClick={() => setForm(empty)} className="rounded-full px-3 py-2 text-sm font-semibold text-slate-600">Cancel</button> : null}
          <button className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">{form.id ? "Save changes" : "Add package"}</button>
        </div>
      </form>
      <div className="mt-4 grid gap-3">
        {packages.map((item) => {
          const asks = inquiries.filter((inquiry) => inquiry.packageId === item.id);
          return (
            <article key={item.id} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold">{item.title}</p>
                  <p className="text-sm text-slate-600">{item.durationDays} days · ₹{item.amount}</p>
                  {item.description ? <p className="mt-1 text-sm text-slate-500">{item.description}</p> : null}
                  <p className={`mt-1 text-xs font-bold ${item.active ? "text-emerald-700" : "text-slate-400"}`}>{item.active ? "Active" : "Disabled"}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setForm({ id: item.id, title: item.title, durationDays: String(item.durationDays), amount: String(item.amount), description: item.description, active: item.active })} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold">Edit</button>
                  <button type="button" onClick={() => void toggle(item)} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800">{item.active ? "Disable" : "Enable"}</button>
                  <button type="button" onClick={() => void remove(item.id)} className="rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">Delete</button>
                </div>
              </div>
              {asks.length ? <p className="mt-2 text-xs text-slate-500">Requests: {asks.map((ask) => ask.shopName).join(", ")}</p> : null}
            </article>
          );
        })}
        {packages.length === 0 ? <p className="text-sm text-slate-500">No marketing packages yet.</p> : null}
      </div>
    </AdminChrome>
  );
}
