"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CategoryGlyph } from "@/components/Icons";
import { CategoryTile } from "@/components/CategoryTile";
import { AutoScroller } from "@/components/AutoScroller";
import { LoadError } from "@/components/LoadError";
import { useFestivalTheme } from "@/components/FestivalTheme";
import { useLocale } from "@/components/LocaleProvider";
import { useAppName } from "@/components/BrandingProvider";
import { fetchJson } from "@/lib/client-fetch";
import { VerifiedTick } from "@/components/VerifiedTick";
import { hasVerifiedBadge, isProVerified } from "@/lib/pro";
import { Stars } from "@/components/Stars";
import { useFavorites } from "@/hooks/useFavorites";
import { usePlace } from "@/hooks/usePlace";
import { categoryPath, offerIsLive } from "@/lib/catalog";
import { discountPercent } from "@/lib/geo";
import { recordView } from "@/lib/client-visit";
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
  const { lang, t } = useLocale();
  const appName = useAppName();
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [flags, setFlags] = useState<FeatureFlags>(DEFAULT_FLAGS);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const festival = useFestivalTheme();
  const [heroFailed, setHeroFailed] = useState(false);
  const [festivalHeroFailed, setFestivalHeroFailed] = useState(false);
  useEffect(() => { setFestivalHeroFailed(false); }, [festival.heroImage]);
  const [panel, setPanel] = useState<"closed" | "details" | "change">("closed");
  const [loading, setLoading] = useState(true);
  const [shopsLoading, setShopsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const placeState = usePlace();
  const [signedIn, setSignedIn] = useState(false);
  const [noteCount, setNoteCount] = useState(0);
  const offerRow = useRef<HTMLDivElement>(null);
  const offerLock = useRef(false);
  const offerDriver = useRef<"auto" | "user">("auto");
  const touchingOffers = useRef(false);
  const [offerSlide, setOfferSlide] = useState(0);
  const [offerPaused, setOfferPaused] = useState(false);
  const offerResume = useRef<number | null>(null);

  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"));
    } catch {
      setRecent([]);
    }
    let stop = false;
    void fetchJson<{ role?: string }>("/api/auth/me", {}).then(({ ok, data }) => {
      if (!stop) setSignedIn(ok && data.role === "customer");
    });
    void fetchJson<{ unreadCount?: number; latestUnread?: { id: string; title: string; details: string } | null }>("/api/notifications", {}).then(({ ok, data }) => {
      if (stop || !ok) return;
      setNoteCount(Number(data.unreadCount) || 0);
      const latest = data.latestUnread;
      if (latest && typeof Notification !== "undefined" && Notification.permission === "granted" && sessionStorage.getItem("chl-push") !== latest.id) {
        try {
          new Notification(latest.title, { body: latest.details });
          sessionStorage.setItem("chl-push", latest.id);
        } catch { /* device alerts are optional */ }
      }
    });
    void fetchJson<{ categories?: Category[]; banners?: Banner[]; features?: FeatureFlags }>("/api/home", {}).then(({ ok, data }) => {
      if (stop) return;
      setCategories(data.categories ?? []);
      if (data.features) setFlags({ ...DEFAULT_FLAGS, ...data.features });
      if (!ok) setError("Home content could not be loaded.");
      setLoading(false);
    });
    return () => {
      stop = true;
    };
  }, [reloadTick]);

  const place = placeState.place;

  const placeKey = place ? `${place.district}|${place.latitude},${place.longitude}` : "";
  useEffect(() => {
    if (place) return;
    if (placeState.status === "denied" || placeState.status === "unavailable" || placeState.status === "failed") setPanel("change");
  }, [place, placeState.status]);
  useEffect(() => {
    if (!placeKey || !place) {
      setVendors([]);
      setBanners([]);
      setShopsLoading(placeState.status === "detecting");
      return;
    }
    const district = place.district;
    const lat = place.latitude;
    const lng = place.longitude;
    let stop = false;
    setVendors([]);
    setBanners([]);
    setOfferSlide(0);
    setShopsLoading(true);
    void fetchJson<{ vendors?: Vendor[] }>(`/api/vendors?district=${encodeURIComponent(district)}&lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}&limit=18`, { vendors: [] }).then(({ ok, data }) => {
      if (stop) return;
      setVendors(data.vendors ?? []);
      if (!ok) setError("Business listings could not be loaded.");
      setShopsLoading(false);
    });
    void fetchJson<{ banners?: Banner[] }>(`/api/banners?district=${encodeURIComponent(district)}`, { banners: [] }).then(({ data }) => {
      if (!stop) setBanners(data.banners ?? []);
    });
    return () => {
      stop = true;
    };
  }, [placeKey, place, placeState.status, reloadTick]);

  const suggestions = q.trim()
    ? vendors.filter((v) => `${v.name} ${v.categoryName} ${v.area} ${v.district ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 5)
    : [];
  const categoryHits = q.trim()
    ? categories.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 4)
    : [];

  const deals = vendors.flatMap((v) =>
    v.categoryMode === "service" ? [] : (v.products ?? [])
      .filter((p) => offerIsLive(p))
      .map((p) => ({ vendor: v, product: p, percent: discountPercent(p.price, p.offerPrice) })),
  );

  const featured = useMemo(() => vendors.flatMap((vendor) =>
    (vendor.offers ?? [])
      .filter((offer) => {
        const live = offer.active !== false && (!offer.endsAt || Date.parse(offer.endsAt) >= Date.now());
        if (!live) return false;
        if (offer.frontScreen === true) {
          const until = vendor.entitlements?.offers?.expiresAt;
          return !!until && Date.parse(until) >= Date.now();
        }
        return offer.frontScreen == null;
      })
      .map((offer) => ({ vendor, offer })),
  ), [vendors]);

  useEffect(() => {
    if (featured.length < 2 || offerPaused) return;
    const timer = setInterval(() => {
      offerDriver.current = "auto";
      setOfferSlide((n) => (n + 1) % featured.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [featured.length, offerPaused]);

  useEffect(() => {
    const row = offerRow.current;
    const card = row?.children[offerSlide] as HTMLElement | undefined;
    if (!row || !card) return;
    if (offerDriver.current === "user") {
      offerDriver.current = "auto";
      return;
    }
    offerLock.current = true;
    row.scrollTo({ left: Math.max(0, card.offsetLeft - 12), behavior: "smooth" });
    const unlock = () => { offerLock.current = false; };
    row.addEventListener("scrollend", unlock, { once: true });
    const backup = window.setTimeout(unlock, 900);
    return () => {
      row.removeEventListener("scrollend", unlock);
      window.clearTimeout(backup);
    };
  }, [offerSlide, featured.length]);

  function holdOffers() {
    touchingOffers.current = true;
    setOfferPaused(true);
    if (offerResume.current) window.clearTimeout(offerResume.current);
  }

  function releaseOffers() {
    touchingOffers.current = false;
    if (offerResume.current) window.clearTimeout(offerResume.current);
    offerResume.current = window.setTimeout(() => setOfferPaused(false), 2500);
  }

  function retryHome() {
    setError("");
    setLoading(true);
    setReloadTick((n) => n + 1);
  }

  function remember(term: string) {
    const next = [term, ...recent.filter((item) => item !== term)].slice(0, 5);
    setRecent(next);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  }

  const districtCard = placeState.districts.find((item) => item.name === place?.district);
  const districtHero = heroFailed ? placeState.genericImage : districtCard?.image || placeState.genericImage;
  const festivalHero = festival.heroImage && !festivalHeroFailed ? festival.heroImage : "";
  const hero = festivalHero || districtHero;
  const locationLine = place
    ? `${t("location")}: ${place.locality}, ${place.district}`
    : placeState.status === "detecting"
      ? "Finding your district…"
      : "Choose a district";

  return (
    <div className="pb-3">
      <section className="relative h-[240px] overflow-hidden text-white">
        {hero ? <img src={hero} alt="" className="absolute inset-0 h-full w-full object-cover object-[center_42%]" onError={() => { if (festivalHero) setFestivalHeroFailed(true); else setHeroFailed(true); }} /> : <div className="absolute inset-0 bg-sky-600" />}
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(5,32,74,0.38) 0%, rgba(5,32,74,0.08) 40%, rgba(245,248,252,0) 62%, #f5f8fc 100%)" }} />
        <header className="relative flex items-start justify-between px-3.5 pb-1 pt-3">
          <div className="min-w-0 flex-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
            <p className="text-base font-extrabold leading-tight tracking-tight">{appName}</p>
            <p className="truncate text-[10px] font-medium text-white/95">{t("tagline")}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link href="/notifications" aria-label="Notifications" className="relative grid h-8 w-8 place-items-center rounded-full bg-white text-slate-800 shadow-md">
              <BellIcon className="h-4 w-4 text-slate-800" />
              {noteCount > 0 ? <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{noteCount > 9 ? "9+" : noteCount}</span> : null}
            </Link>
            {signedIn ? null : (
              <Link href="/login" className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#102a56] shadow-md">{t("signIn")}</Link>
            )}
          </div>
        </header>
        <div className="relative px-4 pt-1 drop-shadow-[0_2px_8px_rgba(0,30,70,0.35)]">
          <p className="text-[22px] leading-none text-white" style={{ fontFamily: "var(--font-script), cursive" }}>{t("welcomeTo")}</p>
          <h1 className="mt-0.5 flex items-end gap-1.5 text-[32px] leading-none text-white" style={{ fontFamily: "var(--font-script), cursive" }}>
            <span className="relative">
              {place?.district || (placeState.status === "detecting" ? "…" : "")}
              <span className="absolute -bottom-1 left-1 right-2 h-1.5 rounded-full bg-yellow-300/90" />
            </span>
            <HeartIcon />
          </h1>
          <p className="mt-2 text-xs font-semibold text-white">{t("companion")}</p>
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
            placeholder={t("searchShops")}
            className="min-w-0 flex-1 bg-transparent px-1.5 text-xs outline-none placeholder:text-slate-400"
          />
          <span className="mx-1 h-5 w-px bg-slate-200" />
          <button type="button" suppressHydrationWarning onClick={() => placeState.locate(true)} className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#102a56] px-2.5 text-[11px] font-semibold text-white">
            <PinIcon />
            {t("nearMe")}
          </button>
        </div>
        <p className="mt-1 flex items-center justify-between px-2 text-[11px] text-slate-500">
          <span>{locationLine}</span>
          <button type="button" suppressHydrationWarning onClick={() => setPanel(panel === "closed" ? "details" : "closed")} className="font-semibold text-blue-700">{t("location")}</button>
        </p>
      </div> : (
        <div className="relative z-10 -mt-6 px-3">
          <p className="flex items-center justify-between rounded-2xl bg-white/90 px-3 py-2 text-[11px] text-slate-500">
            <span>{locationLine}</span>
            <button type="button" suppressHydrationWarning onClick={() => setPanel(panel === "closed" ? "details" : "closed")} className="font-semibold text-blue-700">{t("location")}</button>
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
            <Link key={c.id} href={categoryPath(c.slug)} onClick={() => remember(c.name)} className="block rounded-2xl px-3 py-2 text-sm hover:bg-blue-50">{c.name}</Link>
          ))}
          {suggestions.map((v) => (
            <Link key={v.id} href={`/shop/${v.id}`} onClick={() => remember(v.name)} className="flex items-center gap-1 rounded-2xl px-3 py-2 text-sm hover:bg-blue-50"><span>{v.name}</span>{hasVerifiedBadge(v) ? <VerifiedTick /> : null}<span className="text-slate-500">· {v.categoryName} · {v.area}</span></Link>
          ))}
          {q ? <Link href={`/search?q=${encodeURIComponent(q)}`} onClick={() => remember(q)} className="block px-3 text-sm font-semibold text-blue-700">See all results</Link> : null}
        </div>
      ) : null}

      {error ? <LoadError message={error} onRetry={retryHome} /> : null}

      <section className="mt-2 px-2.5">
        {loading ? <div className="grid grid-cols-5 gap-x-1 gap-y-2.5">{Array.from({ length: HOME_TILE_SLOTS }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-200" />)}</div> : (
          <div className="grid grid-cols-5 gap-x-1 gap-y-2.5">
            {(categories.length > HOME_TILE_SLOTS ? categories.slice(0, HOME_TILE_SLOTS - 1) : categories).map((cat) => (
              <CategoryTile key={cat.id} href={categoryPath(cat.slug)} label={lang === "ml" && cat.malayalam ? cat.malayalam : shortName(cat.name)} slug={cat.slug} image={cat.image} icon={cat.icon} color={cat.color} />
            ))}
            {categories.length > HOME_TILE_SLOTS ? <CategoryTile href="/categories" label={t("seeMore")} slug="more" /> : null}
          </div>
        )}
      </section>

      <section className="mt-5">
        <div className="flex items-end justify-between px-3">
          <h2 className="text-sm font-bold">{t("featuredOffers")}</h2>
          <Link href="/offers" className="text-xs font-semibold text-blue-700">{t("viewAll")}</Link>
        </div>
        {shopsLoading ? <div className="mx-3 mt-2 h-36 animate-pulse rounded-[22px] bg-slate-200" /> : featured.length === 0 ? <p className="mx-3 mt-2 rounded-3xl bg-white p-4 text-sm text-slate-500">No active shop offers are listed right now.</p> : (
          <div className="mt-2">
            <div
              ref={offerRow}
              className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain scroll-smooth px-3 pb-1"
              onPointerDown={holdOffers}
              onPointerUp={releaseOffers}
              onPointerCancel={releaseOffers}
              onScroll={(e) => {
                if (!touchingOffers.current || offerLock.current) return;
                offerDriver.current = "user";
                const width = e.currentTarget.clientWidth * 0.86;
                const next = Math.min(featured.length - 1, Math.max(0, Math.round(e.currentTarget.scrollLeft / Math.max(width, 1))));
                setOfferSlide((current) => current === next ? current : next);
              }}
            >
              {featured.map(({ vendor, offer }) => (
                <article key={`${vendor.id}-${offer.id}`} className="relative flex h-[140px] w-[86%] shrink-0 snap-start overflow-hidden rounded-[22px] bg-gradient-to-r from-[#071a4a] via-[#0b3f8a] to-[#1d6fe0] p-3 text-white shadow-lg">
                  <div className="relative z-10 max-w-[68%]">
                    <p className="inline-flex items-center gap-1 rounded-full bg-yellow-400 px-2 py-0.5 text-[10px] font-bold text-slate-900">
                      {isProVerified(vendor) ? <><CheckIcon /> Verified offer</> : "Shop offer"}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-sm font-extrabold leading-tight">{offer.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-yellow-300">{offer.detail}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-white/75"><span className="line-clamp-1">{vendor.name}</span>{hasVerifiedBadge(vendor) ? <VerifiedTick /> : null}{offer.endsAt ? <span>until {offer.endsAt.slice(0, 10)}</span> : null}</p>
                    <Link href={`/shop/${vendor.id}`} onClick={() => recordView("offer", `${vendor.id}:${offer.id}`)} className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-yellow-400 px-2.5 py-1 text-[11px] font-bold text-slate-900">Grab Now <span aria-hidden>→</span></Link>
                  </div>
                  <CartArt />
                </article>
              ))}
            </div>
            <Dots count={featured.length} index={offerSlide} onPick={(n) => { offerDriver.current = "auto"; setOfferSlide(n); }} />
          </div>
        )}
      </section>

      {flags.show_offer_banner && banners.length > 0 ? (
        <section className="mt-4">
          <div className="px-3">
            <h2 className="text-sm font-bold">Special offers</h2>
          </div>
          <AutoScroller className="no-scrollbar mt-2 flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain px-3 pb-1">
            {banners.map((banner) => {
              const target = bannerTarget(banner);
              const card = (
                <article className="flex h-[108px] w-full flex-col justify-end overflow-hidden rounded-[18px] bg-slate-900 bg-cover bg-center p-3 text-white shadow-md" style={{ backgroundImage: `linear-gradient(180deg, rgba(8,30,70,.12), rgba(8,24,58,.78)), url(${banner.image})` }}>
                  <p className="line-clamp-1 text-sm font-extrabold leading-tight">{banner.title}</p>
                  <p className="line-clamp-2 text-[11px] leading-snug text-white/90">{banner.subtitle}</p>
                </article>
              );
              const shell = "block w-[86%] shrink-0 snap-start";
              if (!target) return <div key={banner.id} className={shell}>{card}</div>;
              if (target.kind === "whatsapp") return <a key={banner.id} href={target.href} target="_blank" rel="noopener noreferrer" className={shell} onClick={() => recordView("banner", banner.id)}>{card}</a>;
              return <Link key={banner.id} href={target.href} className={shell} onClick={() => recordView("banner", banner.id)}>{card}</Link>;
            })}
          </AutoScroller>
        </section>
      ) : null}

      {flags.show_nearby_businesses ? <section className="mt-5">
        <div className="flex items-center justify-between px-3">
          <h2 className="flex items-center gap-1 text-sm font-bold"><PinIcon className="h-4 w-4 text-blue-600" /> {t("nearby")}</h2>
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
                  <p className="mt-1 flex items-center gap-1 text-sm font-bold leading-tight"><span className="line-clamp-2">{vendor.name}</span>{hasVerifiedBadge(vendor) ? <VerifiedTick /> : null}</p>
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
          <AutoScroller className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain pb-1">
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
          </AutoScroller>
        )}
      </section> : null}
    </div>
  );
}

function shortName(name: string) {
  if (name === "Supermarkets") return "Super Market";
  if (name === "General Services") return "Services";
  if (name === "Blood Donors") return "Blood Donors";
  return name.replace(" Shops", "");
}

function iconFor(slug: string) {
  const map: Record<string, string> = {
    supermarkets: "cart", hospitals: "hospital", "blood-donors": "heart", "buy-sell": "tag", "travel-agencies": "plane", "nearest-vehicles": "car", matrimony: "heart", "job-vacancies": "briefcase", restaurants: "utensils", shops: "bag",
    pharmacies: "pill", hotels: "bed", automobiles: "car", services: "wrench", wellness: "leaf",
  };
  return map[slug] ?? "bag";
}

const HOME_TILE_COLUMNS = 5;
const HOME_TILE_ROWS = 3;
const HOME_TILE_SLOTS = HOME_TILE_COLUMNS * HOME_TILE_ROWS;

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
