"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { BadgeToggle } from "@/components/VerifiedTick";
import type { Partner, PartnerRequest } from "@/lib/types";

type IssuedPartner = Omit<Partner, "passwordHash"> & { shopName?: string; isVerifiedBadge?: boolean; blacklisted?: boolean };

export default function AdminPartnersPage() {
  const [requests, setRequests] = useState<PartnerRequest[]>([]);
  const [partners, setPartners] = useState<IssuedPartner[]>([]);
  const [message, setMessage] = useState("");

  function load() {
    fetch("/api/admin/partner-requests", { cache: "no-store" }).then((r) => r.json()).then((d) => {
      setRequests(d.requests ?? []);
      setPartners(d.partners ?? []);
    });
  }
  useEffect(() => { load(); }, []);

  async function setBadge(partner: IssuedPartner, on: boolean) {
    const res = await fetch(`/api/admin/vendors/${partner.vendorId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_verified_badge: on }),
    });
    const data = await res.json();
    setMessage(res.ok ? "Verified tick updated." : data.error ?? "Could not update the verified tick");
    load();
  }

  async function setBlacklist(partner: IssuedPartner, on: boolean) {
    const res = await fetch(`/api/admin/vendors/${partner.vendorId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blacklisted: on }),
    });
    const data = await res.json();
    setMessage(res.ok ? (on ? "Shop blacklisted." : "Shop restored.") : data.error ?? "Could not update the shop");
    load();
  }

  async function decide(id: string, action: "approve" | "reject", email?: string, password?: string) {
    const res = await fetch("/api/admin/partner-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, email, password }),
    });
    const data = await res.json();
    setMessage(res.ok ? `Updated. Shop code ${data.shopCode ?? ""}` : data.error);
    load();
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Partners</h1>
      <p className="text-sm text-slate-500">Approve an inquiry and issue the login yourself. The password is not stored in plain text.</p>
      {message ? <p className="mt-2 text-sm text-blue-800">{message}</p> : null}
      <div className="mt-4 space-y-3">
        {requests.filter((r) => r.status === "pending").map((request) => (
          <article key={request.id} className="rounded-2xl bg-white p-4">
            <p className="font-semibold">{request.businessName}</p>
            <p className="text-sm text-slate-500">{request.ownerName} · {request.phone} · {request.area} · {request.category}</p>
            <form className="mt-2 grid gap-2 md:grid-cols-3" onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              decide(request.id, "approve", String(form.get("email")), String(form.get("password")));
            }}>
              <input name="email" type="email" required placeholder="Partner email" className="rounded-xl border px-3 py-2" />
              <input name="password" required minLength={6} placeholder="Temporary password" className="rounded-xl border px-3 py-2" />
              <div className="flex gap-2">
                <button className="rounded-xl bg-emerald-800 px-3 py-2 text-sm text-white">Approve</button>
                <button type="button" onClick={() => decide(request.id, "reject")} className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">Reject</button>
              </div>
            </form>
          </article>
        ))}
        {requests.filter((r) => r.status === "pending").length === 0 ? <p className="text-sm text-slate-500">No pending inquiries.</p> : null}
      </div>
      <h2 className="mt-6 font-bold">Issued accounts</h2>
      <ul className="mt-2 space-y-2 text-sm">{partners.map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl bg-white p-3">
          <span>{p.shopName || p.name} · {p.email}{p.blacklisted ? " · Blacklisted" : ""}</span>
          <span className="flex items-center gap-2">
            <BadgeToggle on={p.isVerifiedBadge === true} onChange={(next) => void setBadge(p, next)} />
            <button type="button" onClick={() => void setBlacklist(p, p.blacklisted !== true)} className="rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-800">{p.blacklisted ? "Restore" : "Blacklist"}</button>
          </span>
        </li>
      ))}</ul>
    </AdminChrome>
  );
}
