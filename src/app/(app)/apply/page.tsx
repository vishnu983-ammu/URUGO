"use client";

import { useState } from "react";
import { useCategories } from "@/hooks/useCategories";

export default function ApplyPage() {
  const { categories, loading } = useCategories();
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);
  const [whatsappUrl, setWhatsappUrl] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    const gallery = String(form.get("gallery") ?? "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 10);
    const res = await fetch("/api/vendor-apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        category: form.get("category"),
        description: form.get("description"),
        address: form.get("address"),
        area: form.get("area"),
        phone: form.get("phone"),
        whatsapp: form.get("whatsapp"),
        gallery,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not submit");
      return;
    }
    setOk(true);
  }

  async function sendInquiry(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    const form = new FormData((e.currentTarget.form as HTMLFormElement));
    const res = await fetch("/api/partner-inquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businessName: form.get("name"),
        ownerName: form.get("ownerName"),
        phone: form.get("phone"),
        address: form.get("address"),
        category: form.get("category"),
        area: form.get("area"),
      }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "Could not send inquiry");
    else setWhatsappUrl(data.whatsapp);
  }

  if (ok) {
    return (
      <div className="px-4 py-10 text-center">
        <h1 className="text-2xl font-bold">Submitted for approval</h1>
        <p className="mt-2 text-sm text-emerald-900/65">It appears in the app only after an admin approves it.</p>
      </div>
    );
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">List your business</h1>
      <p className="text-sm text-emerald-900/60">Up to 10 gallery photo URLs. Hidden until approved.</p>
      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        <label className="block text-sm font-medium">Shop name<input name="name" required className="mt-1 w-full rounded-xl border border-emerald-900/10 bg-white px-3 py-3" /></label>
        <label className="block text-sm font-medium">Owner name<input name="ownerName" className="mt-1 w-full rounded-xl border border-emerald-900/10 bg-white px-3 py-3" /></label>
        <label className="block text-sm font-medium">
          Category
          <select name="category" required className="mt-1 w-full rounded-xl border border-emerald-900/10 bg-white px-3 py-3" disabled={loading}>
            {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">Area<input name="area" placeholder="Town Hall, CMC…" className="mt-1 w-full rounded-xl border border-emerald-900/10 bg-white px-3 py-3" /></label>
        <label className="block text-sm font-medium">Address<input name="address" required className="mt-1 w-full rounded-xl border border-emerald-900/10 bg-white px-3 py-3" /></label>
        <label className="block text-sm font-medium">About<textarea name="description" rows={3} className="mt-1 w-full rounded-xl border border-emerald-900/10 bg-white px-3 py-3" /></label>
        <label className="block text-sm font-medium">Phone<input name="phone" required className="mt-1 w-full rounded-xl border border-emerald-900/10 bg-white px-3 py-3" /></label>
        <label className="block text-sm font-medium">WhatsApp<input name="whatsapp" placeholder="9198xxxxxxxx" className="mt-1 w-full rounded-xl border border-emerald-900/10 bg-white px-3 py-3" /></label>
        <label className="block text-sm font-medium">Gallery URLs<textarea name="gallery" rows={4} className="mt-1 w-full rounded-xl border border-emerald-900/10 bg-white px-3 py-3 text-sm" /></label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button type="submit" className="w-full rounded-2xl bg-emerald-800 py-3 font-semibold text-white">Submit for approval</button>
        <button type="button" onClick={sendInquiry} className="w-full rounded-2xl border border-blue-200 py-3 font-semibold text-blue-800">Send partner inquiry on WhatsApp</button>
        {whatsappUrl ? <a href={whatsappUrl} className="block text-center text-sm font-semibold text-blue-700">Open WhatsApp</a> : null}
      </form>
    </div>
  );
}
