"use client";

import { useEffect, useState } from "react";
import { compressImage } from "@/lib/compress-image";

export function PhotoPaywall({ open, note, qr, upi = "", busy, kind = "photos", tiers = [], featureTitle, amount, validityDays, requireReference = false, onClose, onSubmit }: { open: boolean; note: string; qr: string; upi?: string; busy?: boolean; kind?: "photos" | "products" | "offers" | "verified_badge" | "order_channels"; tiers?: number[]; featureTitle?: string; amount?: number; validityDays?: number; requireReference?: boolean; onClose: () => void; onSubmit: (screenshot: string, quota: number, transactionId?: string) => void }) {
  const [shot, setShot] = useState("");
  const [quota, setQuota] = useState(tiers[0] ?? 0);
  const [transactionId, setTransactionId] = useState("");
  const tierKey = tiers.join(",");
  useEffect(() => { if (open) { setShot(""); setQuota(tiers[0] ?? 0); setTransactionId(""); } }, [open, tierKey]);
  if (!open) return null;
  const hasTxn = transactionId.trim().length >= 4;
  const ready = requireReference ? Boolean(shot) || hasTxn : Boolean(shot);
  async function file(selected: File) {
    setShot(await compressImage(selected));
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-slate-900/50 p-3 sm:place-items-center">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-4 shadow-xl">
        <h2 className="text-lg font-bold">{featureTitle || "Upgrade to Pro"}</h2>
        <p className="mt-1 text-sm text-slate-600">{requireReference ? "Pay the amount, then upload a receipt or enter the transaction ID. One of them is enough. The upgrade stays locked until a Super Admin verifies it." : "Pay the amount below, then upload the receipt. The upgrade stays locked until a Super Admin approves it."}</p>
        {amount != null ? <p className="mt-3 text-sm font-bold">Amount ₹{amount}{validityDays ? ` · valid for ${validityDays} days` : ""}</p> : null}
        {tiers.length > 1 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {tiers.map((tier) => (
              <button key={tier} type="button" onClick={() => setQuota(tier)} className={`rounded-full px-3 py-1 text-sm font-semibold ${quota === tier ? "bg-[#102a56] text-white" : "bg-slate-100"}`}>{tier} {kind === "products" ? "products" : "photos"}</button>
            ))}
          </div>
        ) : null}
        <p className="mt-3 text-sm font-medium text-slate-800">{note || "Payment instructions will appear here once the admin adds them."}</p>
        {qr ? <img src={qr} alt="Payment QR code" className="mx-auto mt-3 h-52 w-52 rounded-xl border object-contain" /> : <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">The payment QR has not been uploaded yet.</p>}
        {upi ? <p className="mt-2 text-center text-sm font-semibold">UPI {upi}</p> : null}
        <label className="mt-3 block text-sm font-semibold">Transaction ID
          <input value={transactionId} onChange={(e) => setTransactionId(e.target.value)} placeholder="UPI or bank reference" className="mt-1 w-full rounded-xl border px-3 py-3" />
        </label>
        <label className="mt-3 block text-sm font-semibold">Payment receipt
          <input type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={(e) => { const selected = e.target.files?.[0]; if (selected) void file(selected); }} />
        </label>
        {shot ? <p className="mt-2 text-xs font-semibold text-emerald-700">Receipt ready.</p> : null}
        <div className="mt-4 flex gap-2">
          <button type="button" disabled={!ready || busy} onClick={() => onSubmit(shot, quota || tiers[0] || 0, transactionId.trim())} className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Submit for verification</button>
          <button type="button" onClick={onClose} className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold">Close</button>
        </div>
      </div>
    </div>
  );
}
