"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { bannerIsLive } from "@/lib/remote-config";
import type { Banner, Vendor } from "@/lib/types";

type Draft = {
  title: string;
  subtitle: string;
  image: string;
  startsAt: string;
  endsAt: string;
  active: boolean;
  actionType: "whatsapp" | "shop";
  whatsappNumber: string;
  whatsappMessage: string;
  vendorId: string;
  displayOrder: string;
};

const empty: Draft = {
  title: "",
  subtitle: "",
  image: "",
  startsAt: "",
  endsAt: "",
  active: true,
  actionType: "shop",
  whatsappNumber: "",
  whatsappMessage: "",
  vendorId: "",
  displayOrder: "",
};

export default function OfferBannersPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [draft, setDraft] = useState<Draft>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [shopQuery, setShopQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [liveOnly, setLiveOnly] = useState(false);
  const [selected, setSelected] = useState<Banner | null>(null);

  const load = useCallback(() => {
    fetch("/api/admin/banners").then((r) => r.json()).then((d) => setBanners(d.banners ?? []));
    fetch("/api/admin/vendors?status=approved").then((r) => r.json()).then((d) => setVendors(d.vendors ?? []));
  }, []);

  useEffect(() => {
    load();
    setLiveOnly(new URLSearchParams(window.location.search).get("live") === "1");
  }, [load]);

  const shopMatches = useMemo(() => {
    const q = shopQuery.trim().toLowerCase();
    return vendors.filter((vendor) => !q || vendor.name.toLowerCase().includes(q)).slice(0, 8);
  }, [shopQuery, vendors]);

  async function fileToImage(file: File) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    setDraft((current) => ({ ...current, image: canvas.toDataURL("image/jpeg", 0.82) }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (draft.subtitle.trim().length < 2) {
      setError("Description is required");
      return;
    }
    if (draft.actionType === "shop" && !draft.vendorId) {
      setError("Choose a tagged shop, or switch to a WhatsApp number");
      return;
    }
    if (draft.actionType === "whatsapp" && draft.whatsappNumber.replace(/\D/g, "").length < 10) {
      setError("Enter a WhatsApp number, or switch to a tagged shop");
      return;
    }
    const payload = {
      title: draft.title,
      subtitle: draft.subtitle,
      image: draft.image,
      start_date: draft.startsAt,
      end_date: draft.endsAt,
      is_active: draft.active,
      action_type: draft.actionType,
      whatsapp_number: draft.whatsappNumber,
      whatsapp_message: draft.whatsappMessage,
      linked_shop_id: draft.vendorId,
      display_order: draft.displayOrder,
    };
    const res = await fetch(editing ? `/api/admin/banners/${editing}` : "/api/admin/banners", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not save banner");
      return;
    }
    setDraft(empty);
    setEditing(null);
    setShopQuery("");
    setNotice(editing ? "Banner updated." : "Banner added.");
    load();
  }

  async function toggle(banner: Banner) {
    await fetch(`/api/admin/banners/${banner.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !banner.active }),
    });
    load();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/banners/${id}`, { method: "DELETE" });
    if (editing === id) {
      setEditing(null);
      setDraft(empty);
    }
    load();
  }

  function startEdit(banner: Banner) {
    setEditing(banner.id);
    setDraft({
      title: banner.title,
      subtitle: banner.subtitle,
      image: banner.image,
      startsAt: (banner.startsAt || "").slice(0, 10),
      endsAt: (banner.endsAt || "").slice(0, 10),
      active: banner.active,
      actionType: banner.actionType === "whatsapp" ? "whatsapp" : "shop",
      whatsappNumber: banner.whatsappNumber || "",
      whatsappMessage: banner.whatsappMessage || "",
      vendorId: banner.vendorId || "",
      displayOrder: banner.displayOrder != null ? String(banner.displayOrder) : "",
    });
    setShopQuery(vendors.find((vendor) => vendor.id === banner.vendorId)?.name ?? "");
  }

  const selectedShop = vendors.find((vendor) => vendor.id === draft.vendorId);

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Special offers</h1>
      {liveOnly ? <p className="mt-2 text-sm font-semibold text-blue-800">Showing banners that are active and inside their dates. <button type="button" className="underline" onClick={() => setLiveOnly(false)}>Show all</button></p> : null}
      <p className="mt-1 max-w-2xl text-sm text-slate-500">A special offer scrolls on the home screen while it is ON and today is inside its dates. Choose either a tagged shop or a WhatsApp number.</p>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-emerald-700">{notice}</p> : null}
      <form onSubmit={save} className="mt-5 grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
        <p className="font-semibold md:col-span-2">{editing ? "Edit special offer" : "Add special offer"}</p>
        <input required placeholder="Offer title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="rounded-xl border px-3 py-3" />
        <input required minLength={2} placeholder="Description" value={draft.subtitle} onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })} className="rounded-xl border px-3 py-3" />
        <label className="text-sm md:col-span-2">
          Photo
          <input type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void fileToImage(file); }} />
        </label>
        {draft.image ? <img src={draft.image} alt="" className="h-24 w-full rounded-xl object-cover md:col-span-2" /> : null}
        <input placeholder="Or paste an image URL" value={draft.image.startsWith("data:") ? "" : draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} className="rounded-xl border px-3 py-3 md:col-span-2" />
        <label className="text-sm">Start date
          <input required type="date" value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-3" />
        </label>
        <label className="text-sm">End date
          <input required type="date" value={draft.endsAt} onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-3" />
        </label>
        <label className="text-sm">Display order
          <input type="number" value={draft.displayOrder} onChange={(e) => setDraft({ ...draft, displayOrder: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-3" />
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> Active
        </label>
        <fieldset className="grid gap-2 rounded-xl border p-3 text-sm md:col-span-2">
          <legend className="px-1 font-semibold">Tap behavior</legend>
          <label className="flex items-center gap-2"><input type="radio" name="offer-target" checked={draft.actionType === "shop"} onChange={() => setDraft({ ...draft, actionType: "shop", whatsappNumber: "", whatsappMessage: "" })} /> Tagged shop</label>
          <label className="flex items-center gap-2"><input type="radio" name="offer-target" checked={draft.actionType === "whatsapp"} onChange={() => setDraft({ ...draft, actionType: "whatsapp", vendorId: "" })} /> WhatsApp number</label>
        </fieldset>
        {draft.actionType === "whatsapp" ? (
          <>
            <input required placeholder="WhatsApp number, e.g. 91XXXXXXXXXX" value={draft.whatsappNumber} onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })} className="rounded-xl border px-3 py-3" />
            <input placeholder="Pre-filled message (optional)" value={draft.whatsappMessage} onChange={(e) => setDraft({ ...draft, whatsappMessage: e.target.value })} className="rounded-xl border px-3 py-3" />
          </>
        ) : (
          <div className="md:col-span-2">
            <input placeholder="Search shops" value={shopQuery} onChange={(e) => setShopQuery(e.target.value)} className="w-full rounded-xl border px-3 py-3" />
            <p className="mt-1 text-xs text-slate-500">{selectedShop ? `Selected: ${selectedShop.name}` : "Choose a shop"}</p>
            <div className="mt-2 grid gap-1 sm:grid-cols-2">
              {shopMatches.map((vendor) => (
                <button key={vendor.id} type="button" onClick={() => { setDraft({ ...draft, vendorId: vendor.id }); setShopQuery(vendor.name); }} className={`rounded-xl px-3 py-2 text-left text-sm ${draft.vendorId === vendor.id ? "bg-blue-700 text-white" : "bg-slate-50"}`}>
                  {vendor.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex gap-2 md:col-span-2">
          <button type="submit" className="rounded-xl bg-blue-800 px-4 py-3 font-semibold text-white">{editing ? "Save offer" : "Add offer"}</button>
          {editing ? <button type="button" onClick={() => { setEditing(null); setDraft(empty); setShopQuery(""); }} className="rounded-xl bg-slate-100 px-4 py-3">Cancel</button> : null}
        </div>
      </form>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase text-slate-500">
            <tr>
              <th className="px-2 py-2">Banner</th>
              <th className="px-2 py-2">Schedule</th>
              <th className="px-2 py-2">Tap</th>
              <th className="px-2 py-2">Status</th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {banners.filter((banner) => !liveOnly || bannerIsLive(banner)).map((banner) => (
              <tr key={banner.id} className="cursor-pointer border-t bg-white" onClick={() => setSelected(banner)}>
                <td className="px-2 py-3">
                  <p className="font-semibold text-blue-800">{banner.title}</p>
                  <p className="text-xs text-slate-500">{banner.subtitle}</p>
                </td>
                <td className="px-2 py-3 text-xs">{(banner.startsAt || "").slice(0, 10)} → {(banner.endsAt || "").slice(0, 10)}</td>
                <td className="px-2 py-3 text-xs">{banner.actionType === "whatsapp" ? `WhatsApp ${banner.whatsappNumber || ""}` : vendors.find((vendor) => vendor.id === banner.vendorId)?.name || "Shop"}</td>
                <td className="px-2 py-3" onClick={(e) => e.stopPropagation()}>
                  <button type="button" onClick={() => toggle(banner)} className={`rounded-full px-2 py-1 text-xs font-bold ${banner.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>{banner.active ? "ON" : "OFF"}</button>
                </td>
                <td className="px-2 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                  <button type="button" onClick={() => startEdit(banner)} className="mr-2 text-blue-800">Edit</button>
                  <button type="button" onClick={() => remove(banner.id)} className="text-red-700">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={() => setSelected(null)}>
          <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setSelected(null)} className="text-sm text-slate-500">Close</button>
            <h2 className="mt-2 text-xl font-bold">{selected.title}</h2>
            <p className="text-sm text-slate-500">{selected.subtitle}</p>
            {selected.image ? <img src={selected.image} alt="" className="mt-3 h-40 w-full rounded-xl object-cover" /> : null}
            <p className="mt-3 text-sm">From {selected.startsAt?.slice(0, 10)} to {selected.endsAt?.slice(0, 10)}</p>
            <p className="mt-1 text-sm">{bannerIsLive(selected) ? "Live now" : "Not live"} · {selected.active ? "Active switch on" : "Active switch off"}</p>
            <p className="mt-3 text-sm">{selected.actionType === "whatsapp" ? `WhatsApp ${selected.whatsappNumber || ""} · ${selected.whatsappMessage || "Default message"}` : `Linked shop: ${vendors.find((vendor) => vendor.id === selected.vendorId)?.name || "None"}`}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => { void toggle(selected); setSelected({ ...selected, active: !selected.active }); }} className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold">{selected.active ? "Turn off" : "Turn on"}</button>
              <button type="button" onClick={() => { startEdit(selected); setSelected(null); }} className="rounded-full bg-blue-800 px-4 py-2 text-sm font-semibold text-white">Edit</button>
            </div>
          </aside>
        </div>
      ) : null}
    </AdminChrome>
  );
}
