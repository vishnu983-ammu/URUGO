"use client";

import { useState } from "react";
import { unitModeOf } from "@/lib/catalog";
import type { Product } from "@/lib/types";

async function compress(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

export function ProductForm({ product, onSave }: { product?: Product | null; onSave: (body: Record<string, unknown>) => Promise<void> }) {
  const [name, setName] = useState(product?.name ?? "");
  const [unit, setUnit] = useState(product?.unit ?? "");
  const [mode, setMode] = useState<"kg" | "pack">(product ? unitModeOf(product) : "kg");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [offer, setOffer] = useState(product?.offerPrice != null ? String(product.offerPrice) : "");
  const [special, setSpecial] = useState(Boolean(product?.isSpecialOffer));
  const [start, setStart] = useState(product?.offerStartDate ?? "");
  const [end, setEnd] = useState(product?.offerEndDate ?? "");
  const [image, setImage] = useState(product?.image ?? "");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await onSave({
        id: product?.id,
        name,
        unit,
        unit_mode: mode,
        price: Number(price),
        offer_price: offer,
        is_special_offer: special,
        offer_start_date: start,
        offer_end_date: end,
        image,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the product");
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2">
      <label className="text-sm font-semibold">Product photo
        <input type="file" accept="image/*" className="mt-1 block text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void compress(file).then(setImage); }} />
      </label>
      {image ? <img src={image} alt="" className="h-16 w-16 rounded-xl object-cover" /> : null}
      <input required placeholder="Product name, e.g. Onion" value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl border border-blue-100 px-3 py-3" />
      <input required placeholder="Unit, e.g. 1 kg or kg" value={unit} onChange={(e) => setUnit(e.target.value)} className="rounded-xl border border-blue-100 px-3 py-3" />
      <label className="text-sm font-semibold">How customers order it
        <select value={mode} onChange={(e) => setMode(e.target.value === "pack" ? "pack" : "kg")} className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3">
          <option value="kg">By weight (kg)</option>
          <option value="pack">By pack</option>
        </select>
      </label>
      <input required type="number" min="0" step="0.01" placeholder="MRP rate (₹)" value={price} onChange={(e) => setPrice(e.target.value)} className="rounded-xl border border-blue-100 px-3 py-3" />
      <input type="number" min="0" step="0.01" placeholder="Selling / offer price (₹)" value={offer} onChange={(e) => setOffer(e.target.value)} className="rounded-xl border border-blue-100 px-3 py-3" />
      <fieldset className="rounded-xl border border-blue-100 p-3 text-sm">
        <legend className="px-1 font-semibold">Special offer</legend>
        <label className="mr-4"><input type="radio" checked={special} onChange={() => setSpecial(true)} /> Yes</label>
        <label><input type="radio" checked={!special} onChange={() => setSpecial(false)} /> No</label>
      </fieldset>
      {special ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-semibold">From date<input required type="date" value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2" /></label>
          <label className="text-xs font-semibold">To date<input required type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2" /></label>
        </div>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button className="rounded-xl bg-blue-600 py-2 font-semibold text-white">{product ? "Save product" : "Add product"}</button>
    </form>
  );
}
