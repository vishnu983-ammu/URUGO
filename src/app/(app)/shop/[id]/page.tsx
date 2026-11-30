"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { StarPicker, Stars } from "@/components/Stars";
import { VerifiedTick } from "@/components/VerifiedTick";
import { isProVerified } from "@/lib/pro";
import { useFavorites } from "@/hooks/useFavorites";
import { offerIsLive } from "@/lib/catalog";
import { isOpenNow } from "@/lib/hours";
import { ALAPPUZHA, distanceKm } from "@/lib/geo";
import type { Review, Vendor } from "@/lib/types";

export default function ShopPage() {
  const { id } = useParams<{ id: string }>();
  const fav = useFavorites();
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [missing, setMissing] = useState(false);
  const [photo, setPhoto] = useState(0);
  const [signedIn, setSignedIn] = useState(false);
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [preview, setPreview] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/vendors/${id}`).then(async (r) => {
      if (!r.ok) {
        setMissing(true);
        return;
      }
      const d = await r.json();
      setVendor(d.vendor);
      setReviews(d.reviews ?? []);
    });
  }, [id]);

  useEffect(() => {
    load();
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setSignedIn(d.role === "customer")).catch(() => setSignedIn(false));
    setPreview(new URLSearchParams(window.location.search).get("preview") === "1");
  }, [load]);

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setOk("");
    const res = await fetch(`/api/vendors/${id}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stars, comment }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not post review");
      return;
    }
    setComment("");
    setOk("Thanks — your review is live.");
    load();
  }

  if (missing) return <div className="p-6"><p>This business is not available.</p><Link href="/" className="font-semibold text-blue-700">Back home</Link></div>;
  if (!vendor) return <div className="p-4"><div className="h-56 animate-pulse rounded-[28px] bg-white" /></div>;

  const gallery = vendor.gallery.slice(0, 10);
  const km = vendor.distanceKm ?? distanceKm(ALAPPUZHA.lat, ALAPPUZHA.lng, vendor.lat, vendor.lng);
  const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${vendor.lng - 0.012}%2C${vendor.lat - 0.008}%2C${vendor.lng + 0.012}%2C${vendor.lat + 0.008}&layer=mapnik&marker=${vendor.lat}%2C${vendor.lng}`;
  const wa = `https://wa.me/${vendor.whatsapp}?text=${encodeURIComponent(`Hi ${vendor.name}, I found you on Alappuzha local discovery.`)}`;
  const saved = fav.has(vendor.id);

  const open = isOpenNow(vendor);
  const dayLabels = [
    ["mon", "Mon"], ["tue", "Tue"], ["wed", "Wed"], ["thu", "Thu"], ["fri", "Fri"], ["sat", "Sat"], ["sun", "Sun"],
  ] as const;
  const listedHours = dayLabels.filter(([key]) => vendor.hours?.[key]);

  return (
    <div className="pb-6">
      {preview ? (
        <div className="sticky top-0 z-40 flex justify-end bg-[#102a56] px-3 py-2">
          <Link href="/partner" className="rounded-full bg-white px-3 py-1.5 text-sm font-bold text-[#102a56]">× Back to Partner Dashboard</Link>
        </div>
      ) : null}
      <div className="relative h-64 bg-slate-300">
        {gallery[photo] ? <img src={gallery[photo]} alt="" className="h-full w-full object-cover" /> : null}
        <Link href="/" className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold text-slate-800">Back</Link>
        <button type="button" onClick={() => fav.toggle(vendor.id)} className={`absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold ${saved ? "text-rose-600" : "text-slate-500"}`}>{saved ? "Saved" : "Save"}</button>
      </div>
      {gallery.length > 1 ? (
        <div className="no-scrollbar flex gap-2 overflow-x-auto overscroll-x-contain px-4 py-3">
          {gallery.map((src, i) => (
            <button key={`${src}-${i}`} type="button" onClick={() => setPhoto(i)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-2xl ring-2 ${i === photo ? "ring-blue-600" : "ring-transparent"}`}>
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      ) : null}
      <div className="px-4">
        <div className="flex items-start gap-3">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-blue-600 text-lg font-bold text-white">{vendor.name.slice(0, 1)}</div>
          <div>
            <h1 className="flex items-center gap-1.5 text-2xl font-bold">{vendor.name}{isProVerified(vendor) ? <VerifiedTick /> : null}</h1>
            <p className="text-sm text-slate-500">{vendor.categoryName} · {km} km from Alappuzha</p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Stars value={vendor.ratingAvg} />
          <span className="text-sm text-slate-600">{vendor.ratingCount ? `${vendor.ratingAvg} · ${vendor.ratingCount} reviews` : "No reviews yet"}</span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{vendor.description}</p>
        <div className="mt-4 rounded-3xl bg-white p-4 shadow-sm">
          <p className="text-sm font-semibold">Address</p>
          <p className="text-sm text-slate-600">{vendor.address}</p>
          {vendor.phone ? <p className="mt-2 text-sm text-slate-500">Phone {vendor.phone}</p> : null}
          {vendor.phone2 ? <p className="mt-1 text-sm text-slate-500">Second phone {vendor.phone2}</p> : null}
          {vendor.manuallyClosed ? <p className="mt-2 text-sm font-semibold text-amber-800">On leave today</p> : open === true ? <p className="mt-2 text-sm font-semibold text-emerald-700">Open now</p> : open === false ? <p className="mt-2 text-sm font-semibold text-slate-600">Closed now</p> : null}
          {listedHours.length ? (
            <ul className="mt-2 space-y-1 text-sm text-slate-600">
              {listedHours.map(([key, label]) => <li key={key}>{label} {vendor.hours?.[key]?.open} – {vendor.hours?.[key]?.close}</li>)}
            </ul>
          ) : <p className="mt-1 text-sm text-slate-500">Opening hours are not listed by this business.</p>}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {vendor.phone ? <a href={`tel:${vendor.phone}`} className="rounded-2xl bg-blue-600 py-3 text-center text-sm font-semibold text-white">Call now</a> : null}
          {vendor.phone2 ? <a href={`tel:${vendor.phone2}`} className="rounded-2xl bg-blue-500 py-3 text-center text-sm font-semibold text-white">Call 2</a> : null}
          {vendor.whatsapp ? <a href={wa} target="_blank" rel="noreferrer" className="rounded-2xl bg-[#25D366] py-3 text-center text-sm font-semibold text-white">WhatsApp</a> : null}
          <a href={`https://www.google.com/maps?q=${vendor.lat},${vendor.lng}`} target="_blank" rel="noreferrer" className="rounded-2xl bg-slate-900 py-3 text-center text-sm font-semibold text-white">Directions</a>
        </div>
        <div className="mt-4 overflow-hidden rounded-3xl border border-blue-100">
          <iframe title="Map" src={mapSrc} className="h-48 w-full border-0" />
        </div>
        {vendor.categoryMode === "service" ? (
          <section className="mt-6">
            <h2 className="font-bold">Work photos</h2>
            {gallery.length === 0 ? <p className="mt-2 text-sm text-slate-500">No work photos yet.</p> : (
              <div className="mt-2 grid grid-cols-3 gap-2">
                {gallery.map((src, index) => <img key={`${index}-${src.slice(0, 24)}`} src={src} alt="" className="h-24 w-full rounded-2xl object-cover" />)}
              </div>
            )}
          </section>
        ) : (
          <section className="mt-6">
            <h2 className="font-bold">Products</h2>
            {vendor.products.length === 0 ? <p className="mt-2 text-sm text-slate-500">No products listed yet.</p> : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {vendor.products.filter((p) => p.active !== false).map((p) => {
                  const live = offerIsLive(p);
                  return (
                    <article key={p.id} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                      {p.image ? <img src={p.image} alt="" className="h-24 w-full object-cover" /> : <div className="h-24 bg-slate-100" />}
                      <div className="p-2">
                        <p className="text-sm font-semibold leading-tight">{p.name}</p>
                        {p.unit ? <p className="text-[11px] text-slate-500">{p.unit}</p> : null}
                        {live ? <p className="mt-1 inline-block rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">Special Offer</p> : null}
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {live ? <><span className="mr-1 text-xs font-medium text-slate-400 line-through">₹{p.price}</span>₹{p.offerPrice}</> : <>₹{p.price}</>}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
        {vendor.offers.length > 0 ? (
          <section className="mt-6">
            <h2 className="font-bold">Current offers</h2>
            <div className="mt-2 space-y-2">
              {vendor.offers.map((o) => (
                <div key={o.id} className="rounded-3xl bg-blue-50 px-4 py-3">
                  <p className="font-semibold text-blue-950">{o.title}</p>
                  <p className="text-sm text-blue-900/80">{o.detail}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null}
        <section className="mt-6">
          <h2 className="font-bold">Customer reviews</h2>
          {signedIn ? (
            <form onSubmit={submitReview} className="mt-3 rounded-3xl bg-white p-4 shadow-sm">
              <StarPicker value={stars} onChange={setStars} />
              <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How was this business?" className="mt-2 w-full rounded-2xl border border-slate-200 p-3 text-sm outline-none" rows={3} />
              {error ? <p className="mt-1 text-sm text-red-700">{error}</p> : null}
              {ok ? <p className="mt-1 text-sm text-blue-700">{ok}</p> : null}
              <button type="submit" className="mt-2 rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Post review</button>
            </form>
          ) : <p className="mt-2 text-sm text-slate-500"><Link href="/login" className="font-semibold text-blue-700">Sign in</Link> to review.</p>}
          <div className="mt-3 space-y-3">
            {reviews.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm text-slate-500">No reviews yet.</p> : null}
            {reviews.map((r) => (
              <article key={r.id} className="rounded-3xl bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between"><p className="text-sm font-semibold">{r.customerName}</p><Stars value={r.stars} size={14} /></div>
                <p className="mt-1 text-sm text-slate-600">{r.comment}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
