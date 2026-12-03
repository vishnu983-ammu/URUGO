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
import { BUY_SELL_LABELS, daysLeft, looksLikeProperty, statusLabel } from "@/lib/buy-sell";
import type { BuySellCategory, BuySellListing } from "@/lib/types";

type Card = {
  id: string;
  category: BuySellCategory;
  title: string;
  brand: string;
  price: number;
  location: string;
  description: string;
  phone: string;
  whatsapp: string;
  photos: string[];
  itemType: string;
  vehicleType: string;
  model: string;
  year: number;
  fuel: string;
  km: number;
};

const empty = {
  category: "phones" as BuySellCategory,
  title: "",
  brand: "",
  price: "",
  location: "",
  description: "",
  phone: "",
  whatsapp: "",
  photos: [] as string[],
  itemType: "",
  vehicleType: "",
  model: "",
  year: "",
  fuel: "Petrol",
  km: "",
  plan: "trial" as "trial" | "paid",
};

export default function BuySellPage() {
  const router = useRouter();
  const appName = useAppName();
  const { place } = usePlace();
  const [loaded, setLoaded] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [trialDays, setTrialDays] = useState(10);
  const [fee, setFee] = useState(199);
  const [paidDays, setPaidDays] = useState(30);
  const [eligible, setEligible] = useState(true);
  const [nextFree, setNextFree] = useState("");
  const [cooldownDays, setCooldownDays] = useState(0);
  const [listings, setListings] = useState<Card[]>([]);
  const [mine, setMine] = useState<BuySellListing[]>([]);
  const [view, setView] = useState<"feed" | "mine">("feed");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [pay, setPay] = useState(false);
  const [upgradeId, setUpgradeId] = useState("");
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
    fetch(`/api/buy-sell?${params.toString()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setSignedIn(Boolean(data.signedIn));
        setEnabled(data.enabled !== false);
        setTrialDays(Number(data.freeTrialDays) || 10);
        setFee(Number(data.paidFee) || 0);
        setPaidDays(Number(data.paidDurationDays) || 30);
        setEligible(data.trial?.eligible !== false);
        setNextFree(String(data.trial?.nextFreeAt ?? ""));
        setCooldownDays(Number(data.trial?.daysLeft) || 0);
        setMore(Boolean(data.hasMore));
        setPage(nextPage);
        setListings((prev) => nextPage > 1 ? [...prev, ...(data.listings ?? [])] : (data.listings ?? []));
        setMine(data.mine ?? []);
        setQr(data.paymentQrUrl ?? "");
        setNote(data.paymentNote ?? "");
        setUpi(data.paymentUpi ?? "");
        setLoaded(true);
      })
      .catch(() => {
        setError("Buy & Sell could not be loaded.");
        setLoaded(true);
      });
  }

  useEffect(() => {
    setListings([]);
    load(1, place?.district);
  }, [place?.district]);

  function requireSignIn() {
    router.push("/login?next=/buy-sell");
  }

  async function compress(file: File) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72);
  }

  function draftText() {
    return [form.title, form.brand, form.description, form.location, form.itemType, form.vehicleType, form.model].join(" ");
  }

  async function send(receipt = "", transactionId = "") {
    setBusy(true);
    setError("");
    const res = await fetch("/api/buy-sell", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(upgradeId ? { upgrade_id: upgradeId, transaction_id: transactionId, receipt_url: receipt } : {
        ...form,
        price: Number(form.price),
        year: Number(form.year),
        km: Number(form.km),
        transaction_id: transactionId,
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
    setUpgradeId("");
    setView("mine");
    setMessage(data.plan === "trial" ? "Your free trial ad is live." : "Payment sent. The ad stays hidden until a Super Admin verifies it.");
    load();
  }

  function startPost() {
    if (!signedIn) {
      requireSignIn();
      return;
    }
    if (!enabled) return;
    setUpgradeId("");
    setForm({ ...empty, plan: eligible ? "trial" : "paid" });
    setOpen(true);
    setError("");
    setView("feed");
  }

  function submitForm(event: React.FormEvent) {
    event.preventDefault();
    if (looksLikeProperty(draftText())) {
      setError("Plots, land, houses, villas, and flats belong in Real Estate, not Buy & Sell.");
      return;
    }
    if (form.plan === "paid" || !eligible) {
      setUpgradeId("");
      setForm((current) => ({ ...current, plan: "paid" }));
      setPay(true);
      return;
    }
    void send();
  }

  if (!loaded) return <p className="px-4 py-6 text-sm text-slate-500">Loading Buy & Sell…</p>;

  if (!signedIn) {
    return (
      <div className="px-4 py-6">
        <p className="text-xs font-semibold tracking-wide text-amber-800">BUY & SELL</p>
        <h1 className="text-2xl font-bold">Sign in to continue</h1>
        <p className="mt-2 text-sm text-slate-600">Browsing, posting, and My Ads are available after you sign in.</p>
        <button type="button" onClick={requireSignIn} className="mt-4 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Sign in</button>
      </div>
    );
  }

  return (
    <div className="px-4 py-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-amber-800">BUY & SELL</p>
          <h1 className="text-2xl font-bold">Items near you</h1>
        </div>
        <button type="button" onClick={startPost} disabled={!enabled} className="shrink-0 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Post Your Ad</button>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => setView("feed")} className={`rounded-full px-3 py-1.5 text-sm font-bold ${view === "feed" ? "bg-amber-100 text-amber-950" : "bg-white text-slate-600"}`}>Feed</button>
        <button type="button" onClick={() => setView("mine")} className={`rounded-full px-3 py-1.5 text-sm font-bold ${view === "mine" ? "bg-amber-100 text-amber-950" : "bg-white text-slate-600"}`}>My Ads</button>
      </div>
      <p className="mt-2 text-sm text-slate-600">{enabled ? `Free trial ${trialDays} days, once every 6 months. Paid ads ₹${fee} for ${paidDays} days after verification.` : "Buy & Sell is turned off."}</p>
      {!eligible ? <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-950">Free trial used. Next free ad on {nextFree.slice(0, 10)} ({cooldownDays} days left).</p> : <p className="mt-2 text-sm text-emerald-800">Your free trial is available.</p>}
      {message ? <p className="mt-3 rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}
      {error ? <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      {view === "mine" ? (
        <section className="mt-4 space-y-3">
          {mine.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm text-slate-500">You have not posted an ad yet.</p> : null}
          {mine.map((item) => (
            <article key={item.id} className="rounded-3xl bg-white p-4 text-sm shadow-sm">
              <p className="text-xs font-semibold text-amber-800">{BUY_SELL_LABELS[item.category]}</p>
              <h2 className="font-bold">{item.title}</h2>
              <VisitCountLine label="Ad views" value={traffic?.ads.items.find((row) => row.id === item.id)?.thisMonth} />
              <p className="mt-1 font-semibold">{statusLabel(item)}{item.pendingUpgrade ? " · upgrade waiting" : ""}</p>
              <p className="text-slate-600">{item.status === "active" ? `${daysLeft(item.expiresAt)} days left · until ${item.expiresAt?.slice(0, 10)}` : item.expiresAt ? `Ended ${item.expiresAt.slice(0, 10)}` : "Not live yet"}</p>
              {item.reason ? <p className="mt-1 text-red-700">{item.reason}</p> : null}
              {item.status !== "pending" && !item.pendingUpgrade ? (
                <button type="button" onClick={() => { setUpgradeId(item.id); setPay(true); }} className="mt-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800">{item.plan === "paid" ? "Extend paid" : "Upgrade to Paid"} · ₹{fee} / {paidDays} days</button>
              ) : null}
            </article>
          ))}
        </section>
      ) : (
        <section className="mt-4 space-y-3">
          {listings.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm text-slate-500">No active ads yet.</p> : null}
          {listings.map((item) => {
            const phone = item.phone.replace(/\D/g, "");
            const whatsapp = (item.whatsapp || item.phone).replace(/\D/g, "");
            const specs = item.category === "vehicles"
              ? [item.vehicleType, item.brand, item.model, item.year ? String(item.year) : "", item.fuel, item.km ? `${item.km.toLocaleString("en-IN")} km` : ""].filter(Boolean).join(" · ")
              : [item.brand, item.itemType].filter(Boolean).join(" · ");
            return (
              <article key={item.id} className="overflow-hidden rounded-3xl bg-white shadow-sm">
                <ViewBeacon type="buy_sell" id={item.id} />
                {item.photos[0] ? <img src={item.photos[0]} alt="" width={400} height={160} loading="lazy" decoding="async" className="h-40 w-full object-cover" /> : null}
                <div className="p-4">
                  <p className="text-xs font-semibold text-amber-800">{BUY_SELL_LABELS[item.category]}</p>
                  <h2 className="mt-1 text-lg font-bold leading-tight">{item.title}</h2>
                  <p className="mt-1 text-base font-black text-[#102a56]">₹{item.price.toLocaleString("en-IN")}</p>
                  <p className="mt-1 text-sm text-slate-600">{specs}</p>
                  <p className="text-sm text-slate-600">{item.location}</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{item.description}</p>
                  <div className="mt-3 flex gap-2">
                    {phone ? <a href={`tel:${phone}`} className="rounded-full bg-blue-600 px-4 py-2 text-sm font-bold text-white">Call</a> : null}
                    {whatsapp ? <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I am enquiring about ${item.title} on ${appName} Buy & Sell.`)}`} target="_blank" rel="noreferrer" className="rounded-full bg-[#25D366] px-4 py-2 text-sm font-bold text-slate-900">WhatsApp</a> : null}
                  </div>
                </div>
              </article>
            );
          })}
          <LoadMore show={more} onClick={() => load(page + 1)} />
        </section>
      )}

      {open ? (
        <form className="mt-4 space-y-3 rounded-3xl bg-white p-4 shadow-sm" onSubmit={submitForm}>
          <h2 className="font-bold">Post Your Ad</h2>
          <p className="text-sm text-slate-600">Property, plots, land, houses, villas, and flats are not allowed here. Use Real Estate for those.</p>
          <label className="block text-sm font-medium">Category
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as BuySellCategory })} className="mt-1 w-full rounded-xl border px-3 py-3">
              <option value="vehicles">Vehicles</option>
              <option value="phones">Mobile Phones</option>
              <option value="appliances">Appliances</option>
              <option value="computers">Computer Items</option>
              <option value="other">Other</option>
            </select>
          </label>
          {form.category === "vehicles" ? (
            <>
              <input required placeholder="Vehicle type (car, bike…)" value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
              <input required placeholder="Model" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
              <input required inputMode="numeric" placeholder="Year" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
              <label className="block text-sm font-medium">Fuel
                <select value={form.fuel} onChange={(e) => setForm({ ...form, fuel: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-3">
                  <option>Petrol</option>
                  <option>Diesel</option>
                  <option>Electric</option>
                  <option>CNG</option>
                  <option>Other</option>
                </select>
              </label>
              <input required inputMode="numeric" placeholder="Kilometres" value={form.km} onChange={(e) => setForm({ ...form, km: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
            </>
          ) : null}
          {form.category === "other" ? <input required placeholder="Item / product type" value={form.itemType} onChange={(e) => setForm({ ...form, itemType: e.target.value })} className="w-full rounded-xl border px-3 py-3" /> : null}
          <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <input required placeholder="Brand name" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <input required inputMode="numeric" placeholder="Price (₹)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <input required placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <textarea required minLength={4} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border px-3 py-3" rows={3} />
          <input required placeholder="Contact phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <input placeholder="WhatsApp number" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
          <label className="block text-sm font-medium">Photos
            <input type="file" accept="image/*" multiple className="mt-1 block w-full text-sm" onChange={(e) => {
              const files = [...(e.target.files ?? [])].slice(0, 3);
              void Promise.all(files.map(compress)).then((photos) => setForm((current) => ({ ...current, photos })));
            }} />
          </label>
          <fieldset className="space-y-2 text-sm">
            <label className={`flex items-start gap-2 ${eligible ? "" : "opacity-50"}`}>
              <input type="radio" name="plan" checked={form.plan === "trial"} disabled={!eligible} onChange={() => setForm({ ...form, plan: "trial" })} />
              <span>Free trial · {trialDays} days · once every 6 months</span>
            </label>
            <label className="flex items-start gap-2">
              <input type="radio" name="plan" checked={form.plan === "paid"} onChange={() => setForm({ ...form, plan: "paid" })} />
              <span>Paid · ₹{fee} · {paidDays} days after verification</span>
            </label>
          </fieldset>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{form.plan === "paid" ? "Continue to payment" : "Post free trial"}</button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold">Cancel</button>
          </div>
        </form>
      ) : null}

      <PhotoPaywall open={pay} qr={qr} note={note} upi={upi} busy={busy} featureTitle="Buy & Sell paid ad" amount={fee} validityDays={paidDays} requireReference onClose={() => { setPay(false); setUpgradeId(""); }} onSubmit={(shot, _quota, transactionId) => { void send(shot, transactionId); }} />
      <p className="mt-6 text-center text-xs text-slate-400"><Link href="/real-estate">Looking for a house or plot? Open Real Estate.</Link></p>
    </div>
  );
}
