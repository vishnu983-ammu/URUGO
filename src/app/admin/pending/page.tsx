"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { Freelancer, LoyaltyClaim, PartnerRequest, PhotoUpgradeRequest, Vendor } from "@/lib/types";

type Tab = "loyalty" | "payments" | "registrations";

export default function PendingPage() {
  const [tab, setTab] = useState<Tab>("loyalty");
  const [claims, setClaims] = useState<LoyaltyClaim[]>([]);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [payments, setPayments] = useState<PhotoUpgradeRequest[]>([]);
  const [shops, setShops] = useState<Vendor[]>([]);
  const [people, setPeople] = useState<Freelancer[]>([]);
  const [requests, setRequests] = useState<PartnerRequest[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  function load() {
    fetch("/api/admin/loyalty").then((res) => res.json()).then((data) => setClaims((data.claims ?? []).filter((item: LoyaltyClaim) => item.status === "pending")));
    fetch("/api/admin/customers").then((res) => res.json()).then((data) => setCustomers(data.customers ?? []));
    fetch("/api/admin/media").then((res) => res.json()).then((data) => setPayments((data.requests ?? []).filter((item: PhotoUpgradeRequest) => item.status === "pending_approval")));
    fetch("/api/admin/vendors?status=pending").then((res) => res.json()).then((data) => setShops(data.vendors ?? []));
    fetch("/api/admin/freelancers").then((res) => res.json()).then((data) => setPeople((data.freelancers ?? []).filter((item: Freelancer) => item.status === "pending")));
    fetch("/api/admin/partner-requests").then((res) => res.json()).then((data) => setRequests((data.requests ?? []).filter((item: PartnerRequest) => item.status === "pending")));
  }
  useEffect(() => { load(); }, []);

  async function claim(id: string, action: "approve" | "reject") {
    await fetch("/api/admin/loyalty", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    setOpen(null);
    load();
  }
  async function payment(id: string, status: "approved" | "rejected") {
    await fetch(`/api/admin/photo-upgrades/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    setOpen(null);
    load();
  }
  async function shop(id: string, status: "approved" | "rejected") {
    await fetch(`/api/admin/vendors/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    setOpen(null);
    load();
  }
  async function freelancer(id: string, status: "approved" | "rejected") {
    await fetch(`/api/admin/freelancers/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    setOpen(null);
    load();
  }
  async function inquiry(id: string, action: "approve" | "reject", email = "", password = "") {
    const res = await fetch("/api/admin/partner-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action, email, password }) });
    const data = await res.json();
    setMessage(res.ok ? "Registration updated." : data.error ?? "Could not update");
    setOpen(null);
    load();
  }

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "loyalty", label: "Loyalty claims", count: claims.length },
    { id: "payments", label: "Payment screenshots", count: payments.length },
    { id: "registrations", label: "New registrations", count: shops.length + people.length + requests.length },
  ];

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Pending approvals</h1>
      {message ? <p className="mt-2 text-sm text-blue-800">{message}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${tab === item.id ? "bg-[#102a56] text-white" : "bg-white"}`}>{item.label} ({item.count})</button>
        ))}
      </div>
      <div className="mt-4 grid gap-2">
        {tab === "loyalty" ? claims.map((item) => (
          <button key={item.id} type="button" onClick={() => setOpen(item.id)} className="rounded-2xl bg-white p-3 text-left">
            <p className="font-semibold">{customers.find((customer) => customer.id === item.customerId)?.name ?? "Customer"} · shop {item.shopCode}</p>
            <p className="text-xs text-slate-500">₹{item.billAmount} · {item.points} pts · {item.createdAt.slice(0, 16).replace("T", " ")}</p>
          </button>
        )) : null}
        {tab === "payments" ? payments.map((item) => (
          <button key={item.id} type="button" onClick={() => setOpen(item.id)} className="flex items-center gap-3 rounded-2xl bg-white p-3 text-left">
            <img src={item.screenshotUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
            <span><span className="block font-semibold">{item.targetName}</span><span className="text-xs text-slate-500">{item.kind ?? "photos"} · {item.requestedQuota ?? "Pro"} · {item.createdAt.slice(0, 10)}</span></span>
          </button>
        )) : null}
        {tab === "registrations" ? (
          <>
            {shops.map((item) => <button key={item.id} type="button" onClick={() => setOpen(item.id)} className="rounded-2xl bg-white p-3 text-left"><p className="font-semibold">{item.name}</p><p className="text-xs text-slate-500">Shop · {item.category} · {item.phone}</p></button>)}
            {people.map((item) => <button key={item.id} type="button" onClick={() => setOpen(item.id)} className="rounded-2xl bg-white p-3 text-left"><p className="font-semibold">{item.fullName}</p><p className="text-xs text-slate-500">Freelancer · {item.district} · {item.phone}</p></button>)}
            {requests.map((item) => <button key={item.id} type="button" onClick={() => setOpen(item.id)} className="rounded-2xl bg-white p-3 text-left"><p className="font-semibold">{item.businessName}</p><p className="text-xs text-slate-500">Partner inquiry · {item.ownerName} · {item.phone}</p></button>)}
          </>
        ) : null}
      </div>
      {open ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={() => setOpen(null)}>
          <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setOpen(null)} className="text-sm text-slate-500">Close</button>
            {claims.find((item) => item.id === open) ? (() => {
              const item = claims.find((claim) => claim.id === open)!;
              return (
                <div className="mt-3">
                  <h2 className="text-xl font-bold">Loyalty claim</h2>
                  <p className="mt-2 text-sm">{customers.find((customer) => customer.id === item.customerId)?.name} · shop code {item.shopCode}</p>
                  <p className="text-sm">Bill ₹{item.billAmount} · {item.points} points · {item.createdAt}</p>
                  <div className="mt-4 flex gap-2">
                    <button type="button" onClick={() => claim(item.id, "approve")} className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Approve</button>
                    <button type="button" onClick={() => claim(item.id, "reject")} className="rounded-full bg-red-50 px-4 py-2 text-sm font-semibold text-red-800">Reject</button>
                  </div>
                </div>
              );
            })() : null}
            {payments.find((item) => item.id === open) ? (() => {
              const item = payments.find((payment) => payment.id === open)!;
              return (
                <div className="mt-3">
                  <h2 className="text-xl font-bold">{item.targetName}</h2>
                  <p className="text-sm text-slate-500">{item.targetType} · {item.kind} · unlock {item.requestedQuota}</p>
                  <img src={item.screenshotUrl} alt="Payment screenshot" className="mt-3 max-h-80 w-full rounded-xl object-contain" />
                  <div className="mt-4 flex gap-2">
                    <button type="button" onClick={() => payment(item.id, "approved")} className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Approve</button>
                    <button type="button" onClick={() => payment(item.id, "rejected")} className="rounded-full bg-red-50 px-4 py-2 text-sm font-semibold text-red-800">Reject</button>
                  </div>
                </div>
              );
            })() : null}
            {shops.find((item) => item.id === open) ? (() => {
              const item = shops.find((shop) => shop.id === open)!;
              return (
                <div className="mt-3 text-sm">
                  <h2 className="text-xl font-bold">{item.name}</h2>
                  <p className="mt-2">{item.category} · {item.phone} · {item.address}</p>
                  <p>{item.description}</p>
                  <div className="mt-4 flex gap-2">
                    <button type="button" onClick={() => shop(item.id, "approved")} className="rounded-full bg-emerald-700 px-4 py-2 font-semibold text-white">Approve</button>
                    <button type="button" onClick={() => shop(item.id, "rejected")} className="rounded-full bg-red-50 px-4 py-2 font-semibold text-red-800">Reject</button>
                  </div>
                </div>
              );
            })() : null}
            {people.find((item) => item.id === open) ? (() => {
              const item = people.find((person) => person.id === open)!;
              return (
                <div className="mt-3 text-sm">
                  <h2 className="text-xl font-bold">{item.fullName}</h2>
                  <p className="mt-2">{item.phone} · {item.district} · {item.address}</p>
                  <p>{item.bio}</p>
                  <div className="mt-4 flex gap-2">
                    <button type="button" onClick={() => freelancer(item.id, "approved")} className="rounded-full bg-emerald-700 px-4 py-2 font-semibold text-white">Approve</button>
                    <button type="button" onClick={() => freelancer(item.id, "rejected")} className="rounded-full bg-red-50 px-4 py-2 font-semibold text-red-800">Reject</button>
                  </div>
                </div>
              );
            })() : null}
            {requests.find((item) => item.id === open) ? (() => {
              const item = requests.find((request) => request.id === open)!;
              return (
                <form className="mt-3 grid gap-2 text-sm" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); inquiry(item.id, "approve", String(form.get("email")), String(form.get("password"))); }}>
                  <h2 className="text-xl font-bold">{item.businessName}</h2>
                  <p>{item.ownerName} · {item.phone} · {item.area} · {item.category}</p>
                  <p>{item.address}</p>
                  <input name="email" type="email" required placeholder="Partner email" className="rounded-xl border px-3 py-2" />
                  <input name="password" required minLength={6} placeholder="Temporary password" className="rounded-xl border px-3 py-2" />
                  <div className="flex gap-2">
                    <button className="rounded-full bg-emerald-700 px-4 py-2 font-semibold text-white">Approve</button>
                    <button type="button" onClick={() => inquiry(item.id, "reject")} className="rounded-full bg-red-50 px-4 py-2 font-semibold text-red-800">Reject</button>
                  </div>
                </form>
              );
            })() : null}
          </aside>
        </div>
      ) : null}
    </AdminChrome>
  );
}
