"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { PhotoPaywall } from "@/components/PhotoPaywall";
import { ProductForm } from "@/components/ProductForm";
import { VerifiedTick } from "@/components/VerifiedTick";
import { VisitInsights, type VisitStat } from "@/components/VisitInsights";
import { deliverySettingsOf } from "@/lib/delivery";
import { hasVerifiedBadge, isProVerified } from "@/lib/pro";
import { quantityLabel } from "@/lib/orders";
import { useLocale } from "@/components/LocaleProvider";
import { FEATURE_BENEFITS, FEATURE_LABELS } from "@/lib/monetization";
import type { CategoryMode, FeatureRule, MarketingPackage, OpeningHours, PaidFeatureKey, PaymentUpgradeRequest, Product, ShopOrder, SupportMessage, Vendor } from "@/lib/types";

type Sheet = "profile" | "contact" | "hours" | "catalog" | "offers" | "delivery" | null;
type PartnerJob = { id: string; title: string; status?: string; location: string; district: string };
type JobDesk = { fee: number; durationDays: number; yearlyFreeQuota: number; quotaPeriod?: string; freeRemaining: number; districts: string[]; mine: PartnerJob[]; paymentQrUrl: string; paymentNote: string; paymentUpi: string };
type DayKey = keyof OpeningHours;
const DAYS: { key: DayKey; label: string }[] = [
  { key: "mon", label: "Mon" },
  { key: "tue", label: "Tue" },
  { key: "wed", label: "Wed" },
  { key: "thu", label: "Thu" },
  { key: "fri", label: "Fri" },
  { key: "sat", label: "Sat" },
  { key: "sun", label: "Sun" },
];

const JOB_CATEGORIES = [
  ["sales", "Sales"],
  ["delivery", "Delivery"],
  ["driver", "Driver"],
  ["office", "Office / Accounts"],
  ["hotel", "Hotel / Restaurant"],
  ["technician", "Technician"],
  ["helper", "Helper"],
  ["other", "Other"],
] as const;

async function readJobImage(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export default function PartnerHome() {
  const router = useRouter();
  const [shop, setShop] = useState<Vendor | null>(null);
  const [usage, setUsage] = useState({ used: 0, limit: 0 });
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [photoLimit, setPhotoLimit] = useState(3);
  const [proPhotoLimit, setProPhotoLimit] = useState(12);
  const [productTiers, setProductTiers] = useState<number[]>([25, 50, 100]);
  const [mode, setMode] = useState<CategoryMode>("product");
  const [editing, setEditing] = useState<Product | null>(null);
  const [media, setMedia] = useState({ paymentQrUrl: "", paymentNote: "", paymentUpi: "" });
  const [paywall, setPaywall] = useState<PaidFeatureKey | null>(null);
  const [rules, setRules] = useState<Partial<Record<PaidFeatureKey, FeatureRule>>>({});
  const [alerts, setAlerts] = useState<{ id: string; featureKey: PaidFeatureKey; daysRemaining: number; message: string }[]>([]);
  const [pending, setPending] = useState<PaidFeatureKey[]>([]);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [saving, setSaving] = useState(false);
  const [loyaltyPoints, setLoyaltyPoints] = useState(0);
  const [packages, setPackages] = useState<MarketingPackage[]>([]);
  const [requested, setRequested] = useState<string[]>([]);
  const [tab, setTab] = useState<"home" | "offer" | "orders" | "paid">("home");
  const [rejected, setRejected] = useState<PaymentUpgradeRequest[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [unreadOrders, setUnreadOrders] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatUnread, setChatUnread] = useState(0);
  const [traffic, setTraffic] = useState<{ profile: VisitStat; offers: VisitStat; jobs: VisitStat } | null>(null);
  const [jobDesk, setJobDesk] = useState<JobDesk | null>(null);
  const [jobOpen, setJobOpen] = useState(false);
  const [jobPay, setJobPay] = useState(false);
  const [jobBusy, setJobBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/partner/shop");
    if (res.status === 401) {
      router.replace("/partner/login");
      return;
    }
    const data = await res.json();
    setShop(data.shop);
    setUsage(data.productUsage);
    setPhotoLimit(data.photoLimit ?? 3);
    setProPhotoLimit(data.proPhotoLimit ?? 12);
    setProductTiers(data.productTiers ?? [25, 50, 100]);
    setMode(data.categoryMode === "service" ? "service" : "product");
    setMedia({ paymentQrUrl: data.media?.paymentQrUrl ?? "", paymentNote: data.media?.paymentNote ?? "", paymentUpi: data.media?.paymentUpi ?? "" });
    setRules(data.monetization?.rules ?? {});
    setAlerts(data.alerts ?? []);
    setPending((data.pendingUpgrades ?? []).map((item: { featureKey: PaidFeatureKey }) => item.featureKey));
    setRejected(data.rejectedUpgrades ?? []);
    setLoyaltyPoints(data.loyaltyPoints ?? 0);
    const trafficBody = await fetch("/api/analytics/mine", { cache: "no-store" }).then((res) => res.ok ? res.json() : null).catch(() => null);
    setTraffic(trafficBody);
    const marketing = await fetch("/api/partner/marketing").then((r) => r.ok ? r.json() : null).catch(() => null);
    setPackages(marketing?.packages ?? []);
    setRequested(marketing?.requestedIds ?? []);
    const jobs = await fetch("/api/jobs", { cache: "no-store" }).then((res) => res.ok ? res.json() : null).catch(() => null);
    if (jobs) setJobDesk({ fee: jobs.fee, durationDays: jobs.durationDays, yearlyFreeQuota: jobs.yearlyFreeQuota, quotaPeriod: jobs.quotaPeriod, freeRemaining: jobs.freeRemaining, districts: jobs.districts ?? [], mine: jobs.mine ?? [], paymentQrUrl: jobs.paymentQrUrl ?? "", paymentNote: jobs.paymentNote ?? "", paymentUpi: jobs.paymentUpi ?? "" });
    await loadOrders();
  }

  async function loadOrders() {
    const res = await fetch("/api/partner/orders", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setOrders(data.orders ?? []);
    setUnreadOrders(Number(data.unread) || 0);
  }

  useEffect(() => {
    load();
    const timer = window.setInterval(() => void loadOrders(), 12000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (chatOpen) return;
    let stop = false;
    function poll() {
      fetch("/api/partner/support", { cache: "no-store" })
        .then((res) => res.ok ? res.json() : null)
        .then((data) => { if (!stop && data) setChatUnread(Number(data.unread) || 0); })
        .catch(() => undefined);
    }
    poll();
    const timer = window.setInterval(poll, 8000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [chatOpen]);

  async function patchShop(body: Record<string, unknown>, message: string) {
    setError("");
    setSaving(true);
    const res = await fetch("/api/partner/shop", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (data.code === "photo_limit") {
      setPaywall(mode === "product" ? "products" : "photos");
      return false;
    }
    if (!res.ok) {
      setError(data.error ?? "Could not save");
      return false;
    }
    setOk(message);
    setSheet(null);
    await load();
    return true;
  }

  async function saveProduct(body: Record<string, unknown>) {
    const res = await fetch("/api/partner/products", {
      method: body.id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.code === "product_limit") {
      setPaywall(mode === "product" ? "products" : "photos");
      throw new Error(data.error ?? "Product limit reached");
    }
    if (!res.ok) throw new Error(data.error ?? "Could not save the product");
    setOk(body.id ? "Product updated." : "Product added.");
    setEditing(null);
    load();
  }

  async function addOffer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/partner/offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: form.get("title"), detail: form.get("detail"), endsAt: form.get("endsAt") }),
    });
    if (!res.ok) setError("Could not add offer");
    else {
      setOk("Offer created.");
      e.currentTarget.reset();
      load();
    }
  }

  async function toggleOffer(id: string, active: boolean) {
    await fetch("/api/partner/offers", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, active }) });
    load();
  }

  async function toggleFront(id: string, frontScreen: boolean) {
    const res = await fetch("/api/partner/offers", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, front_screen: frontScreen }) });
    if (res.status === 403) setPaywall("offers");
    load();
  }

  async function addGalleryPhoto(file: File) {
    if (!shop) return;
    if (shop.gallery.length >= photoLimit) {
      setPaywall("photos");
      return;
    }
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const next = [...shop.gallery, canvas.toDataURL("image/jpeg", 0.72)];
    const saved = await patchShop({ gallery: next }, "Photo added.");
    if (saved) setSheet("catalog");
  }

  async function submitUpgrade(screenshot: string, quota: number, transactionId?: string) {
    if (!shop || !paywall) return;
    const res = await fetch("/api/payment-upgrades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feature_key: paywall, transaction_id: transactionId, receipt_url: screenshot, requested_quota: quota }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "Could not send the payment");
    else setOk("Pending admin verification. The upgrade unlocks after the Super Admin approves the receipt.");
    setPaywall(null);
    load();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/partner/login");
  }

  function pinHere(apply: (lat: number, lng: number) => void) {
    if (!navigator.geolocation) {
      setError("This browser cannot read a map location.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => apply(pos.coords.latitude, pos.coords.longitude),
      () => setError("Location permission is needed to pin the map."),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  }

  async function postJob(form: FormData, receipt = "", transactionId = "") {
    setJobBusy(true);
    setError("");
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
      lat: shop?.lat,
      lng: shop?.lng,
      confirm_locked: form.get("confirm_locked") === "on",
      image_url: image instanceof File && image.size ? await readJobImage(image) : "",
      receipt_url: receipt,
      transaction_id: transactionId,
    };
    const res = await fetch("/api/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await res.json().catch(() => ({}));
    setJobBusy(false);
    setJobPay(false);
    if (!res.ok) {
      setError(result.error || "Could not post that job.");
      return;
    }
    setJobOpen(false);
    setOk(result.status === "pending_payment" ? "Job submitted. It appears in Job Vacancies after the Super Admin verifies the payment." : "Your job vacancy is live in Job Vacancies.");
    await load();
  }

  async function submitJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get("confirm_locked") !== "on") {
      setError("Confirm that you cannot edit this post after it is published.");
      return;
    }
    const needsPayment = (jobDesk?.freeRemaining ?? 0) < 1 && (jobDesk?.fee ?? 0) > 0;
    if (needsPayment) {
      setJobPay(true);
      return;
    }
    await postJob(form);
  }

  async function closeJob(id: string) {
    const res = await fetch("/api/jobs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: "close" }) });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) setError(result.error || "Could not close that vacancy.");
    else setOk("Vacancy closed and removed from Job Vacancies.");
    await load();
  }

  if (!shop) return <p className="p-8 text-sm text-slate-500">Loading your shop…</p>;

  const pro = isProVerified(shop);
  const categoryLabel = shop.categoryName || shop.category;
  const catalogLabel = mode === "service" ? "Work Photos" : "Product Catalog";
  const catalogStatus = mode === "service" ? `${shop.gallery.length}/${photoLimit} photos` : `${usage.used}/${usage.limit} products`;
  const leaveLabel = shop.manuallyClosed ? "On leave today" : "Open for business";
  const delivery = deliverySettingsOf(shop);
  const deliveryLabel = delivery.hasDelivery ? `Up to ${delivery.maxDeliveryKm} km` : "Pickup only";

  return (
    <div className="min-h-dvh bg-[#e7eef8] text-slate-900">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#f5f8fc] shadow-[0_18px_50px_rgba(16,52,110,0.12)]">
        <header className="relative overflow-hidden bg-gradient-to-br from-[#071a4a] via-[#0b3f8a] to-[#1d6fe0] px-4 pb-5 pt-5 text-white">
          <div className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10" />
          <div className="absolute bottom-0 left-8 h-16 w-16 rounded-full bg-yellow-300/20" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-[0.14em] text-yellow-300">PARTNER</p>
              <h1 className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold leading-tight">{shop.name}{hasVerifiedBadge(shop) ? <VerifiedTick /> : null}</h1>
              {!hasVerifiedBadge(shop) ? <button type="button" onClick={() => setPaywall("verified_badge")} className="mt-1 text-xs font-bold text-yellow-200">Upgrade to Tick Mark</button> : null}
              <p className="mt-2 inline-flex rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">{categoryLabel}</p>
              <p className="mt-2 text-xs font-bold text-yellow-200">Shop code {shop.shopCode || "—"} · ★ {loyaltyPoints} pts</p>
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => { setChatOpen(true); setChatUnread(0); }} className="relative rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">
                Chat
                {chatUnread > 0 ? <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{chatUnread > 9 ? "9+" : chatUnread}</span> : null}
              </button>
              <button type="button" onClick={() => void logout()} className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">Logout</button>
            </div>
          </div>
          {pro ? (
            <p className="relative mt-3 inline-flex items-center gap-1 rounded-full bg-yellow-300 px-3 py-1 text-xs font-bold text-slate-900">Pro verified</p>
          ) : (
            <button type="button" onClick={() => setPaywall(mode === "product" ? "products" : "photos")} className="relative mt-3 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#102a56]">Upgrade to Pro</button>
          )}
        </header>

        {tab === "home" && packages.length > 0 ? <MarketingTicker packages={packages} /> : null}

        <div className="flex-1 px-3 pb-24 pt-4">
          {alerts.map((alert) => (
            <div key={alert.id} className="mb-3 rounded-2xl bg-amber-50 px-3 py-3 text-sm text-amber-950">
              <p className="font-semibold">{alert.message}</p>
              <button type="button" onClick={() => setPaywall(alert.featureKey)} className="mt-2 rounded-full bg-[#102a56] px-3 py-1.5 text-xs font-bold text-white">Renew Now</button>
            </div>
          ))}
          {pending.length ? <p className="mb-3 rounded-2xl bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-900">Pending admin verification: {pending.join(", ").replaceAll("_", " ")}</p> : null}
          {error ? <p className="mb-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          {ok ? <p className="mb-3 rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{ok}</p> : null}
          {rejected.map((item) => (
            <p key={item.id} className="mb-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-800">Payment for {FEATURE_LABELS[item.featureKey]} was rejected. You stay on the trial variant.{item.reason ? ` ${item.reason}` : ""}</p>
          ))}
          {tab === "paid" ? (
            <PaidVariants
              rules={rules}
              live={Object.fromEntries((Object.keys(rules) as PaidFeatureKey[]).map((key) => [key, Boolean(shop.entitlements?.[key]?.expiresAt && Date.parse(shop.entitlements[key]!.expiresAt) > Date.now())]))}
              pending={pending}
              onUpgrade={setPaywall}
            />
          ) : tab === "orders" ? <PartnerOrders orders={orders} onChange={loadOrders} onError={setError} /> : tab === "offer" ? (
            <MarketingOffers
              packages={packages}
              requested={requested}
              onRequest={async (packageId) => {
                const res = await fetch("/api/partner/marketing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ packageId }) });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setError(data.error ?? "Could not send the request");
                  return;
                }
                setRequested((current) => current.includes(packageId) ? current : [...current, packageId]);
                setOk("Request sent. The Super Admin can see it under Marketing.");
              }}
            />
          ) : (
          <>
          {traffic ? <VisitInsights profile={traffic.profile} offers={traffic.offers} jobs={traffic.jobs} /> : null}
          <div className="grid grid-cols-2 gap-3">
            <Tile icon="🏪" tint="from-sky-400 to-blue-600" title="Shop Name & Details" status={shop.area || "Add address"} onClick={() => setSheet("profile")} />
            <Tile icon="📞" tint="from-emerald-400 to-teal-600" title="Phone & WhatsApp" status={shop.phone || shop.whatsapp || "Add a number"} onClick={() => setSheet("contact")} />
            <Tile icon="🕒" tint="from-amber-300 to-orange-500" title="Timings & Leave Days" status={leaveLabel} onClick={() => setSheet("hours")} />
            <Tile icon={mode === "service" ? "📷" : "🛒"} tint="from-violet-400 to-fuchsia-600" title={catalogLabel} status={catalogStatus} onClick={() => { setEditing(null); setSheet("catalog"); }} />
            <Tile icon="🎁" tint="from-rose-400 to-red-500" title="Shop Offers" status={`${shop.offers.length} live`} onClick={() => setSheet("offers")} />
            <Tile icon="🛵" tint="from-lime-400 to-green-600" title="Delivery Settings" status={deliveryLabel} onClick={() => setSheet("delivery")} />
            <Tile icon="💼" tint="from-teal-400 to-emerald-700" title="Post Job Vacancy" status={jobDesk ? `${jobDesk.freeRemaining} / ${jobDesk.yearlyFreeQuota} free left` : "Jobs"} onClick={() => setJobOpen((open) => !open)} />
          </div>
          <section className="mt-4 rounded-3xl bg-white p-3 shadow-sm">
            <h2 className="font-bold">My Job Posts</h2>
            <p className="mt-1 text-xs text-slate-500">{jobDesk ? `${jobDesk.freeRemaining} / ${jobDesk.yearlyFreeQuota} free posts remaining ${jobDesk.quotaPeriod === "rolling" ? "in the last 12 months" : "this year"}.` : "Loading your vacancies…"} After posting, you cannot edit the role or details. Close the vacancy when it is filled. Closing removes it from the open list.</p>
            {jobDesk && jobDesk.mine.length === 0 ? <p className="mt-2 text-sm text-slate-500">You have not posted a vacancy yet.</p> : null}
            {jobDesk?.mine.map((item) => (
              <div key={item.id} className="mt-3 border-t pt-3 text-sm">
                <p className="font-semibold">{item.title}</p>
                <p className="text-slate-600">{item.location}, {item.district} · {(item.status || "").replaceAll("_", " ")}</p>
                {item.status === "active" || item.status === "pending_payment" || item.status === "hidden" ? <button type="button" onClick={() => void closeJob(item.id)} className="mt-2 rounded-full bg-red-50 px-3 py-1 text-sm font-bold text-red-800">Close vacancy / Remove</button> : null}
              </div>
            ))}
          </section>
          {jobOpen ? (
            <form data-job-form onSubmit={(event) => void submitJob(event)} className="mt-3 grid gap-3 rounded-3xl bg-white p-3 shadow-sm">
              <h2 className="font-bold">Post Job Vacancy</h2>
              <p className="rounded-xl bg-amber-50 p-3 text-sm leading-6">Once this job is posted, you cannot edit the post or change the job role or details. You can only close or remove the vacancy when it is filled or no longer needed. It is listed in the app’s Job Vacancies section.</p>
              <p className="text-sm font-semibold">{(jobDesk?.freeRemaining ?? 0) > 0 ? `${jobDesk?.freeRemaining} / ${jobDesk?.yearlyFreeQuota} free posts remaining ${jobDesk?.quotaPeriod === "rolling" ? "in the last 12 months" : "this year"}. It goes live immediately.` : `Free posts ${jobDesk?.quotaPeriod === "rolling" ? "for the last 12 months" : "for this year"} are used. The fee is ₹${jobDesk?.fee ?? 0}. It goes live after Super Admin verification.`}</p>
              <input name="title" required placeholder="Job title / role" className="rounded-xl border px-3 py-3" />
              <input name="company" required defaultValue={shop.name} placeholder="Company / shop name" className="rounded-xl border px-3 py-3" />
              <input name="location" required defaultValue={shop.area || shop.address} placeholder="Town / area" className="rounded-xl border px-3 py-3" />
              <select name="district" required defaultValue={jobDesk?.districts.includes(shop.district || "") ? shop.district : "Alappuzha"} className="rounded-xl border px-3 py-3">{(jobDesk?.districts ?? ["Alappuzha"]).map((item) => <option key={item}>{item}</option>)}</select>
              <select name="category" required defaultValue="" className="rounded-xl border px-3 py-3"><option value="" disabled>Category</option>{JOB_CATEGORIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
              <select name="shift" required className="rounded-xl border px-3 py-3"><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="shift">Shift</option></select>
              <input name="salary" required type="number" min={1} placeholder="Salary / pay (₹)" className="rounded-xl border px-3 py-3" />
              <input name="qualification" required placeholder="Qualification / experience" className="rounded-xl border px-3 py-3" />
              <textarea name="description" required placeholder="Description" className="rounded-xl border px-3 py-3" />
              <input name="phone" required defaultValue={shop.phone} placeholder="Contact phone" className="rounded-xl border px-3 py-3" />
              <input name="whatsapp" defaultValue={shop.whatsapp || shop.phone} placeholder="WhatsApp number, if different" className="rounded-xl border px-3 py-3" />
              <label className="text-sm font-semibold">Workplace or poster image
                <input name="image" type="file" accept="image/*" className="mt-1 block w-full text-sm" />
              </label>
              <label className="flex items-start gap-2 text-sm font-semibold"><input name="confirm_locked" type="checkbox" /> I understand this post cannot be edited after it is published.</label>
              <button disabled={jobBusy} className="rounded-full bg-[#0f766e] px-4 py-3 text-sm font-bold text-white">{(jobDesk?.freeRemaining ?? 0) < 1 && (jobDesk?.fee ?? 0) > 0 ? "Continue to payment" : "Post vacancy"}</button>
            </form>
          ) : null}
          </>
          )}
        </div>

        <div className="sticky bottom-0 z-20 border-t border-blue-100 bg-white/95 px-3 py-2 backdrop-blur">
          <div className="grid grid-cols-4 gap-1.5">
            <button type="button" onClick={() => setTab(tab === "paid" ? "home" : "paid")} className={`rounded-full py-3 text-[10px] font-extrabold leading-tight ${tab === "paid" ? "bg-[#102a56] text-white" : "bg-blue-50 text-[#102a56]"}`}>{tab === "paid" ? "Dashboard" : "Paid Variant"}</button>
            <button type="button" onClick={() => setTab(tab === "orders" ? "home" : "orders")} className={`relative rounded-full py-3 text-[10px] font-extrabold ${tab === "orders" ? "bg-[#102a56] text-white" : "bg-blue-50 text-[#102a56]"}`}>
              {tab === "orders" ? "Dashboard" : "Orders"}
              {unreadOrders > 0 ? <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{unreadOrders > 9 ? "9+" : unreadOrders}</span> : null}
            </button>
            <button type="button" onClick={() => setTab(tab === "offer" ? "home" : "offer")} className={`rounded-full py-3 text-[10px] font-extrabold ${tab === "offer" ? "bg-[#102a56] text-white" : "bg-blue-50 text-[#102a56]"}`}>{tab === "offer" ? "Dashboard" : "Offer"}</button>
            <Link href={`/shop/${shop.id}?preview=1`} className="rounded-full bg-[#102a56] py-3 text-center text-[10px] font-extrabold leading-tight text-white">View My Page</Link>
          </div>
        </div>
      </div>

      {chatOpen ? <PartnerChat onClose={() => setChatOpen(false)} /> : null}

      {sheet ? (
        <div className="fixed inset-0 z-40 flex justify-center bg-slate-900/40">
          <div className="flex h-full w-full max-w-[430px] flex-col bg-[#f5f8fc]">
            <div className="flex items-center justify-between px-4 py-3">
              <button type="button" onClick={() => setSheet(null)} className="text-sm font-bold text-blue-800">Close</button>
              <p className="text-sm font-extrabold">{sheetTitle(sheet, mode)}</p>
              <span className="w-10" />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
              {sheet === "profile" ? <ProfileSheet shop={shop} saving={saving} onPin={pinHere} onSave={(body) => void patchShop(body, "Shop details saved.")} /> : null}
              {sheet === "contact" ? <ContactSheet shop={shop} saving={saving} onSave={(body) => void patchShop(body, "Contact numbers saved.")} /> : null}
              {sheet === "hours" ? <HoursSheet shop={shop} saving={saving} onSave={(body) => void patchShop(body, "Hours saved.")} /> : null}
              {sheet === "delivery" ? <DeliverySheet shop={shop} saving={saving} onSave={(body) => void patchShop(body, "Delivery settings saved.")} /> : null}
              {sheet === "catalog" && mode === "service" ? (
                <section className="rounded-3xl bg-white p-4 shadow-sm">
                  <h2 className="font-bold">Work photos ({shop.gallery.length}/{photoLimit})</h2>
                  <div className="mt-2 flex gap-2 overflow-x-auto">
                    {shop.gallery.map((photo, index) => <img key={`${index}-${photo.slice(0, 24)}`} src={photo} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />)}
                  </div>
                  <label className="mt-3 block text-sm font-semibold">Add a photo
                    <input type="file" accept="image/*" className="mt-1 block text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void addGalleryPhoto(file); e.currentTarget.value = ""; }} />
                  </label>
                  {shop.gallery.length >= photoLimit ? <button type="button" onClick={() => setPaywall("photos")} className="mt-3 rounded-full bg-[#102a56] px-4 py-2 text-sm font-semibold text-white">Make a Pro Variant</button> : null}
                </section>
              ) : null}
              {sheet === "catalog" && mode === "product" ? (
                <section className="grid gap-3 rounded-3xl bg-white p-4 shadow-sm">
                  <h2 className="font-bold">Product catalog ({usage.used}/{usage.limit})</h2>
                  <ProductForm key={editing?.id ?? "new"} product={editing} onSave={saveProduct} />
                  <ul className="text-sm text-slate-600">
                    {shop.products.map((product) => (
                      <li key={product.id} className="flex items-center justify-between gap-2 border-t border-slate-100 py-2">
                        <span>{product.name}{product.unit ? ` · ${product.unit}` : ""} · ₹{product.price}</span>
                        <button type="button" onClick={() => setEditing(product)} className="font-semibold text-blue-700">Edit</button>
                      </li>
                    ))}
                  </ul>
                  {usage.used >= usage.limit ? <button type="button" onClick={() => setPaywall("products")} className="text-sm font-semibold text-blue-700">Make a Pro Variant</button> : null}
                </section>
              ) : null}
              {sheet === "offers" ? (
                <form onSubmit={addOffer} className="grid gap-2 rounded-3xl bg-white p-4 shadow-sm">
                  <h2 className="font-bold">Offers</h2>
                  <input name="title" required placeholder="Offer title" className="rounded-xl border border-blue-100 px-3 py-3" />
                  <input name="detail" required placeholder="Details" className="rounded-xl border border-blue-100 px-3 py-3" />
                  <input name="endsAt" type="date" className="rounded-xl border border-blue-100 px-3 py-3" />
                  <button className="rounded-full bg-[#102a56] py-3 font-semibold text-white">Save offer</button>
                  {shop.offers.map((offer) => (
                    <div key={offer.id} className="flex items-center justify-between text-sm">
                      <span>{offer.title} {offer.frontScreen ? "· Front screen" : ""} {offer.endsAt ? `until ${offer.endsAt.slice(0, 10)}` : ""}</span>
                      <span className="flex gap-2">
                        <button type="button" onClick={() => { if (!shop.entitlements?.offers?.expiresAt) setPaywall("offers"); else void toggleFront(offer.id, offer.frontScreen !== true); }} className="font-semibold text-blue-700">{offer.frontScreen ? "Remove highlight" : "Front screen"}</button>
                        <button type="button" onClick={() => toggleOffer(offer.id, offer.active === false)} className="font-semibold text-blue-700">{offer.active === false ? "Activate" : "Deactivate"}</button>
                      </span>
                    </div>
                  ))}
                </form>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <PhotoPaywall
        open={paywall != null}
        kind={paywall === "products" || paywall === "photos" ? paywall : "products"}
        featureTitle={paywall ? FEATURE_LABELS[paywall] : "Upgrade to Pro"}
        amount={paywall ? rules[paywall]?.fee : undefined}
        validityDays={paywall ? rules[paywall]?.validityDays : undefined}
        tiers={paywall === "products" ? productTiers : paywall === "photos" ? [proPhotoLimit] : []}
        qr={media.paymentQrUrl}
        upi={media.paymentUpi ?? ""}
        note={media.paymentNote}
        requireReference
        onClose={() => setPaywall(null)}
        onSubmit={(shot, quota, transactionId) => { void submitUpgrade(shot, quota, transactionId); }}
      />
      <PhotoPaywall
        open={jobPay}
        featureTitle="Job vacancy fee"
        amount={jobDesk?.fee}
        validityDays={jobDesk?.durationDays}
        qr={jobDesk?.paymentQrUrl || media.paymentQrUrl}
        upi={jobDesk?.paymentUpi || media.paymentUpi || ""}
        note={jobDesk?.paymentNote || media.paymentNote}
        requireReference
        busy={jobBusy}
        onClose={() => setJobPay(false)}
        onSubmit={(shot, _quota, transactionId) => {
          const form = document.querySelector("form[data-job-form]");
          if (form instanceof HTMLFormElement) void postJob(new FormData(form), shot, transactionId);
        }}
      />
    </div>
  );
}

function PartnerChat({ onClose }: { onClose: () => void }) {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetch("/api/partner/support?open=1", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setMessages(data.messages ?? []))
      .catch(() => setError("Could not load the chat."));
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 4000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const res = await fetch("/api/partner/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: text }) });
    if (!res.ok) {
      setError("Could not send the message");
      return;
    }
    setDraft("");
    setError("");
    load();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-slate-900/40">
      <div className="flex h-full w-full max-w-[430px] flex-col bg-[#f5f8fc]">
        <div className="flex items-center justify-between px-4 py-3">
          <button type="button" onClick={onClose} className="text-sm font-bold text-blue-800">Close</button>
          <p className="text-sm font-extrabold">Chat with Admin</p>
          <span className="w-10" />
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-3">
          {messages.length === 0 ? <p className="text-sm text-slate-500">Send a message to the Super Admin. Replies show up here.</p> : null}
          {messages.map((message) => (
            <div key={message.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${message.senderRole === "partner" ? "ml-auto bg-[#102a56] text-white" : "bg-white text-slate-800"}`}>
              <p>{message.messageText}</p>
              <p className={`mt-1 text-[10px] ${message.senderRole === "partner" ? "text-blue-100" : "text-slate-400"}`}>{new Date(message.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
            </div>
          ))}
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
        </div>
        <form onSubmit={(event) => void send(event)} className="flex gap-2 border-t border-blue-100 bg-white px-3 py-3">
          <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write to the Super Admin" className="min-w-0 flex-1 rounded-full border border-blue-100 px-3 py-2 text-sm" />
          <button className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Send</button>
        </form>
      </div>
    </div>
  );
}

function PaidVariants({ rules, live, pending, onUpgrade }: { rules: Partial<Record<PaidFeatureKey, FeatureRule>>; live: Partial<Record<PaidFeatureKey, boolean>>; pending: PaidFeatureKey[]; onUpgrade: (key: PaidFeatureKey) => void }) {
  const keys = Object.keys(FEATURE_LABELS) as PaidFeatureKey[];
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-extrabold">Paid Variant</h2>
      {keys.map((key) => {
        const rule = rules[key];
        const active = live[key] === true;
        const waiting = pending.includes(key);
        const lines = (rule?.benefits || FEATURE_BENEFITS[key].join("\n")).split("\n").map((line) => line.trim()).filter(Boolean);
        return (
          <article key={key} className="rounded-[22px] bg-white p-4 shadow-[0_10px_22px_rgba(18,55,110,0.1)]">
            <div className="flex items-start justify-between gap-2">
              <p className="font-extrabold">{FEATURE_LABELS[key]}</p>
              <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{active ? "Pro active" : waiting ? "Pending verification" : "Trial"}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">Trial limit {rule?.freeLimit ?? "—"} · Pro ₹{rule?.fee ?? "—"} for {rule?.validityDays ?? "—"} days · limit {rule?.proLimit ?? "—"}</p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
              {lines.map((line) => <li key={line}>{line}</li>)}
            </ul>
            <button type="button" disabled={active || waiting} onClick={() => onUpgrade(key)} className="mt-3 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white disabled:bg-slate-200 disabled:text-slate-500">{active ? "Already active" : waiting ? "Waiting for verification" : "Upgrade / Pay Now"}</button>
          </article>
        );
      })}
    </div>
  );
}

const ORDER_BADGE: Record<string, string> = {
  new: "New / Pending",
  accepted: "Accepted",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered / Completed",
  completed: "Delivered / Completed",
  rejected: "Rejected",
};

function PartnerOrders({ orders, onChange, onError }: { orders: ShopOrder[]; onChange: () => Promise<void>; onError: (message: string) => void }) {
  const { t } = useLocale();
  const [accepting, setAccepting] = useState<string>("");
  const [eta, setEta] = useState("");
  const [ready, setReady] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [partnerPhone, setPartnerPhone] = useState("");
  const [rejecting, setRejecting] = useState("");
  const [reason, setReason] = useState("Out of stock");
  const [confirming, setConfirming] = useState("");
  const [otp, setOtp] = useState("");
  const [otpMessage, setOtpMessage] = useState("");

  async function patch(body: Record<string, unknown>) {
    const res = await fetch("/api/partner/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = data.error ?? "Could not update the order";
      onError(message);
      setOtpMessage(message);
      return;
    }
    onError("");
    setOtpMessage("");
    setOtp("");
    setAccepting("");
    setRejecting("");
    setConfirming("");
    await onChange();
  }

  if (orders.length === 0) return <p className="rounded-2xl bg-white px-4 py-6 text-sm text-slate-500">No orders yet. New in-app orders will show up here.</p>;
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-extrabold">Orders</h2>
      {orders.map((order) => {
        const when = new Date(order.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
        const phone = order.customerPhone.replace(/\D/g, "");
        const delivery = order.fulfillment === "delivery";
        const acceptReady = delivery ? Number(eta) >= 5 && partnerName.trim().length >= 2 && partnerPhone.replace(/\D/g, "").length >= 10 : Number(ready) >= 5;
        return (
          <article key={order.id} className="rounded-[22px] bg-white p-4 shadow-[0_10px_22px_rgba(18,55,110,0.1)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-extrabold">{order.customerName || "Customer"}</p>
                <p className="text-sm text-slate-600">{order.customerPhone || "No phone on the account"}</p>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700">{ORDER_BADGE[order.status] ?? order.status}</span>
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {order.items.map((item) => <li key={item.productId}>{item.name} · {quantityLabel(item)} · ₹{item.lineTotal}</li>)}
            </ul>
            {delivery ? (
              <p className="mt-2 text-sm text-slate-600">Home Delivery · {order.address} · {order.distanceKm} km · delivery ₹{order.deliveryFee}</p>
            ) : (
              <p className="mt-2 text-sm text-slate-600">Shop Pickup · today at {order.pickupTime}</p>
            )}
            {order.etaMinutes ? <p className="text-sm text-slate-600">Estimated delivery {order.etaMinutes} mins · {order.deliveryPartnerName} · {order.deliveryPartnerPhone}</p> : null}
            {order.readyMinutes ? <p className="text-sm text-slate-600">Pickup ready in {order.readyMinutes} mins</p> : null}
            {order.rejectReason ? <p className="text-sm text-red-700">{order.rejectReason}</p> : null}
            <p className="mt-1 text-sm font-bold">Total ₹{order.total} · {when}</p>
            {phone ? <a href={`tel:${phone}`} className="mt-2 inline-block rounded-full bg-blue-600 px-3 py-1.5 text-xs font-bold text-white">{t("call")}</a> : null}
            {order.status === "new" || order.status === "accepted" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {order.status === "new" ? <button type="button" onClick={() => { setAccepting(order.id); setRejecting(""); setEta(""); setReady(""); setPartnerName(""); setPartnerPhone(""); }} className="rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white">Accept</button> : null}
                {order.status === "accepted" ? <button type="button" onClick={() => void patch({ id: order.id, action: "dispatch" })} className="rounded-full bg-[#102a56] px-3 py-1.5 text-xs font-bold text-white">{delivery ? "Out for delivery" : "Ready for pickup"}</button> : null}
                <button type="button" onClick={() => { setRejecting(order.id); setAccepting(""); setReason("Out of stock"); }} className="rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-800">Reject</button>
              </div>
            ) : null}
            {order.status === "out_for_delivery" ? (
              <button type="button" onClick={() => { setConfirming(order.id); setOtp(""); setOtpMessage(""); onError(""); }} className="mt-3 rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white">{delivery ? "Mark delivered" : "Complete pickup"}</button>
            ) : null}
            {accepting === order.id ? (
              <div className="mt-3 grid gap-2 rounded-2xl bg-slate-50 p-3">
                {delivery ? (
                  <>
                    <label className="text-xs font-semibold">Estimated delivery time (minutes)
                      <input value={eta} onChange={(event) => setEta(event.target.value)} inputMode="numeric" placeholder="30" className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" />
                    </label>
                    <label className="text-xs font-semibold">Delivery partner name
                      <input value={partnerName} onChange={(event) => setPartnerName(event.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" />
                    </label>
                    <label className="text-xs font-semibold">Delivery partner phone
                      <input value={partnerPhone} onChange={(event) => setPartnerPhone(event.target.value)} inputMode="tel" placeholder="10-digit mobile" className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" />
                    </label>
                  </>
                ) : (
                  <label className="text-xs font-semibold">Pickup ready in (minutes)
                    <input value={ready} onChange={(event) => setReady(event.target.value)} inputMode="numeric" placeholder="20" className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" />
                  </label>
                )}
                <button type="button" disabled={!acceptReady} onClick={() => void patch({ id: order.id, action: "accept", etaMinutes: Number(eta), readyMinutes: Number(ready), deliveryPartnerName: partnerName, deliveryPartnerPhone: partnerPhone })} className="rounded-full bg-emerald-700 px-3 py-2 text-sm font-bold text-white disabled:bg-slate-300">Confirm accept</button>
              </div>
            ) : null}
            {rejecting === order.id ? (
              <div className="mt-3 grid gap-2">
                <input value={reason} onChange={(event) => setReason(event.target.value)} className="rounded-xl border px-3 py-2 text-sm" />
                <button type="button" disabled={reason.trim().length < 3} onClick={() => void patch({ id: order.id, action: "reject", reason })} className="rounded-full bg-red-700 px-3 py-2 text-sm font-bold text-white disabled:bg-slate-300">Confirm reject</button>
              </div>
            ) : null}
            {confirming === order.id ? (
              <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm">
                {delivery ? (
                  <>
                    <p className="font-semibold">Enter the customer's delivery OTP</p>
                    <p className="mt-1 text-slate-700">Ask for the code shown on the customer's order. The order stays out for delivery until it matches.</p>
                    <input value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" autoComplete="one-time-code" placeholder="4-digit OTP" className="mt-2 w-full rounded-xl border bg-white px-3 py-3 text-center text-lg font-black tracking-[0.4em]" />
                    {otpMessage ? <p className="mt-2 font-semibold text-red-700">{otpMessage}</p> : null}
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={otp.length !== 4} onClick={() => void patch({ id: order.id, action: "deliver", confirm: true, deliveryOtp: otp })} className="rounded-full bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:bg-slate-300">Verify and complete</button>
                      <button type="button" onClick={() => { setConfirming(""); setOtp(""); setOtpMessage(""); onError(""); }} className="rounded-full bg-white px-3 py-2 text-xs font-bold text-slate-700">Cancel</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>Complete this order only after the customer has picked it up.</p>
                    <button type="button" onClick={() => void patch({ id: order.id, action: "deliver", confirm: true })} className="mt-2 rounded-full bg-emerald-700 px-3 py-2 text-xs font-bold text-white">Yes, mark delivered</button>
                  </>
                )}
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

function MarketingTicker({ packages }: { packages: MarketingPackage[] }) {
  const [paused, setPaused] = useState(false);
  const line = packages.map((item) => `${item.title} · ${item.durationDays} days · ₹${item.amount}${item.description ? ` · ${item.description}` : ""}`).join("    •    ");
  return (
    <div
      className="overflow-hidden border-b border-amber-100 bg-amber-50 py-2 text-xs font-bold text-amber-950"
      onPointerDown={() => setPaused(true)}
      onPointerUp={() => setPaused(false)}
      onPointerCancel={() => setPaused(false)}
      onPointerLeave={() => setPaused(false)}
    >
      <div className={`marketing-ticker flex w-max ${paused ? "is-paused" : ""}`}>
        <span className="px-4">{line}</span>
        <span className="px-4" aria-hidden="true">{line}</span>
      </div>
    </div>
  );
}

function MarketingOffers({ packages, requested, onRequest }: { packages: MarketingPackage[]; requested: string[]; onRequest: (id: string) => Promise<void> }) {
  if (packages.length === 0) return <p className="rounded-2xl bg-white px-4 py-6 text-sm text-slate-500">No advertisement packages are available right now.</p>;
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-extrabold">Offers & marketing</h2>
      {packages.map((item) => {
        const sent = requested.includes(item.id);
        return (
          <article key={item.id} className="rounded-[22px] bg-white p-4 shadow-[0_10px_22px_rgba(18,55,110,0.1)]">
            <p className="text-base font-extrabold">{item.title}</p>
            <p className="mt-1 text-sm font-semibold text-slate-600">{item.durationDays} days · ₹{item.amount}</p>
            {item.description ? <p className="mt-2 text-sm text-slate-500">{item.description}</p> : null}
            <button type="button" disabled={sent} onClick={() => void onRequest(item.id)} className="mt-3 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white disabled:bg-slate-200 disabled:text-slate-500">{sent ? "Request sent" : "Request this package"}</button>
          </article>
        );
      })}
    </div>
  );
}

function Tile({ icon, tint, title, status, onClick }: { icon: string; tint: string; title: string; status: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-[22px] bg-white p-3 text-left shadow-[0_10px_22px_rgba(18,55,110,0.1)]">
      <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${tint} text-2xl shadow-[0_8px_0_rgba(16,42,86,0.12)]`}>{icon}</span>
      <p className="mt-3 text-sm font-extrabold leading-tight">{title}</p>
      <p className="mt-1 line-clamp-2 text-xs font-semibold text-slate-500">{status}</p>
    </button>
  );
}

function sheetTitle(sheet: Sheet, mode: CategoryMode) {
  if (sheet === "profile") return "Shop Name & Details";
  if (sheet === "contact") return "Phone & WhatsApp";
  if (sheet === "hours") return "Timings & Leave Days";
  if (sheet === "catalog") return mode === "service" ? "Work Photos" : "Product Catalog";
  if (sheet === "delivery") return "Delivery Settings";
  return "Shop Offers";
}

function ProfileSheet({ shop, saving, onSave, onPin }: { shop: Vendor; saving: boolean; onSave: (body: Record<string, unknown>) => void; onPin: (apply: (lat: number, lng: number) => void) => void }) {
  const [name, setName] = useState(shop.name);
  const [description, setDescription] = useState(shop.description);
  const [address, setAddress] = useState(shop.address);
  const [area, setArea] = useState(shop.area);
  const [lat, setLat] = useState(String(shop.lat));
  const [lng, setLng] = useState(String(shop.lng));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave({ name, description, address, area, lat: Number(lat), lng: Number(lng) }); }} className="grid gap-3 rounded-3xl bg-white p-4 shadow-sm">
      <label className="text-sm font-semibold">Shop / business name
        <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
      </label>
      <label className="text-sm font-semibold">Business description
        <textarea required value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
      </label>
      <label className="text-sm font-semibold">Full address
        <textarea required value={address} onChange={(e) => setAddress(e.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
      </label>
      <label className="text-sm font-semibold">Area
        <input value={area} onChange={(e) => setArea(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm font-semibold">Latitude
          <input value={lat} onChange={(e) => setLat(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
        </label>
        <label className="text-sm font-semibold">Longitude
          <input value={lng} onChange={(e) => setLng(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
        </label>
      </div>
      <button type="button" onClick={() => onPin((nextLat, nextLng) => { setLat(nextLat.toFixed(6)); setLng(nextLng.toFixed(6)); })} className="rounded-full bg-sky-50 py-2 text-sm font-bold text-sky-800">Pin my current location</button>
      <a href={`https://www.google.com/maps?q=${lat},${lng}`} target="_blank" rel="noreferrer" className="text-center text-sm font-semibold text-blue-700">Open this pin on the map</a>
      <button disabled={saving} className="rounded-full bg-[#102a56] py-3 font-bold text-white">Save</button>
    </form>
  );
}

function ContactSheet({ shop, saving, onSave }: { shop: Vendor; saving: boolean; onSave: (body: Record<string, unknown>) => void }) {
  const [phone, setPhone] = useState(shop.phone);
  const [phone2, setPhone2] = useState(shop.phone2 || "");
  const [whatsapp, setWhatsapp] = useState(shop.whatsapp);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave({ phone, phone2, whatsapp }); }} className="grid gap-3 rounded-3xl bg-white p-4 shadow-sm">
      <label className="text-sm font-semibold">Primary phone
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone customers can call" className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
      </label>
      <label className="text-sm font-semibold">Second phone (optional)
        <input value={phone2} onChange={(e) => setPhone2(e.target.value)} placeholder="Optional second number" className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
      </label>
      <label className="text-sm font-semibold">WhatsApp number
        <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="91XXXXXXXXXX" className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
      </label>
      <p className="text-xs text-slate-500">Leave the phone fields empty if customers should reach you on WhatsApp only.</p>
      <button disabled={saving} className="rounded-full bg-[#102a56] py-3 font-bold text-white">Save</button>
    </form>
  );
}

function DeliverySheet({ shop, saving, onSave }: { shop: Vendor; saving: boolean; onSave: (body: Record<string, unknown>) => void }) {
  const saved = deliverySettingsOf(shop);
  const [hasDelivery, setHasDelivery] = useState(saved.hasDelivery);
  const [maxKm, setMaxKm] = useState(saved.maxDeliveryKm);
  const [freeOn, setFreeOn] = useState(saved.freeDeliveryKm > 0);
  const [freeKm, setFreeKm] = useState(saved.freeDeliveryKm || 3);
  const [paidOn, setPaidOn] = useState(saved.isPaidDeliveryEnabled);
  const [baseFee, setBaseFee] = useState(saved.paidDeliveryBaseFee);
  const [perKm, setPerKm] = useState(saved.perKmCharge);
  function save(event: React.FormEvent) {
    event.preventDefault();
    onSave({
      has_delivery: hasDelivery,
      max_delivery_km: maxKm,
      free_delivery_km: freeOn ? Math.min(freeKm, maxKm) : 0,
      is_paid_delivery_enabled: paidOn,
      paid_delivery_base_fee: baseFee,
      per_km_charge: perKm,
    });
  }
  return (
    <form onSubmit={save} className="grid gap-3 rounded-3xl bg-white p-4 shadow-sm">
      <label className="flex items-center justify-between gap-3 text-sm font-bold">
        Home delivery
        <input type="checkbox" checked={hasDelivery} onChange={(event) => setHasDelivery(event.target.checked)} className="h-5 w-5" />
      </label>
      {hasDelivery ? (
        <>
          <label className="text-sm font-semibold">Max delivery distance
            <span className="ml-2 rounded-full bg-[#102a56] px-2 py-0.5 text-xs text-white">{maxKm} km</span>
            <input type="range" min={1} max={50} step={1} value={maxKm} onChange={(event) => setMaxKm(Number(event.target.value))} className="mt-2 w-full" />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm font-bold">
            Free delivery radius
            <input type="checkbox" checked={freeOn} onChange={(event) => setFreeOn(event.target.checked)} className="h-5 w-5" />
          </label>
          {freeOn ? (
            <label className="text-sm font-semibold">Free up to (km)
              <input type="number" min={0} max={maxKm} step={0.5} value={freeKm} onChange={(event) => setFreeKm(Number(event.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2" />
            </label>
          ) : <p className="text-xs text-slate-500">Free radius is off, so paid delivery can apply from the first kilometre.</p>}
          <label className="flex items-center justify-between gap-3 text-sm font-bold">
            Paid delivery beyond the free radius
            <input type="checkbox" checked={paidOn} onChange={(event) => setPaidOn(event.target.checked)} className="h-5 w-5" />
          </label>
          {paidOn ? (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm font-semibold">Base fee ₹
                <input type="number" min={0} step={1} value={baseFee} onChange={(event) => setBaseFee(Number(event.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2" />
              </label>
              <label className="text-sm font-semibold">₹ per km
                <input type="number" min={0} step={1} value={perKm} onChange={(event) => setPerKm(Number(event.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2" />
              </label>
            </div>
          ) : null}
        </>
      ) : <p className="text-sm text-slate-500">Customers can order for pickup. No delivery charge is added.</p>}
      <button disabled={saving} className="rounded-full bg-[#102a56] py-3 font-bold text-white">Save delivery</button>
    </form>
  );
}

function HoursSheet({ shop, saving, onSave }: { shop: Vendor; saving: boolean; onSave: (body: Record<string, unknown>) => void }) {
  const [rows, setRows] = useState(() => DAYS.map((day) => {
    const span = shop.hours?.[day.key];
    return { ...day, on: Boolean(span), open: span?.open || "09:00", close: span?.close || "21:00" };
  }));
  const [closed, setClosed] = useState(Boolean(shop.manuallyClosed));
  function save(e: React.FormEvent) {
    e.preventDefault();
    const hours = {} as OpeningHours;
    for (const row of rows) hours[row.key] = row.on ? { open: row.open, close: row.close } : null;
    onSave({ hours, manuallyClosed: closed });
  }
  return (
    <form onSubmit={save} className="grid gap-3 rounded-3xl bg-white p-4 shadow-sm">
      <button type="button" onClick={() => setClosed((value) => !value)} className={`rounded-2xl px-3 py-3 text-left text-sm font-bold ${closed ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900"}`}>
        {closed ? "On leave (closed today)" : "Open today"}
      </button>
      <p className="text-sm font-semibold">Weekly working days</p>
      <div className="flex flex-wrap gap-2">
        {rows.map((row) => (
          <button key={row.key} type="button" onClick={() => setRows((current) => current.map((item) => item.key === row.key ? { ...item, on: !item.on } : item))} className={`rounded-full px-3 py-1.5 text-sm font-bold ${row.on ? "bg-[#102a56] text-white" : "bg-slate-100 text-slate-500"}`}>{row.label}</button>
        ))}
      </div>
      {rows.filter((row) => row.on).map((row) => (
        <div key={row.key} className="grid grid-cols-[64px_1fr_1fr] items-center gap-2 text-sm">
          <span className="font-semibold">{row.label}</span>
          <input type="time" value={row.open} onChange={(e) => setRows((current) => current.map((item) => item.key === row.key ? { ...item, open: e.target.value } : item))} className="rounded-xl border border-blue-100 px-2 py-2" />
          <input type="time" value={row.close} onChange={(e) => setRows((current) => current.map((item) => item.key === row.key ? { ...item, close: e.target.value } : item))} className="rounded-xl border border-blue-100 px-2 py-2" />
        </div>
      ))}
      <button disabled={saving} className="rounded-full bg-[#102a56] py-3 font-bold text-white">Save</button>
    </form>
  );
}
