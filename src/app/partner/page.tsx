"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PhotoPaywall } from "@/components/PhotoPaywall";
import { ProductForm } from "@/components/ProductForm";
import { VerifiedTick } from "@/components/VerifiedTick";
import { isProVerified } from "@/lib/pro";
import type { CategoryMode, OpeningHours, Product, Vendor } from "@/lib/types";

type Sheet = "profile" | "contact" | "hours" | "catalog" | "offers" | null;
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
  const [media, setMedia] = useState({ paymentQrUrl: "", paymentNote: "" });
  const [paywall, setPaywall] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [saving, setSaving] = useState(false);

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
    setMedia({ paymentQrUrl: data.media?.paymentQrUrl ?? "", paymentNote: data.media?.paymentNote ?? "" });
  }

  useEffect(() => {
    load();
  }, []);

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
      setPaywall(true);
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
      setPaywall(true);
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

  async function addGalleryPhoto(file: File) {
    if (!shop) return;
    if (shop.gallery.length >= photoLimit) {
      setPaywall(true);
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

  async function submitUpgrade(screenshot: string, quota: number) {
    if (!shop) return;
    const res = await fetch("/api/photo-upgrades", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target_type: "vendor", target_id: shop.id, screenshot_url: screenshot, kind: mode === "product" ? "products" : "photos", requested_quota: quota }) });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "Could not send the screenshot");
    else setOk("Payment screenshot sent. The higher limit unlocks after a Super Admin approves it.");
    setPaywall(false);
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

  if (!shop) return <p className="p-8 text-sm text-slate-500">Loading your shop…</p>;

  const pro = isProVerified(shop);
  const categoryLabel = shop.categoryName || shop.category;
  const catalogLabel = mode === "service" ? "Work Photos" : "Product Catalog";
  const catalogStatus = mode === "service" ? `${shop.gallery.length}/${photoLimit} photos` : `${usage.used}/${usage.limit} products`;
  const leaveLabel = shop.manuallyClosed ? "On leave today" : "Open for business";

  return (
    <div className="min-h-dvh bg-[#e7eef8] text-slate-900">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#f5f8fc] shadow-[0_18px_50px_rgba(16,52,110,0.12)]">
        <header className="relative overflow-hidden bg-gradient-to-br from-[#071a4a] via-[#0b3f8a] to-[#1d6fe0] px-4 pb-5 pt-5 text-white">
          <div className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10" />
          <div className="absolute bottom-0 left-8 h-16 w-16 rounded-full bg-yellow-300/20" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-[0.14em] text-yellow-300">PARTNER</p>
              <h1 className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold leading-tight">{shop.name}{pro ? <VerifiedTick /> : null}</h1>
              <p className="mt-2 inline-flex rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">{categoryLabel}</p>
            </div>
            <button type="button" onClick={() => void logout()} className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">Logout</button>
          </div>
          {pro ? (
            <p className="relative mt-3 inline-flex items-center gap-1 rounded-full bg-yellow-300 px-3 py-1 text-xs font-bold text-slate-900">Pro verified</p>
          ) : (
            <button type="button" onClick={() => setPaywall(true)} className="relative mt-3 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#102a56]">Upgrade to Pro</button>
          )}
        </header>

        <div className="flex-1 px-3 pb-24 pt-4">
          {error ? <p className="mb-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          {ok ? <p className="mb-3 rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{ok}</p> : null}
          <div className="grid grid-cols-2 gap-3">
            <Tile icon="🏪" tint="from-sky-400 to-blue-600" title="Shop Name & Details" status={shop.area || "Add address"} onClick={() => setSheet("profile")} />
            <Tile icon="📞" tint="from-emerald-400 to-teal-600" title="Phone & WhatsApp" status={shop.phone || shop.whatsapp || "Add a number"} onClick={() => setSheet("contact")} />
            <Tile icon="🕒" tint="from-amber-300 to-orange-500" title="Timings & Leave Days" status={leaveLabel} onClick={() => setSheet("hours")} />
            <Tile icon={mode === "service" ? "📷" : "🛒"} tint="from-violet-400 to-fuchsia-600" title={catalogLabel} status={catalogStatus} onClick={() => { setEditing(null); setSheet("catalog"); }} />
            <Tile icon="🎁" tint="from-rose-400 to-red-500" title="Shop Offers" status={`${shop.offers.length} live`} onClick={() => setSheet("offers")} />
          </div>
        </div>

        <div className="sticky bottom-0 z-20 border-t border-blue-100 bg-white/95 p-3 backdrop-blur">
          <Link href={`/shop/${shop.id}?preview=1`} className="block rounded-full bg-[#102a56] py-3.5 text-center text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(16,42,86,0.28)]">View My Page</Link>
        </div>
      </div>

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
              {sheet === "catalog" && mode === "service" ? (
                <section className="rounded-3xl bg-white p-4 shadow-sm">
                  <h2 className="font-bold">Work photos ({shop.gallery.length}/{photoLimit})</h2>
                  <div className="mt-2 flex gap-2 overflow-x-auto">
                    {shop.gallery.map((photo, index) => <img key={`${index}-${photo.slice(0, 24)}`} src={photo} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />)}
                  </div>
                  <label className="mt-3 block text-sm font-semibold">Add a photo
                    <input type="file" accept="image/*" className="mt-1 block text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void addGalleryPhoto(file); e.currentTarget.value = ""; }} />
                  </label>
                  {shop.gallery.length >= photoLimit ? <button type="button" onClick={() => setPaywall(true)} className="mt-3 rounded-full bg-[#102a56] px-4 py-2 text-sm font-semibold text-white">Make a Pro Variant</button> : null}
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
                  {usage.used >= usage.limit ? <button type="button" onClick={() => setPaywall(true)} className="text-sm font-semibold text-blue-700">Make a Pro Variant</button> : null}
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
                      <span>{offer.title} {offer.endsAt ? `until ${offer.endsAt.slice(0, 10)}` : ""}</span>
                      <button type="button" onClick={() => toggleOffer(offer.id, offer.active === false)} className="font-semibold text-blue-700">{offer.active === false ? "Activate" : "Deactivate"}</button>
                    </div>
                  ))}
                </form>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <PhotoPaywall open={paywall} kind={mode === "product" ? "products" : "photos"} tiers={mode === "product" ? productTiers : [proPhotoLimit]} qr={media.paymentQrUrl} note={media.paymentNote} onClose={() => setPaywall(false)} onSubmit={(shot, quota) => { void submitUpgrade(shot, quota); }} />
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
