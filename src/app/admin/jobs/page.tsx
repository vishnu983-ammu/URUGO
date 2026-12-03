"use client";

import { FormEvent, useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { JobPost, JobReport, JobSettings } from "@/lib/types";

const CATEGORIES = ["sales", "delivery", "driver", "office", "hotel", "technician", "helper", "other"];
const SHIFTS = ["full_time", "part_time", "shift"];

export default function AdminJobsPage() {
  const [settings, setSettings] = useState<JobSettings | null>(null);
  const [posts, setPosts] = useState<JobPost[]>([]);
  const [reports, setReports] = useState<JobReport[]>([]);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<string>("");

  function load() {
    fetch("/api/admin/jobs", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => { setSettings(data.settings); setPosts(data.posts ?? []); setReports(data.reports ?? []); })
      .catch(() => setMessage("Could not load job vacancies."));
  }

  useEffect(() => { load(); }, []);

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/admin/jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settings: true,
        enabled: form.get("enabled") === "on",
        fee: String(form.get("fee")),
        duration_days: String(form.get("duration_days")),
        yearly_free_quota: String(form.get("quota")),
        quota_period: String(form.get("quota_period")),
        report_threshold: String(form.get("threshold")),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Job vacancy settings saved." : data.error || "Could not save.");
    if (res.ok) setSettings(data.settings);
  }

  async function patch(body: Record<string, unknown>) {
    const res = await fetch("/api/admin/jobs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Job updated." : data.error || "Could not update that job.");
    load();
  }

  const review = posts.filter((item) => item.status === "hidden" || item.status === "pending_payment");

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Job Vacancies</h1>
      {message ? <p className="mt-2 text-sm font-semibold text-blue-800">{message}</p> : null}
      {settings ? (
        <form onSubmit={(event) => void saveSettings(event)} className="mt-4 grid max-w-xl gap-3 rounded-2xl bg-white p-4">
          <h2 className="font-bold">Job vacancy settings</h2>
          <label className="flex items-center gap-2 text-sm font-semibold"><input name="enabled" type="checkbox" defaultChecked={settings.enabled} /> Section enabled</label>
          <label className="text-sm font-semibold">Paid job ad amount (₹)
            <input name="fee" type="number" min={0} defaultValue={settings.fee} className="mt-1 w-full rounded-xl border px-3 py-3" />
          </label>
          <label className="text-sm font-semibold">Listing duration (days)
            <input name="duration_days" type="number" min={1} max={365} defaultValue={settings.durationDays} className="mt-1 w-full rounded-xl border px-3 py-3" />
          </label>
          <label className="text-sm font-semibold">Free posts for partners
            <input name="quota" type="number" min={0} max={24} defaultValue={settings.yearlyFreeQuota} className="mt-1 w-full rounded-xl border px-3 py-3" />
          </label>
          <label className="text-sm font-semibold">Free-post period
            <select name="quota_period" defaultValue={settings.quotaPeriod || "calendar"} className="mt-1 w-full rounded-xl border px-3 py-3">
              <option value="calendar">Calendar year (Asia/Kolkata)</option>
              <option value="rolling">Rolling 12 months</option>
            </select>
          </label>
          <label className="text-sm font-semibold">Auto-hide after this many reports
            <input name="threshold" type="number" min={1} max={20} defaultValue={settings.reportThreshold} className="mt-1 w-full rounded-xl border px-3 py-3" />
          </label>
          <button className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Save settings</button>
        </form>
      ) : null}
      <h2 className="mt-6 font-bold">Needs review</h2>
      <p className="mt-1 text-sm text-slate-500">{review.length} paid or reported listing{review.length === 1 ? "" : "s"}.</p>
      <div className="mt-3 grid gap-3">
        {review.length === 0 ? <p className="text-sm text-slate-500">Nothing is waiting.</p> : null}
        {review.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4">
            <p className="font-bold">{item.title}</p>
            <p className="text-sm text-slate-600">{item.company} · {item.district} · {item.status.replaceAll("_", " ")} · {item.reportCount} reports</p>
            {item.reason ? <p className="mt-1 text-sm text-red-700">{item.reason}</p> : null}
            <p className="mt-1 text-sm">Reports: {reports.filter((report) => report.jobId === item.id).map((report) => report.reason).join(", ") || "None"}</p>
            {item.status === "pending_payment" ? <p className="mt-1 text-sm">Transaction ID: {item.transactionId || "Not provided"}</p> : null}
            {item.receiptUrl ? <img src={item.receiptUrl} alt="Payment receipt" className="mt-2 h-32 rounded-xl object-contain" /> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {item.status === "pending_payment" ? <button type="button" onClick={() => void patch({ id: item.id, payment: "approved" })} className="rounded-full bg-emerald-700 px-3 py-2 text-sm font-bold text-white">Verified</button> : null}
              {item.status === "pending_payment" ? <button type="button" onClick={() => void patch({ id: item.id, payment: "rejected" })} className="rounded-full bg-red-50 px-3 py-2 text-sm font-bold text-red-800">Reject payment</button> : null}
              <button type="button" onClick={() => void patch({ id: item.id, status: "active" })} className="rounded-full bg-emerald-700 px-3 py-2 text-sm font-bold text-white">Show again</button>
              <button type="button" onClick={() => void patch({ id: item.id, status: "blocked", reason: "Blocked by Super Admin" })} className="rounded-full bg-slate-900 px-3 py-2 text-sm font-bold text-white">Block</button>
              <button type="button" onClick={() => void patch({ id: item.id, remove: true })} className="rounded-full bg-red-50 px-3 py-2 text-sm font-bold text-red-800">Delete</button>
            </div>
          </article>
        ))}
      </div>
      <h2 className="mt-6 font-bold">All job posts</h2>
      <div className="mt-3 grid gap-3">
        {posts.length === 0 ? <p className="text-sm text-slate-500">No job posts yet.</p> : null}
        {posts.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4">
            <p className="font-bold">{item.title}</p>
            <p className="text-sm text-slate-600">{item.company} · {item.ownerName} · {item.status} · {item.reportCount} reports</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => setEditing(editing === item.id ? "" : item.id)} className="rounded-full bg-[#102a56] px-3 py-2 text-sm font-bold text-white">Edit</button>
              <button type="button" onClick={() => void patch({ id: item.id, status: "hidden", reason: "Hidden by Super Admin" })} className="rounded-full bg-amber-50 px-3 py-2 text-sm font-bold">Hide</button>
              <button type="button" onClick={() => void patch({ id: item.id, status: "blocked", reason: "Blocked by Super Admin" })} className="rounded-full bg-slate-900 px-3 py-2 text-sm font-bold text-white">Block</button>
              <button type="button" onClick={() => void patch({ id: item.id, ban: !(settings?.bannedOwnerIds.includes(item.ownerId)) })} className="rounded-full bg-red-50 px-3 py-2 text-sm font-bold text-red-800">{settings?.bannedOwnerIds.includes(item.ownerId) ? "Unban poster" : "Ban poster"}</button>
              <button type="button" onClick={() => void patch({ id: item.id, remove: true })} className="rounded-full bg-red-50 px-3 py-2 text-sm font-bold text-red-800">Delete</button>
            </div>
            {editing === item.id ? (
              <form className="mt-3 grid gap-2" onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void patch({
                  id: item.id,
                  title: String(form.get("title") ?? ""),
                  company: String(form.get("company") ?? ""),
                  location: String(form.get("location") ?? ""),
                  district: String(form.get("district") ?? ""),
                  category: String(form.get("category") ?? ""),
                  shift: String(form.get("shift") ?? ""),
                  salary: String(form.get("salary") ?? ""),
                  qualification: String(form.get("qualification") ?? ""),
                  description: String(form.get("description") ?? ""),
                  phone: String(form.get("phone") ?? ""),
                  whatsapp: String(form.get("whatsapp") ?? ""),
                  status: String(form.get("status") ?? ""),
                });
              }}>
                <input name="title" defaultValue={item.title} className="rounded-xl border px-3 py-2" />
                <input name="company" defaultValue={item.company} className="rounded-xl border px-3 py-2" />
                <input name="location" defaultValue={item.location} className="rounded-xl border px-3 py-2" />
                <input name="district" defaultValue={item.district} className="rounded-xl border px-3 py-2" />
                <select name="category" defaultValue={item.category} className="rounded-xl border px-3 py-2">{CATEGORIES.map((id) => <option key={id}>{id}</option>)}</select>
                <select name="shift" defaultValue={item.shift} className="rounded-xl border px-3 py-2">{SHIFTS.map((id) => <option key={id}>{id}</option>)}</select>
                <input name="salary" type="number" defaultValue={item.salary} className="rounded-xl border px-3 py-2" />
                <input name="qualification" defaultValue={item.qualification} className="rounded-xl border px-3 py-2" />
                <textarea name="description" defaultValue={item.description} className="rounded-xl border px-3 py-2" />
                <input name="phone" defaultValue={item.phone} className="rounded-xl border px-3 py-2" />
                <input name="whatsapp" defaultValue={item.whatsapp} className="rounded-xl border px-3 py-2" />
                <select name="status" defaultValue={item.status} className="rounded-xl border px-3 py-2">
                  <option value="active">active</option>
                  <option value="hidden">hidden</option>
                  <option value="blocked">blocked</option>
                  <option value="closed">closed</option>
                  <option value="rejected">rejected</option>
                  <option value="pending_payment">pending_payment</option>
                </select>
                <button className="rounded-full bg-[#0f766e] px-4 py-2 text-sm font-bold text-white">Save job</button>
              </form>
            ) : null}
          </article>
        ))}
      </div>
    </AdminChrome>
  );
}
