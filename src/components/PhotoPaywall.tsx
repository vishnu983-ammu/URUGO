"use client";

import { useEffect, useState } from "react";

export function PhotoPaywall({ open, note, qr, busy, kind = "photos", tiers = [], onClose, onSubmit }: { open: boolean; note: string; qr: string; busy?: boolean; kind?: "photos" | "products"; tiers?: number[]; onClose: () => void; onSubmit: (screenshot: string, quota: number) => void }) {
  const [shot, setShot] = useState("");
  const [quota, setQuota] = useState(tiers[0] ?? 0);
  const tierKey = tiers.join(",");
  useEffect(() => { if (open) { setShot(""); setQuota(tiers[0] ?? 0); } }, [open, tierKey]);
  if (!open) return null;
  async function file(selected: File) {
    const bitmap = await createImageBitmap(selected);
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    setShot(canvas.toDataURL("image/jpeg", 0.8));
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-slate-900/50 p-3 sm:place-items-center">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-4 shadow-xl">
        <h2 className="text-lg font-bold">Make a Pro variant</h2>
        <p className="mt-1 text-sm text-slate-600">{kind === "products" ? "Extra products are a paid upgrade." : "Extra work photos are a paid upgrade."} Pay with the QR code, then upload a screenshot. The higher limit stays locked until a Super Admin approves it.</p>
        {tiers.length > 1 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {tiers.map((tier) => (
              <button key={tier} type="button" onClick={() => setQuota(tier)} className={`rounded-full px-3 py-1 text-sm font-semibold ${quota === tier ? "bg-[#102a56] text-white" : "bg-slate-100"}`}>{tier} {kind === "products" ? "products" : "photos"}</button>
            ))}
          </div>
        ) : null}
        <p className="mt-3 text-sm font-medium text-slate-800">{note || "Payment instructions will appear here once the admin adds them."}</p>
        {qr ? <img src={qr} alt="Payment QR code" className="mx-auto mt-3 h-52 w-52 rounded-xl border object-contain" /> : <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">The payment QR has not been uploaded yet.</p>}
        <label className="mt-3 block text-sm font-semibold">Payment screenshot
          <input type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={(e) => { const selected = e.target.files?.[0]; if (selected) void file(selected); }} />
        </label>
        {shot ? <p className="mt-2 text-xs font-semibold text-emerald-700">Screenshot ready.</p> : null}
        <div className="mt-4 flex gap-2">
          <button type="button" disabled={!shot || busy} onClick={() => onSubmit(shot, quota || tiers[0] || 0)} className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Submit screenshot</button>
          <button type="button" onClick={onClose} className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold">Close</button>
        </div>
      </div>
    </div>
  );
}
