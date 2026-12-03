"use client";

import { useEffect, useMemo, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { KERALA_DISTRICTS } from "@/lib/districts";

type Row = { id: string; name: string; phone: string; email: string; dob: string; age: number; gender: string; district: string; address: string; blocked: boolean; points: number };
type Detail = { customer: Row; claims: { id: string; shopCode: string; billAmount: number; points: number; status: string; createdAt: string }[]; reviews: { id: string; target: string; stars: number; comment: string; createdAt: string }[] };

const brackets = [
  { id: "all", label: "All ages", min: "", max: "" },
  { id: "18-25", label: "18–25", min: "18", max: "25" },
  { id: "26-35", label: "26–35", min: "26", max: "35" },
  { id: "36-50", label: "36–50", min: "36", max: "50" },
  { id: "50+", label: "50+", min: "50", max: "" },
];

export default function CustomersPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState("");
  const [district, setDistrict] = useState("");
  const [gender, setGender] = useState("");
  const [status, setStatus] = useState("");
  const [bracket, setBracket] = useState("all");
  const [minAge, setMinAge] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);

  function load() {
    fetch("/api/admin/customers").then((res) => res.json()).then((data) => setRows(data.customers ?? []));
  }
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();
    const min = minAge === "" ? null : Number(minAge);
    const max = maxAge === "" ? null : Number(maxAge);
    return rows.filter((row) => {
      if (district && row.district !== district) return false;
      if (gender && row.gender !== gender) return false;
      if (status === "active" && row.blocked) return false;
      if (status === "blocked" && !row.blocked) return false;
      if (min != null && row.age < min) return false;
      if (max != null && row.age > max) return false;
      if (query && !`${row.name} ${row.phone} ${row.email}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [rows, q, district, gender, status, minAge, maxAge]);

  async function open(id: string) {
    const data = await fetch(`/api/admin/customers/${id}`).then((res) => res.json());
    if (data.customer) setDetail(data);
  }

  async function setBlocked(blocked: boolean) {
    if (!detail) return;
    await fetch(`/api/admin/customers/${detail.customer.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ blocked }) });
    await open(detail.customer.id);
    load();
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Customers</h1>
      <p className="mt-1 text-sm text-slate-500">Block or unblock a user for policy or fake-activity violations. A blocked user cannot sign in.</p>
      <p className="mt-1 text-sm text-slate-500">{shown.length} of {rows.length} accounts</p>
      <div className="mt-4 grid gap-2 rounded-2xl bg-white p-3 shadow-sm md:grid-cols-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, or email" className="rounded-xl border px-3 py-2 md:col-span-3" />
        <select value={district} onChange={(e) => setDistrict(e.target.value)} className="rounded-xl border px-3 py-2">
          <option value="">All districts</option>
          {KERALA_DISTRICTS.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
        </select>
        <select value={gender} onChange={(e) => setGender(e.target.value)} className="rounded-xl border px-3 py-2">
          <option value="">All genders</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="other">Other</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border px-3 py-2">
          <option value="">Active and blocked</option>
          <option value="active">Active</option>
          <option value="blocked">Blocked</option>
        </select>
        <select value={bracket} onChange={(e) => { const next = brackets.find((item) => item.id === e.target.value) ?? brackets[0]; setBracket(next.id); setMinAge(next.min); setMaxAge(next.max); }} className="rounded-xl border px-3 py-2">
          {brackets.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        <input type="number" min="0" value={minAge} onChange={(e) => { setBracket("custom"); setMinAge(e.target.value); }} placeholder="Min age" className="rounded-xl border px-3 py-2" />
        <input type="number" min="0" value={maxAge} onChange={(e) => { setBracket("custom"); setMaxAge(e.target.value); }} placeholder="Max age" className="rounded-xl border px-3 py-2" />
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase text-slate-500"><tr><th className="py-2">Name</th><th>Phone</th><th>District</th><th>Age</th><th>Gender</th><th>Status</th></tr></thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.id} className="cursor-pointer border-t bg-white" onClick={() => open(row.id)}>
                <td className="py-3 font-semibold text-blue-800">{row.name}</td>
                <td>{row.phone}</td>
                <td>{row.district || "Not set"}</td>
                <td>{row.age || "—"}</td>
                <td className="capitalize">{row.gender}</td>
                <td>{row.blocked ? "Blocked" : "Active"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {detail ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={() => setDetail(null)}>
          <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setDetail(null)} className="text-sm text-slate-500">Close</button>
            <h2 className="mt-2 text-xl font-bold">{detail.customer.name}</h2>
            <p className="text-sm text-slate-500">{detail.customer.blocked ? "Blocked" : "Active"} · {detail.customer.points} loyalty points</p>
            <dl className="mt-4 grid gap-2 text-sm">
              <div><dt className="text-slate-500">Phone</dt><dd>{detail.customer.phone}</dd></div>
              <div><dt className="text-slate-500">Email</dt><dd>{detail.customer.email}</dd></div>
              <div><dt className="text-slate-500">Age</dt><dd>{detail.customer.age} · born {detail.customer.dob}</dd></div>
              <div><dt className="text-slate-500">Gender</dt><dd className="capitalize">{detail.customer.gender}</dd></div>
              <div><dt className="text-slate-500">District</dt><dd>{detail.customer.district || "Not set"}</dd></div>
              <div><dt className="text-slate-500">Address</dt><dd>{detail.customer.address || "Not set"}</dd></div>
            </dl>
            <div className="mt-4 flex gap-2">
              {detail.customer.blocked
                ? <button type="button" onClick={() => setBlocked(false)} className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Unblock</button>
                : <button type="button" onClick={() => setBlocked(true)} className="rounded-full bg-red-700 px-4 py-2 text-sm font-semibold text-white">Block</button>}
            </div>
            <h3 className="mt-6 font-bold">Loyalty claims</h3>
            {detail.claims.length === 0 ? <p className="text-sm text-slate-500">No claims.</p> : detail.claims.map((claim) => (
              <p key={claim.id} className="mt-2 text-sm">{claim.status} · shop {claim.shopCode} · ₹{claim.billAmount} · {claim.points} pts · {claim.createdAt.slice(0, 10)}</p>
            ))}
            <h3 className="mt-6 font-bold">Reviews posted</h3>
            {detail.reviews.length === 0 ? <p className="text-sm text-slate-500">No reviews.</p> : detail.reviews.map((review) => (
              <p key={review.id} className="mt-2 text-sm">{review.stars}★ on {review.target} · {review.comment}</p>
            ))}
          </aside>
        </div>
      ) : null}
    </AdminChrome>
  );
}
