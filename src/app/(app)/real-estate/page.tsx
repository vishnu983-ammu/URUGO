"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LoadMore } from "@/components/LoadMore";
import { PhotoPaywall } from "@/components/PhotoPaywall";
import { ViewBeacon } from "@/components/ViewBeacon";
import { VisitCountLine, useOwnedVisits } from "@/components/VisitInsights";
import { useAppName } from "@/components/BrandingProvider";
import { usePlace } from "@/hooks/usePlace";
import { LISTING_LABELS, PROPERTY_LABELS } from "@/lib/real-estate";
import type { RealEstateCategory, RealEstateKind } from "@/lib/types";

type Card = {
  id: string;
  listingType: RealEstateKind;
  propertyCategory: RealEstateCategory;
  title: string;
  price: number;
  location: string;
  area: string;
  description: string;
  phone: string;
  whatsapp: string;
  photos: string[];
  expiresAt: string;
};

type Mine = Card & { status: "pending" | "active" | "rejected" | "expired"; reason?: string; pendingRenewal?: { createdAt: string } };

const empty = {
  listingType: "sale" as RealEstateKind,
  propertyCategory: "house" as RealEstateCategory,
  title: "",
  price: "",
  location: "",
  area: "",
  description: "",
  phone: "",
  whatsapp: "",
  photos: [] as string[],
};

export default function RealEstatePage() {
  const router = useRouter();
  const appName = useAppName();
  const { place } = usePlace();
  const [enabled, setEnabled] = useState(true);
  const [fee, setFee] = useState(0);
  const [days, setDays] = useState(30);
  const [signedIn, setSignedIn] = useState(false);
  const [listings, setListings] = useState<Card[]>([]);
  const [mine, setMine] = useState<Mine[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [pay, setPay] = useState(false);
  const [renewId, setRenewId] = useState("");
  const [qr, setQr] = useState("");
  const [note, setNote] = useState("");
  const [upi, setUpi] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const traffic = useOwnedVisits(signedIn);

  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);

  function load(nextPage = 1, district = place?.district) {
    const params = new URLSearchParams({ page: String(nextPage), limit: "18" });
    if (district) params.set("district", district);
    if (nextPage === 1) setListings([]);
    fetch(`/api/real-estate?${params.toString()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setEnabled(data.enabled !== false);
        setFee(Number(data.fee) || 0);
        setDays(Number(data.durationDays) || 30);
        setSignedIn(Boolean(data.signedIn));
        setMore(Boolean(data.hasMore));
        setPage(nextPage);
        setListings(nextPage > 1 ? (prev) => [...prev, ...(data.listings ?? [])] : (data.listings ?? []));
        setMine(data.mine ?? []);
        setQr(data.paymentQrUrl ?? "");
        setNote(data.paymentNote ?? "");
        setUpi(data.paymentUpi ?? "");
      })
      .catch(() => setError("Real Estate listings could not be loaded."));
  }

  useEffect(() => {
    setListings([]);
    load(1, place?.district);
  }, [place?.district]);

  async function compress(file: File) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72);
  }

  function startPost() {
    if (!signedIn) {
      router.push("/login?next=/real-estate");
      return;
    }
    if (!enabled) return;
    setRenewId("");
    setOpen(true);
    setError("");
  }

  async function submitPayment(receipt: string, _quota: number, transactionId?: string) {
    setBusy(true);
    setError("");
    const res = await fetch("/api/real-estate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(renewId ? { renew_id: renewId, transaction_id: transactionId ?? "", receipt_url: receipt } : {
        ...form,
        price: Number(form.price),
        transaction_id: transactionId ?? "",
        receipt_url: receipt,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not submit the ad.");
      return;
    }
    setPay(false);
    setOpen(false);
    setForm(empty);
    setRenewId("");
    setMessage("Payment sent. The ad stays hidden until a Super Admin verifies it.");
    load();
  }

  return (
    <div className="px-4 py-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-blue-700">REAL ESTATE</p>
          <h1 className="text-2xl font-bold">Properties</h1>
        </div>
        <button type="button" onClick={startPost} disabled={!enabled} className="shrink-0 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Post Your Ad</button>
      </div>
      <p className="mt-2 text-sm text-slate-600">{enabled ? `Posting fee ₹${fee} · live for ${days} days after verification.` : "Real Estate ads are turned off."}</p>
      {!signedIn ? <p className="mt-2 text-sm"><Link href="/login?next=/real-estate" className="font-semibold text-blue-700">Sign in</Link> to post a property.</p> : null}
      {message ? <p className="mt-3 rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}
      {error ? <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      {mine.filter((item) => item.status !== "active" || item.pendingRenewal).length > 0 ? (
        <section className="mt-4 space-y-2">
          <h2 className="text-sm font-bold">Your ads</h2>
          {mine.map((item) => (
            <article key={item.id} className="rounded-2xl bg-white p-3 text-sm shadow-sm">
              <p className="font-bold">{item.title}</p>
              <VisitCountLine label="Ad views" value={traffic?.ads.items.find((row) => row.id === item.id)?.thisMonth} />
              <p className="text-slate-600">{item.status === "pending" ? "Waiting for verification" : item.pendingRenewal ? "Renewal waiting for verification" : item.status === "expired" ? "Expired" : item.status === "rejected" ? `Rejected${item.reason ? ` · ${item.reason}` : ""}` : `Live until ${item.expiresAt.slice(0, 10)}`}</p>
              {item.status === "expired" || item.status === "active" ? (
                <button type="button" disabled={Boolean(item.pendingRenewal)} onClick={() => { setRenewId(item.id); setPay(true); }} className="mt-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 disabled:opacity-50">Renew · ₹{fee} / {days} days</button>
              ) : null}
            </article>
          ))}
        </section>
      ) : null}

      <section className="mt-4 space-y-3">
        {listings.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm text-slate-500">No active property ads yet.</p> : null}
        {listings.map((item) => {
          const phone = item.phone.replace(/\D/g, "");
          const whatsapp = (item.whatsapp || item.phone).replace(/\D/g, "");
          return (
            <article key={item.id} className="overflow-hidden rounded-3xl bg-white shadow-sm">
              <ViewBeacon type="real_estate" id={item.id} />
              {item.photos[0] ? <img src={item.photos[0]} alt="" width={400} height={160} loading="lazy" decoding="async" className="h-40 w-full object-cover" /> : null}
              <div className="p-4">
                <p className="text-xs font-semibold text-blue-700">{LISTING_LABELS[item.listingType]} · {PROPERTY_LABELS[item.propertyCategory]}</p>
                <h2 className="mt-1 text-lg font-bold leading-tight">{item.title}</h2>
                <p className="mt-1 text-base font-black text-[#102a56]">₹{item.price.toLocaleString("en-IN")}</p>
                <p className="mt-1 text-sm text-slate-600">{item.location} · {item.area}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{item.description}</p>
                <div className="mt-3 flex gap-2">
                  {phone ? <a href={`tel:${phone}`} className="rounded-full bg-blue-600 px-4 py-2 text-sm font-bold text-white">Call</a> : null}
                  {whatsapp ? <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I am enquiring about ${item.title} on ${appName}.`)}`} target="_blank" rel="noreferrer" className="rounded-full bg-[#25D366] px-4 py-2 text-sm font-bold text-slate-900">WhatsApp</a> : null}
                </div>
              </div>
            </article>
          );
        })}
        <LoadMore show={more} onClick={() => load(page + 1)} />
      </section>

      {open ? (
        <form className="mt-4 space-y-3 rounded-3xl bg-white p-4 shadow-sm" onSubmit={(event) => { event.preventDefault(); setPay(true); }}>
          <h2 className="font-bold">Post Your Ad</h2>
          <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-950">Amount ₹{fee} · active for {days} days after the Super Admin verifies the payment.</p>
          <label className="block text-sm font-medium">Listing type
            <select value={form.listingType} onChange={(e) => setForm({ ...form, listingType: e.target.value as RealEstateKind })} className="mt-1 w-full rounded-xl border px-3 py-3">
              <option value="sale">Sale</option>
              <option value="rent">Rent</option>
              <option value="lease">Lease</option>
            </select>
          </label>
          <label className="block text-sm font-medium">Property category
            <select value={form.propertyCategory} onChange={(e) => setForm({ ...form, propertyCategory: e.target.value as RealEstateCategory })} className="mt-1 w-full rounded-xl border px-3 py-3">
              <option value="plot">Plot / Land</option>
              <option value="house">House / Villa</option>
              <option value="apartment">Apartment / Flat</option>
              <option value="commercial">Commercial / Shop</option>
            </select>
          </label>
          <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <input required inputMode="numeric" placeholder="Price (₹)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <input required placeholder="Location / panchayat / town" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <input required placeholder="Area, cents or sq.ft" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <textarea required minLength={4} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border px-3 py-3" rows={3} />
          <input required placeholder="Contact phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <input placeholder="WhatsApp number" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <label className="block text-sm font-medium">Property photos
            <input type="file" accept="image/*" multiple className="mt-1 block w-full text-sm" onChange={(e) => {
              const files = [...(e.target.files ?? [])].slice(0, 3);
              void Promise.all(files.map(compress)).then((photos) => setForm((current) => ({ ...current, photos })));
            }} />
          </label>
          {form.photos.length > 0 ? <p className="text-xs font-semibold text-emerald-700">{form.photos.length} photo{form.photos.length === 1 ? "" : "s"} ready.</p> : null}
          <div className="flex gap-2">
            <button type="submit" className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Continue to payment</button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold">Cancel</button>
          </div>
        </form>
      ) : null}

      <PhotoPaywall open={pay} qr={qr} note={note} upi={upi} busy={busy} featureTitle="Real Estate ad" amount={fee} validityDays={days} requireReference onClose={() => setPay(false)} onSubmit={(shot, quota, transactionId) => { void submitPayment(shot, quota, transactionId); }} />
    </div>
  );
}
