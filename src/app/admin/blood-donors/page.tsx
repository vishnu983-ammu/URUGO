"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";

type Donor = { id: string; name: string; phone: string; district: string; town: string; age: number; bloodGroup: string; anonymous: boolean; available: boolean };
type RequestRow = { id: string; donorId: string; donorName: string; status: string; createdAt: string };

export default function AdminBloodPage() {
  const [donors, setDonors] = useState<Donor[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [message, setMessage] = useState("");

  function load() {
    fetch("/api/admin/blood-donors", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => { setDonors(data.donors ?? []); setRequests(data.requests ?? []); })
      .catch(() => setMessage("Could not load blood donors."));
  }

  useEffect(() => { load(); }, []);

  async function decide(id: string, status: "approved" | "rejected") {
    const res = await fetch("/api/admin/blood-donors", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    setMessage(res.ok ? "Request updated." : "Could not update that request.");
    load();
  }

  const waiting = requests.filter((item) => item.status === "pending");

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Blood Donors</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Names and numbers stay hidden on anonymous public cards until the donor or Super Admin approves the emergency request.</p>
      {message ? <p className="mt-3 text-sm font-semibold text-blue-800">{message}</p> : null}
      <h2 className="mt-5 font-bold">Emergency requests</h2>
      <div className="mt-2 grid gap-2">
        {waiting.length === 0 ? <p className="text-sm text-slate-500">No requests are waiting.</p> : null}
        {waiting.map((item) => (
          <article key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4">
            <p className="text-sm"><span className="font-bold">{item.donorName}</span> · {item.createdAt.slice(0, 10)}</p>
            <span className="flex gap-2">
              <button type="button" onClick={() => void decide(item.id, "approved")} className="rounded-full bg-emerald-700 px-3 py-1.5 text-sm font-bold text-white">Approve</button>
              <button type="button" onClick={() => void decide(item.id, "rejected")} className="rounded-full bg-red-50 px-3 py-1.5 text-sm font-bold text-red-800">Reject</button>
            </span>
          </article>
        ))}
      </div>
      <h2 className="mt-6 font-bold">Registered donors</h2>
      <div className="mt-2 grid gap-2">
        {donors.length === 0 ? <p className="text-sm text-slate-500">No donors yet.</p> : null}
        {donors.map((donor) => (
          <article key={donor.id} className="rounded-2xl bg-white p-4 text-sm">
            <p className="font-bold">{donor.name} · {donor.bloodGroup}</p>
            <p className="text-slate-600">{donor.age ? `${donor.age} · ` : ""}{donor.town}{donor.town ? " · " : ""}{donor.district} · {donor.phone}</p>
            <p className="text-slate-500">{donor.anonymous ? "Anonymous on public cards" : "Name visible"} · {donor.available ? "Available" : "Unavailable"}</p>
          </article>
        ))}
      </div>
    </AdminChrome>
  );
}
