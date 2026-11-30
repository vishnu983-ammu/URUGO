"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";

type Row = {
  district: string;
  customImage: string;
  active: boolean;
  seasonalImage: string;
  seasonalStartsAt: string;
  seasonalEndsAt: string;
  seasonalActive: boolean;
  defaultImage: string;
  preview: { image: string; source: string };
};

export default function DistrictHeroPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [district, setDistrict] = useState("Alappuzha");
  const [message, setMessage] = useState("");

  function load() {
    fetch("/api/admin/districts").then((r) => r.json()).then((d) => {
      setRows(d.districts ?? []);
    });
  }
  useEffect(() => { load(); }, []);

  const row = rows.find((item) => item.district === district);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!row) return;
    const res = await fetch("/api/admin/districts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(row),
    });
    setMessage(res.ok ? "District background saved." : "Could not save.");
    load();
  }

  function update(patch: Partial<Row>) {
    setRows((list) => list.map((item) => item.district === district ? { ...item, ...patch } : item));
  }

  async function fileToImage(file: File) {
    const data = await compress(file);
    return data;
  }

  if (!row) return <AdminChrome><p className="text-sm text-slate-500">Loading districts…</p></AdminChrome>;

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">District hero backgrounds</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">During its dates, an active seasonal image is shown. Otherwise an active custom image is used, then the built-in district photo, then a generic Kerala image.</p>
      {message ? <p className="mt-2 text-sm text-blue-800">{message}</p> : null}
      <form onSubmit={save} className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="overflow-hidden rounded-3xl bg-slate-200">
          <div className="h-48 bg-cover bg-center" style={{ backgroundImage: `url(${row.preview.image})` }} />
          <p className="bg-white px-3 py-2 text-xs text-slate-500">Preview source: {row.preview.source}</p>
        </div>
        <div className="space-y-3 rounded-3xl bg-white p-4">
          <label className="block text-sm font-medium">District
            <select value={district} onChange={(e) => setDistrict(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2">
              {rows.map((item) => <option key={item.district}>{item.district}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Custom image URL
            <input value={row.customImage.startsWith("data:") ? "" : row.customImage} onChange={(e) => update({ customImage: e.target.value })} placeholder="https://…" className="mt-1 w-full rounded-xl border px-3 py-2" />
          </label>
          <label className="block text-sm font-medium">Or upload a photo
            <input type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              update({ customImage: await fileToImage(file), active: true });
            }} />
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={row.active} onChange={(e) => update({ active: e.target.checked })} /> Use the custom image</label>
          <label className="block text-sm font-medium">Seasonal campaign image URL
            <input value={row.seasonalImage.startsWith("data:") ? "" : row.seasonalImage} onChange={(e) => update({ seasonalImage: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2" />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <input type="date" value={row.seasonalStartsAt?.slice(0, 10) ?? ""} onChange={(e) => update({ seasonalStartsAt: e.target.value })} className="rounded-xl border px-3 py-2" />
            <input type="date" value={row.seasonalEndsAt?.slice(0, 10) ?? ""} onChange={(e) => update({ seasonalEndsAt: e.target.value })} className="rounded-xl border px-3 py-2" />
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={row.seasonalActive} onChange={(e) => update({ seasonalActive: e.target.checked })} /> Seasonal image is active</label>
          <button className="rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white">Save {row.district}</button>
          <p className="text-xs text-slate-400">Default photo stays available when the custom image is turned off.</p>
        </div>
      </form>
    </AdminChrome>
  );
}

function compress(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("canvas"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = () => reject(new Error("image"));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
