"use client";

import { useEffect, useMemo, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { KERALA_DISTRICTS } from "@/lib/districts";
import { mapsDirectionsUrl } from "@/lib/media";
import { isProVerified } from "@/lib/pro";
import { BadgeToggle } from "@/components/VerifiedTick";
import type { Category, Freelancer, FreelancerSubcategory, Product, Review, Vendor } from "@/lib/types";

type ShopDetail = {
  vendor: Vendor;
  partner: { name: string; email: string; phone: string } | null;
  reviews: Review[];
  plan: { name: string } | null;
  photoLimit: number;
  productLimit: number;
};

export default function ApprovedShopsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [people, setPeople] = useState<Freelancer[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subs, setSubs] = useState<FreelancerSubcategory[]>([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [sub, setSub] = useState("");
  const [district, setDistrict] = useState("");
  const [pro, setPro] = useState("");
  const [detail, setDetail] = useState<ShopDetail | null>(null);
  const [person, setPerson] = useState<Freelancer | null>(null);
  const [until, setUntil] = useState("2027-12-31");
  const [quota, setQuota] = useState("");
  const [error, setError] = useState("");

  function load() {
    fetch("/api/admin/vendors?status=approved", { cache: "no-store" }).then((res) => res.json()).then((data) => setVendors(data.vendors ?? []));
    fetch("/api/admin/freelancers", { cache: "no-store" }).then((res) => res.json()).then((data) => {
      setPeople((data.freelancers ?? []).filter((item: Freelancer) => item.status === "approved"));
      setSubs(data.subcategories ?? []);
    });
    fetch("/api/admin/categories").then((res) => res.json()).then((data) => setCategories(data.categories ?? []));
  }
  useEffect(() => { load(); }, []);

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    const shops = vendors.filter((shop) => {
      if (category && category !== "freelancer" && shop.category !== category) return false;
      if (category === "freelancer" || sub) return false;
      if (district && shop.district !== district) return false;
      if (pro === "pro" && !isProVerified(shop)) return false;
      if (pro === "free" && isProVerified(shop)) return false;
      return !query || `${shop.name} ${shop.phone} ${shop.area}`.toLowerCase().includes(query);
    }).map((shop) => ({ kind: "shop" as const, id: shop.id, name: shop.name, meta: `${categories.find((item) => item.slug === shop.category)?.name ?? shop.category} · ${shop.district || "District not set"}`, pro: isProVerified(shop), badge: shop.isVerifiedBadge === true }));
    const workers = people.filter((worker) => {
      if (category && category !== "freelancer") return false;
      if (sub && worker.subcategoryId !== sub) return false;
      if (district && worker.district !== district) return false;
      if (pro === "pro" && !isProVerified(worker)) return false;
      if (pro === "free" && isProVerified(worker)) return false;
      return !query || `${worker.fullName} ${worker.phone}`.toLowerCase().includes(query);
    }).map((worker) => ({ kind: "freelancer" as const, id: worker.id, name: worker.fullName, meta: `${subs.find((item) => item.id === worker.subcategoryId)?.name ?? "Freelancer"} · ${worker.district}`, pro: isProVerified(worker), badge: worker.isVerifiedBadge === true }));
    return [...shops, ...workers];
  }, [vendors, people, categories, subs, q, category, sub, district, pro]);

  async function openShop(id: string) {
    const data = await fetch(`/api/admin/vendors/${id}`, { cache: "no-store" }).then((res) => res.json());
    setPerson(null);
    setDetail(data);
    setQuota(String(data.vendor?.categoryMode === "service" ? data.vendor.photoQuota ?? 0 : data.vendor.productQuota ?? 0));
    setError("");
  }

  function openPerson(id: string) {
    const worker = people.find((item) => item.id === id) ?? null;
    setDetail(null);
    setPerson(worker);
    setQuota(String(worker?.photoQuota ?? 0));
    setError("");
  }

  async function patchShop(body: Record<string, unknown>) {
    if (!detail) return;
    const res = await fetch(`/api/admin/vendors/${detail.vendor.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) { setError(data.error ?? "Could not update the shop"); return; }
    load();
    if (body.status && body.status !== "approved") setDetail(null);
    else openShop(detail.vendor.id);
  }

  async function setBadge(kind: "shop" | "freelancer", id: string, on: boolean) {
    const url = kind === "shop" ? `/api/admin/vendors/${id}` : `/api/admin/freelancers/${id}`;
    const res = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_verified_badge: on }) });
    const data = await res.json();
    if (!res.ok) { setError(data.error ?? "Could not update the verified tick"); return; }
    setError("");
    if (kind === "shop") {
      setVendors((current) => current.map((shop) => shop.id === id ? { ...shop, isVerifiedBadge: on } : shop));
      if (detail?.vendor.id === id) setDetail({ ...detail, vendor: { ...detail.vendor, isVerifiedBadge: on } });
      load();
      return;
    }
    setPeople((current) => current.map((worker) => worker.id === id ? { ...worker, isVerifiedBadge: on } : worker));
    const fresh = await fetch("/api/admin/freelancers", { cache: "no-store" }).then((response) => response.json());
    const next = (fresh.freelancers ?? []).filter((item: Freelancer) => item.status === "approved");
    setPeople(next);
    if (person?.id === id) setPerson(next.find((item: Freelancer) => item.id === id) ?? null);
  }

  async function patchPerson(body: Record<string, unknown>) {
    if (!person) return;
    const res = await fetch(`/api/admin/freelancers/${person.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) { setError(data.error ?? "Could not update the profile"); return; }
    const fresh = await fetch("/api/admin/freelancers", { cache: "no-store" }).then((res) => res.json());
    const next = (fresh.freelancers ?? []).filter((item: Freelancer) => item.status === "approved");
    setPeople(next);
    setPerson(next.find((item: Freelancer) => item.id === person.id) ?? null);
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Approved shops and partners</h1>
      <div className="mt-4 grid gap-2 rounded-2xl bg-white p-3 shadow-sm md:grid-cols-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" className="rounded-xl border px-3 py-2 md:col-span-3" />
        <select value={category} onChange={(e) => { setCategory(e.target.value); setSub(""); }} className="rounded-xl border px-3 py-2">
          <option value="">All categories</option>
          {categories.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}
        </select>
        <select value={sub} onChange={(e) => { setSub(e.target.value); if (e.target.value) setCategory("freelancer"); }} className="rounded-xl border px-3 py-2">
          <option value="">All freelancer trades</option>
          {subs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <select value={district} onChange={(e) => setDistrict(e.target.value)} className="rounded-xl border px-3 py-2">
          <option value="">All districts</option>
          {KERALA_DISTRICTS.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
        </select>
        <select value={pro} onChange={(e) => setPro(e.target.value)} className="rounded-xl border px-3 py-2">
          <option value="">Verified and free</option>
          <option value="pro">Pro verified</option>
          <option value="free">Not Pro verified</option>
        </select>
      </div>
      <div className="mt-4 grid gap-2">
        {rows.map((row) => (
          <div key={`${row.kind}-${row.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3 shadow-sm">
            <button type="button" onClick={() => row.kind === "shop" ? openShop(row.id) : openPerson(row.id)} className="min-w-0 text-left">
              <p className="font-semibold">{row.name} {row.pro ? "· Pro" : ""}</p>
              <p className="text-xs text-slate-500">{row.meta}</p>
            </button>
            <BadgeToggle on={row.badge} onChange={(next) => void setBadge(row.kind, row.id, next)} />
          </div>
        ))}
        {rows.length === 0 ? <p className="text-sm text-slate-500">No approved listings match these filters.</p> : null}
      </div>
      {detail ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={() => setDetail(null)}>
          <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setDetail(null)} className="text-sm text-slate-500">Close</button>
            <h2 className="mt-2 text-xl font-bold">{detail.vendor.name}</h2>
            <p className="text-sm text-slate-500">{detail.vendor.categoryName} · {detail.vendor.categoryMode === "service" ? "Service / portfolio" : "Product catalog"} · {detail.plan?.name ?? "Plan"}</p>
            {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
            <dl className="mt-4 grid gap-2 text-sm">
              <div><dt className="text-slate-500">Owner</dt><dd>{detail.partner ? `${detail.partner.name} · ${detail.partner.phone} · ${detail.partner.email}` : detail.vendor.phone}</dd></div>
              <div><dt className="text-slate-500">Address</dt><dd>{detail.vendor.address}</dd></div>
              <div><dt className="text-slate-500">Quota</dt><dd>{detail.vendor.categoryMode === "service" ? `${detail.vendor.gallery.length}/${detail.photoLimit} photos` : `${detail.vendor.products.length}/${detail.productLimit} products`}</dd></div>
              <div><dt className="text-slate-500">Delivery</dt><dd>{detail.vendor.hasDelivery ? `On · max ${detail.vendor.maxDeliveryKm ?? 0} km · free ${detail.vendor.freeDeliveryKm ?? 0} km · ${detail.vendor.isPaidDeliveryEnabled ? `paid ₹${detail.vendor.paidDeliveryBaseFee ?? 0} + ₹${detail.vendor.perKmCharge ?? 0}/km` : "paid charges off"}` : "Off (pickup only)"}</dd></div>
            </dl>
            <a className="mt-3 inline-block text-sm font-semibold text-blue-700" href={mapsDirectionsUrl(detail.vendor.lat, detail.vendor.lng)} target="_blank" rel="noreferrer">Open map</a>
            <div className="mt-4 grid gap-2">
              <BadgeToggle on={detail.vendor.isVerifiedBadge === true} onChange={(next) => void patchShop({ is_verified_badge: next })} />
              <label className="text-sm font-semibold">Listing priority
                <input type="number" min={0} max={99} defaultValue={detail.vendor.listingPriority ?? 0} key={`${detail.vendor.id}-${detail.vendor.listingPriority ?? 0}`} onBlur={(e) => void patchShop({ listing_priority: Number(e.target.value) })} className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" />
              </label>
              <p className="text-xs text-slate-500">Verified tick stays first. A higher priority then ranks above other listings with the same tick, before Pro, rating, and distance.</p>
              <button type="button" onClick={() => void patchShop({ blacklisted: detail.vendor.blacklisted !== true })} className="rounded-full bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">{detail.vendor.blacklisted ? "Restore shop" : "Blacklist shop"}</button>
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-2">
                <div>
                  <p className="text-sm font-semibold">WhatsApp orders</p>
                  <p className="text-xs text-slate-500">Send the cart to the shop WhatsApp number.</p>
                </div>
                <button type="button" aria-pressed={detail.vendor.whatsappOrderEnabled === true} onClick={() => void patchShop({ whatsapp_order_enabled: detail.vendor.whatsappOrderEnabled !== true })} className={`relative h-8 w-14 shrink-0 rounded-full ${detail.vendor.whatsappOrderEnabled === true ? "bg-blue-700" : "bg-slate-300"}`}>
                  <span className={`absolute top-1 h-6 w-6 rounded-full bg-white ${detail.vendor.whatsappOrderEnabled === true ? "left-7" : "left-1"}`} />
                </button>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-2">
                <div>
                  <p className="text-sm font-semibold">In-app orders</p>
                  <p className="text-xs text-slate-500">Save the order in the partner Orders list.</p>
                </div>
                <button type="button" aria-pressed={detail.vendor.inAppOrderEnabled !== false} onClick={() => void patchShop({ in_app_order_enabled: detail.vendor.inAppOrderEnabled === false })} className={`relative h-8 w-14 shrink-0 rounded-full ${detail.vendor.inAppOrderEnabled !== false ? "bg-blue-700" : "bg-slate-300"}`}>
                  <span className={`absolute top-1 h-6 w-6 rounded-full bg-white ${detail.vendor.inAppOrderEnabled !== false ? "left-7" : "left-1"}`} />
                </button>
              </div>
              <input value={until} onChange={(e) => setUntil(e.target.value)} type="date" className="rounded-xl border px-3 py-2" />
              <button type="button" onClick={() => patchShop({ plan_type: "pro", verified_until: until })} className="rounded-full bg-[#102a56] px-3 py-2 text-sm font-semibold text-white">Grant Pro tick</button>
              <button type="button" onClick={() => patchShop({ plan_type: "free" })} className="rounded-full bg-slate-100 px-3 py-2 text-sm font-semibold">Revoke Pro tick</button>
              <label className="text-sm">Override limit (0 uses the free allowance)
                <input value={quota} onChange={(e) => setQuota(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2" />
              </label>
              <button type="button" onClick={() => patchShop(detail.vendor.categoryMode === "service" ? { photo_quota: Number(quota || 0) } : { product_quota: Number(quota || 0) })} className="rounded-full bg-blue-700 px-3 py-2 text-sm font-semibold text-white">Save limit</button>
              <button type="button" onClick={() => patchShop({ status: "rejected" })} className="rounded-full bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">Suspend</button>
            </div>
            <h3 className="mt-5 font-bold">{detail.vendor.categoryMode === "service" ? "Work photos" : "Products"}</h3>
            {detail.vendor.categoryMode === "service"
              ? <div className="mt-2 flex gap-2 overflow-x-auto">{detail.vendor.gallery.map((photo, index) => <img key={index} src={photo} alt="" className="h-16 w-16 rounded-lg object-cover" />)}</div>
              : <ul className="mt-2 text-sm">{detail.vendor.products.map((item: Product) => <li key={item.id}>{item.name}{item.unit ? ` · ${item.unit}` : ""} · ₹{item.price}</li>)}</ul>}
            <h3 className="mt-5 font-bold">Reviews</h3>
            {detail.reviews.length === 0 ? <p className="text-sm text-slate-500">No reviews.</p> : detail.reviews.map((review) => <p key={review.id} className="mt-2 text-sm">{review.stars}★ {review.customerName}: {review.comment}</p>)}
          </aside>
        </div>
      ) : null}
      {person ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={() => setPerson(null)}>
          <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setPerson(null)} className="text-sm text-slate-500">Close</button>
            <h2 className="mt-2 text-xl font-bold">{person.fullName}</h2>
            <p className="text-sm text-slate-500">{subs.find((item) => item.id === person.subcategoryId)?.name} · {person.phone}</p>
            {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
            <a className="mt-3 inline-block text-sm font-semibold text-blue-700" href={mapsDirectionsUrl(person.latitude, person.longitude)} target="_blank" rel="noreferrer">Open map</a>
            <p className="mt-3 text-sm">{person.address || "Address not set"} · {person.workPhotos?.length ?? 0} work photos · quota {person.photoQuota || "free"}</p>
            <div className="mt-4 grid gap-2">
              <BadgeToggle on={person.isVerifiedBadge === true} onChange={(next) => void patchPerson({ is_verified_badge: next })} />
              <label className="text-sm font-semibold">Listing priority
                <input type="number" min={0} max={99} defaultValue={person.listingPriority ?? 0} key={`${person.id}-${person.listingPriority ?? 0}`} onBlur={(e) => void patchPerson({ listing_priority: Number(e.target.value) })} className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" />
              </label>
              <input value={until} onChange={(e) => setUntil(e.target.value)} type="date" className="rounded-xl border px-3 py-2" />
              <button type="button" onClick={() => patchPerson({ plan_type: "pro", verified_until: until })} className="rounded-full bg-[#102a56] px-3 py-2 text-sm font-semibold text-white">Grant Pro tick</button>
              <button type="button" onClick={() => patchPerson({ plan_type: "free" })} className="rounded-full bg-slate-100 px-3 py-2 text-sm font-semibold">Revoke Pro tick</button>
              <input value={quota} onChange={(e) => setQuota(e.target.value)} className="rounded-xl border px-3 py-2" />
              <button type="button" onClick={() => patchPerson({ photo_quota: Number(quota || 0) })} className="rounded-full bg-blue-700 px-3 py-2 text-sm font-semibold text-white">Save photo limit</button>
              <button type="button" onClick={() => patchPerson({ status: "rejected" })} className="rounded-full bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">Suspend</button>
            </div>
          </aside>
        </div>
      ) : null}
    </AdminChrome>
  );
}
