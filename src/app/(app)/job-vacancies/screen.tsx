"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PhotoPaywall } from "@/components/PhotoPaywall";
import { ViewBeacon } from "@/components/ViewBeacon";
import { VisitCountLine, useOwnedVisits } from "@/components/VisitInsights";
import { useAppName } from "@/components/BrandingProvider";
import { LoadMore } from "@/components/LoadMore";
import { usePlace } from "@/hooks/usePlace";
import { compressImage } from "@/lib/compress-image";

type Post = {
  id: string;
  title: string;
  company: string;
  location: string;
  district: string;
  category: string;
  shift: string;
  salary: number;
  qualification: string;
  description: string;
  phone: string;
  whatsapp: string;
  imageUrl: string;
  distanceKm: number | null;
  status?: string;
  expiresAt?: string;
};

const CATEGORIES = [
  ["sales", "Sales"],
  ["delivery", "Delivery"],
  ["driver", "Driver"],
  ["office", "Office / Accounts"],
  ["hotel", "Hotel / Restaurant"],
  ["technician", "Technician"],
  ["helper", "Helper"],
  ["other", "Other"],
] as const;

const SHIFTS: Record<string, string> = { full_time: "Full-time", part_time: "Part-time", shift: "Shift" };

function waNumber(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

function readImage(file: File) {
  return compressImage(file);
}

export default function JobVacanciesPage() {
  const { place } = usePlace();
  const appName = useAppName();
  const picked = useRef(false);
  const [data, setData] = useState<{ signedIn: boolean; role: string; fee: number; durationDays: number; yearlyFreeQuota: number; quotaPeriod: string; freeRemaining: number; companySuggestion: string; districts: string[]; posts: Post[]; mine: Post[]; paymentQrUrl: string; paymentNote: string; paymentUpi: string } | null>(null);
  const [district, setDistrict] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reporting, setReporting] = useState("");
  const traffic = useOwnedVisits(Boolean(data?.signedIn));
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);

  function load(nextDistrict = district, nextQuery = query, nextPage = 1) {
    const params = new URLSearchParams();
    if (nextDistrict) params.set("district", nextDistrict);
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (place?.latitude && place?.longitude) {
      params.set("lat", String(place.latitude));
      params.set("lng", String(place.longitude));
    }
    params.set("page", String(nextPage));
    params.set("limit", "18");
    fetch(`/api/jobs?${params}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((body) => {
        setMore(Boolean(body.hasMore));
        setPage(nextPage);
        setData((prev) => nextPage > 1 && prev ? { ...body, posts: [...prev.posts, ...(body.posts ?? [])], mine: body.mine ?? prev.mine } : body);
      })
      .catch(() => setMessage("Could not load job vacancies."));
  }

  useEffect(() => {
    if (picked.current) return;
    if (place?.district) setDistrict(place.district);
  }, [place?.district]);

  useEffect(() => {
    setData((prev) => prev ? { ...prev, posts: [] } : prev);
    load(district, query);
  }, [district, place?.latitude, place?.longitude]);

  async function send(form: FormData, receipt = "", transactionId = "") {
    setBusy(true);
    setMessage("");
    const image = form.get("image");
    const body = {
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
      lat: place?.latitude,
      lng: place?.longitude,
      confirm_locked: form.get("confirm_locked") === "on",
      image_url: image instanceof File && image.size ? await readImage(image) : "",
      receipt_url: receipt,
      transaction_id: transactionId,
    };
    const res = await fetch("/api/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await res.json().catch(() => ({}));
    setBusy(false);
    setPayOpen(false);
    if (!res.ok) {
      setMessage(result.error || "Could not post that job.");
      return;
    }
    setOpen(false);
    setMessage(result.status === "pending_payment" ? "Submitted. The vacancy goes live after the payment is verified." : "Your job vacancy is live.");
    load();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get("confirm_locked") !== "on") {
      setMessage("Confirm that you cannot edit this post after it is published.");
      return;
    }
    const needsPayment = data?.role !== "partner" || (data?.freeRemaining ?? 0) < 1;
    if (needsPayment && (data?.fee ?? 0) > 0) {
      setPayOpen(true);
      return;
    }
    await send(form);
  }

  async function closeJob(id: string) {
    const res = await fetch("/api/jobs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: "close" }) });
    const result = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Vacancy closed and removed from the feed." : result.error || "Could not close that vacancy.");
    load();
  }

  async function report(id: string, reason: string) {
    const res = await fetch("/api/jobs/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ job_id: id, reason }) });
    const result = await res.json().catch(() => ({}));
    setReporting("");
    setMessage(res.ok ? "Report sent. Thank you." : result.error || "Could not send the report.");
    load();
  }

  if (!data) return <main className="p-4 text-sm text-slate-500">Loading job vacancies…</main>;
  const needsPayment = data.role !== "partner" || data.freeRemaining < 1;

  return (
    <main className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Job Vacancies</h1>
          <p className="mt-1 text-sm text-slate-500">{district ? `Showing ${district}` : "Choose a district"}{query.trim() ? ` matching “${query.trim()}”` : ""}. Listings stay up for {data.durationDays} days.</p>
        </div>
        {data.signedIn ? <button type="button" onClick={() => setOpen((value) => !value)} className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Post a job</button> : <Link href="/login?next=/job-vacancies" className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Sign in to post</Link>}
      </div>
      <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">Never pay money or registration fees for a job.<br />ഒരു ജോലിക്ക് വേണ്ടി പണമോ രജിസ്ട്രേഷൻ ഫീസോ നൽകരുത്.</p>
      {message ? <p className="mt-2 text-sm font-semibold text-blue-800">{message}</p> : null}
      <div className="mt-3 grid gap-2">
        <select value={district} onChange={(e) => { picked.current = true; setDistrict(e.target.value); }} className="rounded-xl border px-3 py-3">
          <option value="">Choose a district</option>
          {data.districts.map((item) => <option key={item}>{item}</option>)}
        </select>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a town, area, or job" className="rounded-xl border px-3 py-3" />
        <button type="button" onClick={() => load(district, query)} className="rounded-full bg-slate-900 px-4 py-2 text-sm font-bold text-white">Search</button>
      </div>
      {data.mine.length ? (
        <section className="mt-4 rounded-2xl bg-white p-3">
          <h2 className="font-bold">My vacancies</h2>
          <VisitCountLine label="Job vacancy views" value={traffic?.jobs.thisMonth} />
          <p className="mt-1 text-xs text-slate-500">After posting, you cannot edit the role or details. You can close the vacancy when it is filled.</p>
          {data.mine.map((item) => (
            <div key={item.id} className="mt-3 border-t pt-3">
              <p className="font-semibold">{item.title}</p>
              <p className="text-sm text-slate-600">{item.company} · {item.status?.replaceAll("_", " ")}</p>
              <VisitCountLine label="Views" value={traffic?.jobs.items.find((row) => row.id === item.id)?.thisMonth} />
              {item.status === "active" || item.status === "pending_payment" || item.status === "hidden" ? <button type="button" onClick={() => void closeJob(item.id)} className="mt-2 rounded-full bg-red-50 px-3 py-1 text-sm font-bold text-red-800">Close vacancy / Remove</button> : null}
            </div>
          ))}
        </section>
      ) : null}
      {open ? (
        <form onSubmit={(event) => void onSubmit(event)} className="mt-4 grid gap-3 rounded-2xl bg-white p-3">
          <p className="rounded-xl bg-amber-50 p-3 text-sm leading-6">Once this job is posted, you cannot edit the post or change the job role or details. You can only close or remove the vacancy when it is filled or no longer needed.</p>
          {data.role === "partner" ? <p className="text-sm font-semibold">{data.freeRemaining > 0 ? `${data.freeRemaining} of ${data.yearlyFreeQuota} free posts left ${data.quotaPeriod === "rolling" ? "in the last 12 months" : "this year"}.` : `Free posts ${data.quotaPeriod === "rolling" ? "for the last 12 months" : "for this year"} are used. The fee is ₹${data.fee}.`}</p> : <p className="text-sm font-semibold">Job ad fee ₹{data.fee}. It is published after Super Admin verification.</p>}
          <input name="title" required placeholder="Job title / role" className="rounded-xl border px-3 py-3" />
          <input name="company" required defaultValue={data.companySuggestion} placeholder="Company / shop name" className="rounded-xl border px-3 py-3" />
          <input name="location" required placeholder="Town / area" className="rounded-xl border px-3 py-3" />
          <select name="district" required defaultValue={district || "Alappuzha"} className="rounded-xl border px-3 py-3">{data.districts.map((item) => <option key={item}>{item}</option>)}</select>
          <select name="category" required className="rounded-xl border px-3 py-3" defaultValue="">{CATEGORIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}<option value="" disabled>Category</option></select>
          <select name="shift" required className="rounded-xl border px-3 py-3"><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="shift">Shift</option></select>
          <input name="salary" required type="number" min={1} placeholder="Salary / pay (₹)" className="rounded-xl border px-3 py-3" />
          <input name="qualification" required placeholder="Qualification / experience" className="rounded-xl border px-3 py-3" />
          <textarea name="description" required placeholder="Description" className="rounded-xl border px-3 py-3" />
          <input name="phone" required placeholder="Contact phone" className="rounded-xl border px-3 py-3" />
          <input name="whatsapp" placeholder="WhatsApp number, if different" className="rounded-xl border px-3 py-3" />
          <label className="text-sm font-semibold">Workplace or poster image
            <input name="image" type="file" accept="image/*" className="mt-1 block w-full text-sm" />
          </label>
          <label className="flex items-start gap-2 text-sm font-semibold"><input name="confirm_locked" type="checkbox" /> I understand this post cannot be edited after it is published.</label>
          <button disabled={busy} className="rounded-full bg-[#0f766e] px-4 py-3 text-sm font-bold text-white">{needsPayment && data.fee > 0 ? "Continue to payment" : "Post vacancy"}</button>
        </form>
      ) : null}
      <PhotoPaywall open={payOpen} note={data.paymentNote} qr={data.paymentQrUrl} upi={data.paymentUpi} busy={busy} featureTitle="Job vacancy fee" amount={data.fee} validityDays={data.durationDays} requireReference onClose={() => setPayOpen(false)} onSubmit={(shot, _quota, txn) => {
        const form = document.querySelector("form");
        if (form) void send(new FormData(form), shot, txn);
      }} />
      <div className="mt-4 grid gap-3">
        {data.posts.length === 0 ? <p className="text-sm text-slate-500">No active vacancies in this location.</p> : null}
        {data.posts.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-3 shadow-sm">
            <ViewBeacon type="job" id={item.id} />
            <div className="flex gap-3">
              {item.imageUrl ? <img src={item.imageUrl} alt="" width={80} height={80} loading="lazy" decoding="async" className="h-20 w-20 rounded-xl object-cover" /> : <div className="grid h-20 w-20 place-items-center rounded-xl bg-teal-50 text-center text-xs font-bold text-teal-800">Job</div>}
              <div>
                <p className="font-bold">{item.title}</p>
                <p className="text-sm text-slate-600">{item.company}</p>
                <p className="text-sm">{item.location}, {item.district}{item.distanceKm != null ? ` · ${item.distanceKm} km` : ""}</p>
              </div>
            </div>
            <p className="mt-2 text-sm">{CATEGORIES.find(([id]) => id === item.category)?.[1] ?? item.category} · {SHIFTS[item.shift] ?? item.shift} · ₹{item.salary}</p>
            <p className="mt-1 text-sm text-slate-700">{item.qualification}</p>
            <p className="mt-1 text-sm text-slate-700">{item.description}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`tel:${item.phone}`} className="rounded-full bg-[#102a56] px-3 py-2 text-sm font-bold text-white">Call</a>
              <a href={`https://wa.me/${waNumber(item.whatsapp || item.phone)}?text=${encodeURIComponent(`Hello, I am enquiring about the ${item.title} vacancy at ${item.company} on ${appName}.`)}`} className="rounded-full bg-emerald-700 px-3 py-2 text-sm font-bold text-white">WhatsApp</a>
              {data.signedIn ? <button type="button" onClick={() => setReporting(reporting === item.id ? "" : item.id)} className="rounded-full bg-red-50 px-3 py-2 text-sm font-bold text-red-800">Report</button> : <Link href="/login?next=/job-vacancies" className="rounded-full bg-red-50 px-3 py-2 text-sm font-bold text-red-800">Report</Link>}
            </div>
            {reporting === item.id ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => void report(item.id, "money")} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">Asking for money</button>
                <button type="button" onClick={() => void report(item.id, "fake")} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">Fake job</button>
                <button type="button" onClick={() => void report(item.id, "spam")} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">Spam</button>
              </div>
            ) : null}
          </article>
        ))}
        <LoadMore show={more} onClick={() => load(district, query, page + 1)} />
      </div>
    </main>
  );
}
