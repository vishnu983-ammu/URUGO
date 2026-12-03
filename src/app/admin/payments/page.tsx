"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { FEATURE_LABELS } from "@/lib/monetization";
import type { BuySellListing, JobPost, MatrimonyProfile, PaymentUpgradeRequest, RealEstateListing } from "@/lib/types";

export default function PaymentReceivedPage() {
  const [requests, setRequests] = useState<PaymentUpgradeRequest[]>([]);
  const [ads, setAds] = useState<RealEstateListing[]>([]);
  const [classifieds, setClassifieds] = useState<BuySellListing[]>([]);
  const [matrimony, setMatrimony] = useState<MatrimonyProfile[]>([]);
  const [jobs, setJobs] = useState<JobPost[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  function load() {
    fetch("/api/admin/monetization", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setRequests((data.requests ?? []).filter((item: PaymentUpgradeRequest) => item.status === "pending")))
      .catch(() => setMessage("Could not load payments."));
    fetch("/api/admin/real-estate", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setAds((data.listings ?? []).filter((item: RealEstateListing) => item.status === "pending" || item.pendingRenewal)))
      .catch(() => undefined);
    fetch("/api/admin/buy-sell", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setClassifieds((data.listings ?? []).filter((item: BuySellListing) => item.status === "pending" || item.pendingUpgrade)))
      .catch(() => undefined);
    fetch("/api/admin/matrimony", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setMatrimony((data.profiles ?? []).filter((item: MatrimonyProfile) => item.status === "pending_payment").map((item: MatrimonyProfile) => ({ ...item, proofUrl: "", selfieUrl: "", photoUrl: "" }))))
      .catch(() => undefined);
    fetch("/api/admin/jobs", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setJobs((data.posts ?? []).filter((item: JobPost) => item.status === "pending_payment")))
      .catch(() => undefined);
  }

  useEffect(() => { load(); }, []);

  async function decide(id: string, status: "approved" | "rejected") {
    const res = await fetch("/api/payment-upgrades", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, reason: reasons[id] ?? "" }),
    });
    setMessage(res.ok ? (status === "approved" ? "Verified. The Pro feature is unlocked." : "Rejected. The partner stays on the trial variant.") : "Could not update that payment.");
    load();
  }

  async function decideAd(id: string, status: "approved" | "rejected") {
    const res = await fetch("/api/admin/real-estate", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, reason: reasons[id] ?? "" }),
    });
    setMessage(res.ok ? (status === "approved" ? "Verified. The property ad is published." : "Rejected. The property ad was not published.") : "Could not update that ad.");
    load();
  }

  async function decideClassified(id: string, status: "approved" | "rejected") {
    const res = await fetch("/api/admin/buy-sell", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, reason: reasons[id] ?? "" }),
    });
    setMessage(res.ok ? (status === "approved" ? "Verified. The Buy & Sell ad is published." : "Rejected. The Buy & Sell ad was not published.") : "Could not update that ad.");
    load();
  }

  async function decideMatrimony(id: string, payment: "approved" | "rejected") {
    const res = await fetch("/api/admin/matrimony", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, payment, reason: reasons[id] ?? "" }),
    });
    setMessage(res.ok ? (payment === "approved" ? "Payment verified. The profile is now in Matrimony verification." : "Payment rejected. The profile was not queued.") : "Could not update that payment.");
    load();
  }

  async function decideJob(id: string, payment: "approved" | "rejected") {
    const res = await fetch("/api/admin/jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, payment, reason: reasons[id] ?? "" }),
    });
    setMessage(res.ok ? (payment === "approved" ? "Verified. The job vacancy is published." : "Rejected. The job was not published.") : "Could not update that payment.");
    load();
  }

  const waiting = requests.length + ads.length + classifieds.length + matrimony.length + jobs.length;

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Payment Received</h1>
      <p className="mt-1 text-sm text-slate-500">{waiting} payment{waiting === 1 ? "" : "s"} waiting for verification.</p>
      {message ? <p className="mt-3 text-sm font-semibold text-blue-800">{message}</p> : null}
      <div className="mt-4 grid gap-3">
        {waiting === 0 ? <p className="text-sm text-slate-500">No pending payments.</p> : null}
        {ads.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-bold">{item.title}</p>
            <p className="text-sm text-slate-600">Real Estate ad · {item.ownerName} · ₹{item.pendingRenewal?.amount ?? item.amount} · {item.pendingRenewal ? "Renewal" : "New ad"}</p>
            <p className="mt-1 text-sm">{item.location} · {item.area}</p>
            <p className="mt-1 text-sm">Transaction ID: {(item.pendingRenewal?.transactionId || item.transactionId) || "Not provided"}</p>
            {(item.pendingRenewal?.receiptUrl || item.receiptUrl) ? <img src={item.pendingRenewal?.receiptUrl || item.receiptUrl} alt="Payment receipt" className="mt-2 h-40 rounded-xl object-contain" /> : <p className="mt-2 text-sm text-slate-500">No receipt uploaded.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void decideAd(item.id, "approved")} className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Verified</button>
              <input value={reasons[item.id] ?? ""} onChange={(e) => setReasons({ ...reasons, [item.id]: e.target.value })} placeholder="Reason if rejected" className="rounded-xl border px-3 py-2 text-sm" />
              <button type="button" onClick={() => void decideAd(item.id, "rejected")} className="rounded-full bg-red-50 px-4 py-2 text-sm font-bold text-red-800">Reject</button>
            </div>
          </article>
        ))}
        {classifieds.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-bold">{item.title}</p>
            <p className="text-sm text-slate-600">Buy & Sell · {item.ownerName} · ₹{item.pendingUpgrade?.amount ?? item.amount} · {item.pendingUpgrade ? "Paid upgrade" : "New paid ad"}</p>
            <p className="mt-1 text-sm">{item.location} · {item.brand}</p>
            <p className="mt-1 text-sm">Transaction ID: {(item.pendingUpgrade?.transactionId || item.transactionId) || "Not provided"}</p>
            {(item.pendingUpgrade?.receiptUrl || item.receiptUrl) ? <img src={item.pendingUpgrade?.receiptUrl || item.receiptUrl} alt="Payment receipt" className="mt-2 h-40 rounded-xl object-contain" /> : <p className="mt-2 text-sm text-slate-500">No receipt uploaded.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void decideClassified(item.id, "approved")} className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Verified</button>
              <input value={reasons[item.id] ?? ""} onChange={(e) => setReasons({ ...reasons, [item.id]: e.target.value })} placeholder="Reason if rejected" className="rounded-xl border px-3 py-2 text-sm" />
              <button type="button" onClick={() => void decideClassified(item.id, "rejected")} className="rounded-full bg-red-50 px-4 py-2 text-sm font-bold text-red-800">Reject</button>
            </div>
          </article>
        ))}
        {matrimony.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-bold">{item.name}</p>
            <p className="text-sm text-slate-600">Matrimony registration · ₹{item.amount}</p>
            <p className="mt-1 text-sm">{item.district} · {item.gender}</p>
            <p className="mt-1 text-sm">Transaction ID: {item.transactionId || "Not provided"}</p>
            {item.receiptUrl ? <img src={item.receiptUrl} alt="Payment receipt" className="mt-2 h-40 rounded-xl object-contain" /> : <p className="mt-2 text-sm text-slate-500">No receipt uploaded.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void decideMatrimony(item.id, "approved")} className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Verified</button>
              <input value={reasons[item.id] ?? ""} onChange={(e) => setReasons({ ...reasons, [item.id]: e.target.value })} placeholder="Reason if rejected" className="rounded-xl border px-3 py-2 text-sm" />
              <button type="button" onClick={() => void decideMatrimony(item.id, "rejected")} className="rounded-full bg-red-50 px-4 py-2 text-sm font-bold text-red-800">Reject</button>
            </div>
          </article>
        ))}
        {jobs.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-bold">{item.title}</p>
            <p className="text-sm text-slate-600">Job vacancy · {item.company} · ₹{item.amount}</p>
            <p className="mt-1 text-sm">{item.location} · {item.district}</p>
            <p className="mt-1 text-sm">Transaction ID: {item.transactionId || "Not provided"}</p>
            {item.receiptUrl ? <img src={item.receiptUrl} alt="Payment receipt" className="mt-2 h-40 rounded-xl object-contain" /> : <p className="mt-2 text-sm text-slate-500">No receipt uploaded.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void decideJob(item.id, "approved")} className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Verified</button>
              <input value={reasons[item.id] ?? ""} onChange={(e) => setReasons({ ...reasons, [item.id]: e.target.value })} placeholder="Reason if rejected" className="rounded-xl border px-3 py-2 text-sm" />
              <button type="button" onClick={() => void decideJob(item.id, "rejected")} className="rounded-full bg-red-50 px-4 py-2 text-sm font-bold text-red-800">Reject</button>
            </div>
          </article>
        ))}
        {requests.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-bold">{item.shopName}</p>
            <p className="text-sm text-slate-600">{FEATURE_LABELS[item.featureKey]} · ₹{item.amount}</p>
            <p className="mt-1 text-sm">Transaction ID: {item.transactionId || "Not provided"}</p>
            {item.receiptUrl ? <img src={item.receiptUrl} alt="Payment receipt" className="mt-2 h-40 rounded-xl object-contain" /> : <p className="mt-2 text-sm text-slate-500">No receipt uploaded.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void decide(item.id, "approved")} className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Verified</button>
              <input value={reasons[item.id] ?? ""} onChange={(e) => setReasons({ ...reasons, [item.id]: e.target.value })} placeholder="Reason if rejected" className="rounded-xl border px-3 py-2 text-sm" />
              <button type="button" onClick={() => void decide(item.id, "rejected")} className="rounded-full bg-red-50 px-4 py-2 text-sm font-bold text-red-800">Reject</button>
            </div>
          </article>
        ))}
      </div>
    </AdminChrome>
  );
}
