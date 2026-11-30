"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CategoryGlyph } from "@/components/Icons";
import { VerifiedTick } from "@/components/VerifiedTick";
import { isProVerified } from "@/lib/pro";
import { Stars } from "@/components/Stars";
import { useFavorites } from "@/hooks/useFavorites";
import { usePlace } from "@/hooks/usePlace";
import { offerIsLive } from "@/lib/catalog";
import { discountPercent } from "@/lib/geo";
import { bannerTarget } from "@/lib/remote-config";
import type { Banner, Category, FeatureFlags, Vendor } from "@/lib/types";

const RECENT_KEY = "chl_recent_searches";
const DEFAULT_FLAGS: FeatureFlags = {
  show_search_bar: true,
  show_offer_banner: true,
  show_nearby_businesses: true,
  show_special_deals: true,
  show_loyalty_section: true,
};

export default function HomePage() {
  const fav = useFavorites();
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [flags, setFlags] = useState<FeatureFlags>(DEFAULT_FLAGS);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [heroFailed, setHeroFailed] = useState(false);
  const [panel, setPanel] = useState<"closed" | "details" | "change">("closed");
  const [loading, setLoading] = useState(true);
  const [shopsLoading, setShopsLoading] = useState(true);
  const [error, setError] = useState("");
  const placeState = usePlace();
  const [points, setPoints] = useState<number | null>(null);
  const [noteCount, setNoteCount] = useState(0);
  const [slide, setSlide] = useState(0);
  const bannerRow = useRef<HTMLDivElement>(null);
  const [offerSlide, setOfferSlide] = useState(0);

  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"));
    } catch {
      setRecent([]);
    }
    fetch("/api/auth/me").then(async (r) => {
      if (!r.ok) return;
      const data = await r.json();
      if (data.role === "customer") setPoints(data.user?.points ?? 0);
    }).catch(() => undefined);
    fetch("/api/notifications").then(async (r) => {
      if (!r.ok) return;
      const data = await r.json();
      setNoteCount(Number(data.unreadCount) || 0);
      const latest = data.latestUnread;
      if (latest && typeof Notification !== "undefined" && Notification.permission === "granted" && sessionStorage.getItem("chl-push") !== latest.id) {
        try {
          new Notification(latest.title, { body: latest.details });
          sessionStorage.setItem("chl-push", latest.id);
        } catch { /* device alerts are optional */ }
      }
    }).catch(() => undefined);
    let stop = false;
    async function loadHome() {
      try {
        const d = await fetch("/api/home").then((r) => r.json());
        if (stop) return;
        setCategories(d.categories ?? []);
        setBanners(d.banners ?? []);
        if (d.features) setFlags({ ...DEFAULT_FLAGS, ...d.features });
      } catch {
        if (!stop) setError("Home content could not be loaded.");
      } finally {
        if (!stop) setLoading(false);
      }
    }
    void loadHome();
    const timer = setInterval(loadHome, 8000);
    const onFocus = () => { void loadHome(); };
    window.addEventListener("focus", onFocus);
    return () => {
      stop = true;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const detected = placeState.place;
  const fallbackCard = placeState.districts.find((item) => item.name === "Alappuzha");
  const needsFallback = !detected && placeState.status !== "detecting" && placeState.status !== "outside";
  const place = detected ?? (needsFallback && fallbackCard ? {
    latitude: fallbackCard.lat,
    longitude: fallbackCard.lng,
    district: "Alappuzha",
    locality: "Alappuzha",
    municipality: "Alappuzha",
    source: "manual" as const,
    updatedAt: "",
  } : null);

  useEffect(() => {
    if (!place) {
      setVendors([]);
      setShopsLoading(placeState.status === "detecting");
      return;
    }
    const params = new URLSearchParams({ lat: String(place.latitude), lng: String(place.longitude) });
    setShopsLoading(true);
    fetch(`/api/vendors?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setVendors(d.vendors ?? []))
      .catch(() => setError("Business listings could not be loaded."))
      .finally(() => setShopsLoading(false));
  }, [place?.latitude, place?.longitude, placeState.status]);

  const suggestions = q.trim()
    ? vendors.filter((v) => `${v.name} ${v.categoryName} ${v.area} ${v.district ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 5)
    : [];
  const categoryHits = q.trim()
    ? categories.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 4)
    : [];

  const deals = vendors.flatMap((v) =>
    v.categoryMode === "service" ? [] : v.products
      .filter((p) => offerIsLive(p))
      .map((p) => ({ vendor: v, product: p, percent: discountPercent(p.price, p.offerPrice) })),
  );

  const featured = useMemo(() => vendors.flatMap((vendor) =>
    vendor.offers
      .filter((offer) => offer.active !== false && (!offer.endsAt || Date.parse(offer.endsAt) >= Date.now()))
      .map((offer) => ({ vendor, offer })),
  ), [vendors]);

  useEffect(() => {
    if (banners.length < 2 || !flags.show_offer_banner) return;
    const timer = setInterval(() => setSlide((n) => (n + 1) % banners.length), 4500);
    return () => clearInterval(timer);
  }, [banners.length, flags.show_offer_banner]);

  useEffect(() => {
    const row = bannerRow.current;
    const card = row?.children[slide] as HTMLElement | undefined;
    if (!row || !card) return;
    row.scrollTo({ left: Math.max(0, card.offsetLeft - 12), behavior: "smooth" });
  }, [slide, banners.length]);

  useEffect(() => {
    if (featured.length < 2) return;
    const timer = setInterval(() => setOfferSlide((n) => (n + 1) % featured.length), 5200);
    return () => clearInterval(timer);
  }, [featured.length]);

  function remember(term: string) {
    const next = [term, ...recent.filter((item) => item !== term)].slice(0, 5);
    setRecent(next);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  }

  const districtCard = placeState.districts.find((item) => item.name === place?.district);
  const hero = heroFailed ? placeState.genericImage : districtCard?.image || placeState.genericImage;
  const distanceNote = place?.source === "gps"
    ? `Distances use your position in ${place.locality}.`
    : place
      ? `Distances use ${place.district} because location access is not active.`
      : "Nearby shops appear after your location is known.";
  const districtTitle = place?.district ?? (placeState.status === "detecting" ? "" : "");

  return (
    <div className="pb-3">
      <section className="relative h-[240px] overflow-hidden text-white">
        {hero ? <img src={hero} alt="" className="absolute inset-0 h-full w-full object-cover object-[center_42%]" onError={() => setHeroFailed(true)} /> : <div className="absolute inset-0 bg-sky-600" />}
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(5,32,74,0.38) 0%, rgba(5,32,74,0.08) 40%, rgba(245,248,252,0) 62%, #f5f8fc 100%)" }} />
        <header className="relative flex items-start justify-between px-3.5 pb-1 pt-3">
          <div className="min-w-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
            <p className="text-base font-extrabold leading-tight tracking-tight">Cherthala Hub</p>
            <p className="text-[10px] font-medium text-white/95">Discover Local. Live Better.</p>
          </div>
          <div className="flex gap-1.5">
            <Link href="/notifications" aria-label="Notifications" className="relative grid h-8 w-8 place-items-center rounded-full bg-white text-slate-800 shadow-md">
              <BellIcon className="h-4 w-4 text-slate-800" />
              {noteCount > 0 ? <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{noteCount > 9 ? "9+" : noteCount}</span> : null}
            </Link>
            <Link href="/account" aria-label="Profile" className="grid h-8 w-8 place-items-center rounded-full bg-white shadow-md">
              <UserIcon className="h-4 w-4 text-blue-700" />
            </Link>
          </div>
        </header>
        <div className="relative px-4 pt-1 drop-shadow-[0_2px_8px_rgba(0,30,70,0.35)]">
          <p className="text-[22px] leading-none text-white" style={{ fontFamily: "var(--font-script), cursive" }}>Welcome to</p>
          <h1 className="mt-0.5 flex items-end gap-1.5 text-[32px] leading-none text-white" style={{ fontFamily: "var(--font-script), cursive" }}>
            <span className="relative">
              {place?.district ?? districtTitle}
              <span className="absolute -bottom-1 left-1 right-2 h-1.5 rounded-full bg-yellow-300/90" />
            </span>
            <HeartIcon />
          </h1>
          <p className="mt-2 text-xs font-semibold text-white">Your Local Companion</p>
        </div>
      </section>

      {flags.show_search_bar ? <div className="relative z-10 -mt-6 px-3">
        <div className="flex h-12 items-center rounded-full bg-white pl-2.5 pr-1 shadow-[0_8px_22px_rgba(16,58,120,0.14)]">
          <SearchIcon />
          <input
            suppressHydrationWarning
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => setFocused(true)}
            placeholder="Search shops…"
            className="min-w-0 flex-1 bg-transparent px-1.5 text-xs outline-none placeholder:text-slate-400"
          />
          <span className="mx-1 h-5 w-px bg-slate-200" />
          <button type="button" onClick={() => placeState.locate(true)} className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#102a56] px-2.5 text-[11px] font-semibold text-white">
            <PinIcon />
            Near Me
          </button>
        </div>
        <p className="mt-1 flex items-center justify-between px-2 text-[11px] text-slate-500">
          <span>{distanceNote}</span>
          <button type="button" onClick={() => setPanel(panel === "closed" ? "details" : "closed")} className="font-semibold text-blue-700">Location</button>
        </p>
      </div> : (
        <div className="relative z-10 -mt-6 px-3">
          <p className="flex items-center justify-between rounded-2xl bg-white/90 px-3 py-2 text-[11px] text-slate-500">
            <span>{distanceNote}</span>
            <button type="button" onClick={() => setPanel(panel === "closed" ? "details" : "closed")} className="font-semibold text-blue-700">Location</button>
          </p>
        </div>
      )}

      {panel !== "closed" ? (
        <div className="mx-4 mt-3 rounded-3xl bg-white p-4 shadow-sm">
          <p className="text-sm font-semibold">{place ? `${place.locality}, ${place.district}` : "No district selected"}</p>
          <p className="mt-1 text-sm text-slate-500">{place ? `District: ${place.district}${place.municipality && place.municipality !== place.locality ? ` · ${place.municipality}` : ""}` : placeState.message || "Waiting for a location fix."}</p>
          <p className="mt-1 text-xs text-slate-400">Location permission: {placeState.permission}. Source: {place?.source === "manual" ? "Chosen district" : place ? "GPS" : "Not set"}.</p>
          {placeState.message ? <p className="mt-2 text-sm text-blue-800">{placeState.message}</p> : null}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => { setPanel("closed"); void placeState.locate(true); }} className="rounded-full bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Refresh location</button>
            <button type="button" onClick={() => setPanel("change")} className="rounded-full bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">Change location</button>
          </div>
          {panel === "change" ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {placeState.districts.map((item) => (
                <button key={item.name} type="button" onClick={() => { void placeState.chooseManual(item.name); setHeroFailed(false); setPanel("closed"); }} className="rounded-2xl bg-blue-50 px-3 py-2 text-left text-sm font-semibold text-blue-900">
                  {item.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {(focused && !q && recent.length > 0) || categoryHits.length > 0 || suggestions.length > 0 ? (
        <div className="mx-4 mt-3 space-y-2 rounded-3xl bg-white p-3 shadow-sm">
          {!q && recent.map((term) => (
            <button key={term} type="button" onClick={() => setQ(term)} className="block w-full rounded-2xl px-3 py-2 text-left text-sm hover:bg-blue-50">Recent · {term}</button>
          ))}
          {categoryHits.map((c) => (
            <Link key={c.id} href={`/category/${c.slug}`} onClick={() => remember(c.name)} className="block rounded-2xl px-3 py-2 text-sm hover:bg-blue-50">{c.name}</Link>
          ))}
          {suggestions.map((v) => (
            <Link key={v.id} href={`/shop/${v.id}`} onClick={() => remember(v.name)} className="block rounded-2xl px-3 py-2 text-sm hover:bg-blue-50">{v.name} · {v.categoryName} · {v.area}</Link>
          ))}
          {q ? <Link href={`/search?q=${encodeURIComponent(q)}`} onClick={() => remember(q)} className="block px-3 text-sm font-semibold text-blue-700">See all results</Link> : null}
        </div>
      ) : null}

      {error ? <p className="mx-4 mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

      {flags.show_loyalty_section ? (
        <p className="mx-4 mt-2 text-xs font-semibold text-blue-700">
          <Link href="/loyalty">{points == null ? "Sign in to see loyalty points" : `${points} loyalty points`}</Link>
        </p>
      ) : null}

      <section className="mt-2 px-2">
        {loading ? <div className="grid grid-cols-6 gap-1.5">{Array.from({ length: 12 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-slate-200" />)}</div> : (
          <div className="grid grid-cols-6 gap-1.5">
            {categories.map((cat) => (
              <TileLink key={cat.id} href={cat.slug === "freelancer" ? "/freelancers" : `/category/${cat.slug}`} label={shortName(cat.name)} slug={cat.slug} image={cat.image} icon={cat.icon} color={cat.color} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-5">
        <div className="flex items-end justify-between px-3">
          <h2 className="text-sm font-bold">Featured offers</h2>
          <Link href="/offers" className="text-xs font-semibold text-blue-700">View all</Link>
        </div>
        {shopsLoading ? <div className="mx-3 mt-2 h-36 animate-pulse rounded-[22px] bg-slate-200" /> : featured.length === 0 ? <p className="mx-3 mt-2 rounded-3xl bg-white p-4 text-sm text-slate-500">No active shop offers are listed right now.</p> : (
          <div className="mt-2">
            <div className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain px-3 pb-1" onScroll={(e) => {
              const width = e.currentTarget.clientWidth * 0.86;
              setOfferSlide(Math.round(e.currentTarget.scrollLeft / Math.max(width, 1)));
            }}>
              {featured.map(({ vendor, offer }) => (
                <article key={`${vendor.id}-${offer.id}`} className="relative flex h-[140px] w-[86%] shrink-0 snap-start overflow-hidden rounded-[22px] bg-gradient-to-r from-[#071a4a] via-[#0b3f8a] to-[#1d6fe0] p-3 text-white shadow-lg">
                  <div className="relative z-10 max-w-[68%]">
                    <p className="inline-flex items-center gap-1 rounded-full bg-yellow-400 px-2 py-0.5 text-[10px] font-bold text-slate-900">
                      {isProVerified(vendor) ? <><CheckIcon /> Verified offer</> : "Shop offer"}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-sm font-extrabold leading-tight">{offer.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-yellow-300">{offer.detail}</p>
                    <p className="mt-0.5 line-clamp-1 text-[10px] text-white/75">{vendor.name}{offer.endsAt ? ` · until ${offer.endsAt.slice(0, 10)}` : ""}</p>
                    <Link href={`/shop/${vendor.id}`} className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-yellow-400 px-2.5 py-1 text-[11px] font-bold text-slate-900">Grab Now <span aria-hidden>→</span></Link>
                  </div>
                  <CartArt />
                </article>
              ))}
            </div>
            <Dots count={featured.length} index={offerSlide} />
          </div>
        )}
      </section>

      {flags.show_nearby_businesses ? <section className="mt-5">
        <div className="flex items-center justify-between px-3">
          <h2 className="flex items-center gap-1 text-sm font-bold"><PinIcon className="h-4 w-4 text-blue-600" /> Nearby Businesses</h2>
          <Link href="/search" className="text-xs font-semibold text-blue-700">View All →</Link>
        </div>
        <p className="px-3 text-[10px] text-slate-500">{place?.source === "gps" ? `Sorted from ${place.locality}` : place ? `Sorted from ${place.district}` : "Waiting for your location"}</p>
        {shopsLoading ? <div className="mx-3 mt-2 h-40 animate-pulse rounded-[22px] bg-slate-200" /> : !place ? <p className="mx-3 mt-2 rounded-3xl bg-white p-4 text-sm text-slate-500">{placeState.message || "Allow location access to see shops around you."}</p> : vendors.length === 0 ? <p className="mx-3 mt-2 rounded-3xl bg-white p-4 text-sm text-slate-500">No approved businesses yet.</p> : (
          <div className="no-scrollbar mt-2 flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain px-3 pb-1">
            {vendors.slice(0, 8).map((vendor) => (
              <article key={vendor.id} className="w-[164px] shrink-0 snap-start overflow-hidden rounded-[18px] bg-white shadow-[0_8px_18px_rgba(18,55,110,0.08)]">
                <div className="relative h-[72px] bg-slate-200 bg-cover bg-center" style={{ backgroundImage: `url(${vendor.gallery[0] ?? ""})` }}>
                  {vendor.openNow === true ? <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white"><BoltIcon /> Open Now</span> : vendor.openNow === false ? <span className="absolute right-2 top-2 rounded-full bg-slate-700/80 px-2 py-0.5 text-[10px] font-bold text-white">Closed</span> : null}
                  <button type="button" onClick={() => fav.toggle(vendor.id)} className={`absolute left-2 top-2 text-sm ${fav.has(vendor.id) ? "text-rose-500" : "text-white"}`} aria-label="Favourite">♥</button>
                </div>
                <div className="p-2.5">
                  <p className="flex items-center gap-1 text-[11px] text-slate-500"><CategoryGlyph icon={iconFor(vendor.category)} color="#0B63CE" compact /> {vendor.categoryName}</p>
                  <p className="mt-1 flex items-center gap-1 text-sm font-bold leading-tight"><span className="line-clamp-2">{vendor.name}</span>{isProVerified(vendor) ? <VerifiedTick /> : null}</p>
                  <p className="mt-1 flex items-center gap-1 text-[11px]"><Stars value={vendor.ratingAvg} size={11} /><span className="font-bold">{vendor.ratingAvg || 0}</span><span className="text-slate-400">({vendor.ratingCount})</span></p>
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-[11px] text-slate-500">{vendor.distanceKm} km</p>
                    <Link href={`/shop/${vendor.id}`} aria-label={`View ${vendor.name}`} className="grid h-8 w-8 place-items-center rounded-full bg-blue-600 text-sm font-bold text-white">→</Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section> : null}

      {flags.show_special_deals ? <section className="mt-5 px-3">
        {shopsLoading ? <div className="h-24 animate-pulse rounded-[22px] bg-slate-200" /> : deals.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm text-slate-500">No priced offers are listed by approved shops right now.</p> : (
          <div className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain pb-1">
            {deals.slice(0, 6).map(({ vendor, product, percent }) => (
              <Link key={`${vendor.id}-${product.id}`} href={`/shop/${vendor.id}`} className="flex h-[96px] w-[92%] shrink-0 snap-start items-stretch overflow-hidden rounded-[20px] bg-white shadow-[0_8px_18px_rgba(18,55,110,0.08)]">
                <div className="flex w-[34%] flex-col justify-center bg-gradient-to-br from-amber-200 via-yellow-300 to-orange-200 p-2 text-slate-900">
                  <span className="inline-block w-fit rounded-md bg-red-500 px-1.5 py-0.5 text-[9px] font-bold uppercase leading-tight text-white">Today&apos;s Special Deals</span>
                  <p className="mt-1 text-xs font-extrabold leading-tight">Don&apos;t Miss Out!</p>
                </div>
                <div className="w-16 shrink-0 bg-slate-200 bg-cover bg-center" style={{ backgroundImage: `url(${product.image || vendor.gallery[0] || ""})` }} />
                <div className="flex min-w-0 flex-1 items-center gap-1.5 p-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{product.name}</p>
                    <p className="mt-0.5 text-base font-black leading-none text-red-600">₹{product.offerPrice} <span className="text-[10px] font-medium text-slate-400 line-through">₹{product.price}</span></p>
                    {percent != null ? <span className="mt-1 inline-block rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">{percent}% less</span> : null}
                  </div>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-600 text-sm font-bold text-white">→</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section> : null}

      {flags.show_offer_banner && banners.length > 0 ? (
        <section className="mt-5">
          <div className="px-3">
            <h2 className="text-sm font-bold">Offers</h2>
          </div>
          <div ref={bannerRow} className="no-scrollbar mt-2 flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain px-3 pb-1">
            {banners.map((banner) => {
              const target = bannerTarget(banner);
              const card = (
                <article className="flex h-[140px] w-[86%] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-[22px] bg-slate-900 bg-cover bg-center p-3 text-white shadow-lg" style={{ backgroundImage: `linear-gradient(180deg, rgba(8,30,70,.15), rgba(8,24,58,.82)), url(${banner.image})` }}>
                  <p className="line-clamp-2 text-sm font-extrabold leading-tight">{banner.title}</p>
                  <p className="line-clamp-1 text-[11px] text-white/85">{banner.subtitle}</p>
                </article>
              );
              if (!target) return <div key={banner.id}>{card}</div>;
              if (target.kind === "whatsapp") return <a key={banner.id} href={target.href} target="_blank" rel="noopener noreferrer">{card}</a>;
              return <Link key={banner.id} href={target.href}>{card}</Link>;
            })}
          </div>
          <Dots count={banners.length} index={slide} onPick={setSlide} />
        </section>
      ) : null}
    </div>
  );
}

function shortName(name: string) {
  if (name === "Supermarkets") return "Super Market";
  if (name === "Automobile Services" || name === "Automobiles") return "Auto\u00ADmobiles";
  if (name === "General Services") return "Services";
  if (name === "Blood Donors") return "Blood Donors";
  if (name === "Restaurants") return "Restau\u00ADrants";
  if (name === "Pharmacies") return "Pharma\u00Adcies";
  return name.replace(" Shops", "");
}

function iconFor(slug: string) {
  const map: Record<string, string> = {
    supermarkets: "cart", hospitals: "hospital", "blood-donors": "heart", restaurants: "utensils", shops: "bag",
    pharmacies: "pill", hotels: "bed", automobiles: "car", services: "wrench", wellness: "leaf",
  };
  return map[slug] ?? "bag";
}

const TILE_FACE: Record<string, { tint: string; mark: string }> = {
  supermarkets: { tint: "#e8f4ff", mark: "cart" },
  hospitals: { tint: "#ffe8ea", mark: "hospital" },
  "blood-donors": { tint: "#ffe4e8", mark: "drop" },
  restaurants: { tint: "#fff4dc", mark: "meal" },
  shops: { tint: "#ffe8ee", mark: "bag" },
  offers: { tint: "#fff0dc", mark: "tag" },
  pharmacies: { tint: "#e7fff3", mark: "pill" },
  hotels: { tint: "#e8f0ff", mark: "bed" },
  automobiles: { tint: "#e7eeff", mark: "car" },
  services: { tint: "#e6fbff", mark: "wrench" },
  wellness: { tint: "#ffe6f4", mark: "leaf" },
  freelancer: { tint: "#e6fbff", mark: "worker" },
  more: { tint: "#e8eeff", mark: "grid" },
};

function TileLink({ href, label, slug, image, icon, color }: { href: string; label: string; slug: string; image?: string; icon?: string; color?: string }) {
  const face = TILE_FACE[slug];
  return (
    <Link href={href} className="cat-tile flex min-w-0 flex-col items-center gap-1 active:translate-y-px">
      <span className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-2xl border border-white shadow-[0_6px_12px_rgba(20,50,100,0.12)]" style={{ background: `linear-gradient(180deg, #ffffff 0%, ${face?.tint ?? "#eef4ff"} 100%)` }}>
        {image ? <img src={image} alt="" className="h-7 w-7 rounded-md object-cover" /> : face ? <DimensionalIcon name={face.mark} /> : <CategoryGlyph icon={icon || "bag"} color={color || "#0B63CE"} compact />}
      </span>
      <span className="cat-label line-clamp-2 w-full text-center font-semibold text-slate-700">{label}</span>
    </Link>
  );
}

function DimensionalIcon({ name }: { name: string }) {
  const common = "relative h-[30px] w-[30px] drop-shadow-[0_2px_2px_rgba(20,40,80,0.28)]";
  const gid = `cat-${name}`;
  if (name === "cart") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7ecbff" /><stop offset="1" stopColor="#1565ff" /></linearGradient></defs><path d="M7 9h3.2l1.8 11h11.4l2.2-7.4H13" fill="none" stroke={`url(#${gid})`} strokeWidth="2.6" strokeLinecap="round" /><circle cx="14.5" cy="24" r="2" fill="#0b4fd4" /><circle cx="22.5" cy="24" r="2" fill="#38bdf8" /><path d="M11 9 9.2 5" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" /></svg>;
  if (name === "hospital") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dbeafe" /></linearGradient></defs><rect x="6" y="5" width="20" height="22" rx="4" fill={`url(#${gid})`} stroke="#3b82f6" strokeWidth="1.4" /><rect x="14" y="9" width="4" height="14" rx="1" fill="#ef233c" /><rect x="9" y="14" width="14" height="4" rx="1" fill="#ef233c" /><path d="M9 8h4" stroke="#60a5fa" strokeWidth="1.4" strokeLinecap="round" /></svg>;
  if (name === "drop") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff8fa3" /><stop offset="0.45" stopColor="#e11d48" /><stop offset="1" stopColor="#9f1239" /></linearGradient></defs><path d="M16 4s9 9 9 14.2A9 9 0 1 1 7 18.2C7 13 16 4 16 4z" fill={`url(#${gid})`} /><ellipse cx="12.5" cy="14" rx="2.2" ry="3.2" fill="#fff" opacity="0.85" /></svg>;
  if (name === "meal") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe566" /><stop offset="1" stopColor="#f59e0b" /></linearGradient></defs><path d="M9 14.5h14a6.5 6.5 0 0 1-6.5 6.5h-1A6.5 6.5 0 0 1 9 14.5z" fill={`url(#${gid})`} /><path d="M10 14.5c.4-5 2.2-8 6-8s5.6 3 6 8" fill="none" stroke="#fbbf24" strokeWidth="2" /><circle cx="16" cy="9" r="1.3" fill="#fff3bf" /></svg>;
  if (name === "bag") return <svg className={common} viewBox="0 0 32 32"><path d="M8 13h16v11a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V13z" fill="#1d4ed8" /><path d="M8 13h5v11H10a2 2 0 0 1-2-2V13z" fill="#fb7185" /><path d="M13 13h5v11h-5z" fill="#2563eb" /><path d="M18 13h6v9a2 2 0 0 1-2 2h-4V13z" fill="#fb7185" /><path d="M12 13a4 4 0 0 1 8 0" fill="none" stroke="#fbbf24" strokeWidth="2" /></svg>;
  if (name === "tag") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd60a" /><stop offset="1" stopColor="#ff7a00" /></linearGradient></defs><path d="M5 15.2 15.2 5H27v11.8L15.2 28.6 5 18.4v-3.2z" fill={`url(#${gid})`} /><circle cx="21.5" cy="11" r="2" fill="#fff" /><path d="M8 16.5 15 9" stroke="#fff7d6" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" /></svg>;
  if (name === "pill") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5dffb1" /><stop offset="1" stopColor="#059669" /></linearGradient></defs><rect x="13" y="4" width="6" height="24" rx="3" fill={`url(#${gid})`} /><rect x="4" y="13" width="24" height="6" rx="3" fill={`url(#${gid})`} /><path d="M16 8v5M16 19v5M8 16h5M19 16h5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></svg>;
  if (name === "bed") return <svg className={common} viewBox="0 0 32 32"><path d="M5 20V12h8.5A5.5 5.5 0 0 1 19 17.5V20H5z" fill="#2563eb" /><path d="M5 20h22v4H5z" fill="#f5c542" /><path d="M19 15h8v5h-8z" fill="#60a5fa" /><circle cx="10" cy="15" r="1.6" fill="#fff" /></svg>;
  if (name === "car") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#93c5fd" /><stop offset="0.4" stopColor="#2563eb" /><stop offset="1" stopColor="#1e3a8a" /></linearGradient></defs><path d="M6 19 9.2 12h13.6L26 19v5H6v-5z" fill={`url(#${gid})`} /><path d="M11 12.5 12.4 16h7.2l1.4-3.5H11z" fill="#e0f2fe" opacity="0.9" /><circle cx="11" cy="24" r="2.2" fill="#0f172a" /><circle cx="21" cy="24" r="2.2" fill="#0f172a" /><circle cx="11" cy="24" r="0.8" fill="#cbd5e1" /><circle cx="21" cy="24" r="0.8" fill="#cbd5e1" /></svg>;
  if (name === "wrench") return <svg className={common} viewBox="0 0 32 32"><path d="M20.5 6.5a5 5 0 0 0-6.4 6.4L8 19l4.2 4.2 6.1-6.1a5 5 0 0 0 6.4-6.4l-3.2 3.2-3.2-3.2 2.2-4.2z" fill="#0284c7" /><path d="M9 22.5 12 20" stroke="#14b8a6" strokeWidth="2.4" strokeLinecap="round" /><path d="M23 8.5c1.4.4 2.4 1.4 2.8 2.6" stroke="#67e8f9" strokeWidth="1.5" strokeLinecap="round" /></svg>;
  if (name === "leaf") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff8ad4" /><stop offset="0.5" stopColor="#e11d8a" /><stop offset="1" stopColor="#fb7185" /></linearGradient></defs><path d="M16 26c-1-7 1-12 6-16-1 6-1 10 0 14-5 1-6 2-6 2z" fill={`url(#${gid})`} /><path d="M16 26c1-7-1-12-6-16 1 6 1 10 0 14 5 1 6 2 6 2z" fill="#ff4fa3" /><path d="M16 26V12" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity="0.8" /><circle cx="16" cy="11" r="1.5" fill="#ffe4f3" /></svg>;
  if (name === "worker") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#67e8f9" /><stop offset="1" stopColor="#0284c7" /></linearGradient></defs><circle cx="13" cy="8" r="3.2" fill={`url(#${gid})`} /><path d="M7.5 18.5c.8-3.2 3-4.8 5.5-4.8s4.7 1.6 5.5 4.8" fill="#0369a1" /><path d="M18 14.5 22 11l2.2 2.2-2.4 2.4 2.6 2.6-1.8 1.8-2.6-2.6-1.6 1.6" fill="#14b8a6" /><path d="M20.2 12.2 22.4 10" stroke="#e0f2fe" strokeWidth="1.2" strokeLinecap="round" /></svg>;
  return <svg className={common} viewBox="0 0 32 32"><circle cx="11" cy="11" r="3.2" fill="#2563eb" /><circle cx="21" cy="11" r="3.2" fill="#38bdf8" /><circle cx="11" cy="21" r="3.2" fill="#38bdf8" /><circle cx="21" cy="21" r="3.2" fill="#1d4ed8" /></svg>;
}

function Dots({ count, index, onPick }: { count: number; index: number; onPick?: (n: number) => void }) {
  if (count < 2) return null;
  return (
    <div className="mt-2 flex justify-center gap-1.5">
      {Array.from({ length: count }).map((_, i) => (
        <button key={i} type="button" aria-label={`Slide ${i + 1}`} onClick={() => onPick?.(i)} className={`h-1.5 rounded-full ${i === index ? "w-5 bg-blue-600" : "w-1.5 bg-slate-300"}`} />
      ))}
    </div>
  );
}

function PinIcon({ className = "h-5 w-5" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z" /></svg>;
}
function HeartIcon() {
  return <svg className="mb-0.5 h-5 w-5 text-yellow-300" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" /></svg>;
}
function CheckIcon() {
  return <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="m5 12 5 5L20 7" /></svg>;
}
function BoltIcon() {
  return <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h7l-1 8 10-14h-7l0-6z" /></svg>;
}
function CartArt() {
  return (
    <svg className="pointer-events-none absolute -bottom-3 -right-1 h-24 w-24 text-white/90" viewBox="0 0 120 120" fill="none">
      <circle cx="78" cy="34" r="16" fill="#60a5fa" />
      <path d="M28 38h14l8 36h40l8-24H48" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      <circle cx="58" cy="86" r="6" fill="currentColor" />
      <circle cx="84" cy="86" r="6" fill="currentColor" />
      <path d="M70 28c8 8 18 10 26 6" stroke="#fde047" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
function SearchIcon() {
  return <svg className="h-5 w-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
}
function BellIcon({ className = "h-5 w-5" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 16V10a6 6 0 1 1 12 0v6l1.5 2H4.5z" /><path d="M10 19a2 2 0 0 0 4 0" /></svg>;
}
function UserIcon({ className = "h-5 w-5" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="3" /><path d="M5 19c1.4-3 3.8-4.5 7-4.5s5.6 1.5 7 4.5" /></svg>;
}
