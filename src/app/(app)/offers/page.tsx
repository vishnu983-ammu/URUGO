"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { offerIsLive } from "@/lib/catalog";
import { discountPercent } from "@/lib/geo";
import { bannerTarget } from "@/lib/remote-config";
import { hasVerifiedBadge } from "@/lib/pro";
import { VerifiedTick } from "@/components/VerifiedTick";
import { LoadError } from "@/components/LoadError";
import { ViewBeacon } from "@/components/ViewBeacon";
import { fetchJson } from "@/lib/client-fetch";
import { usePlace } from "@/hooks/usePlace";
import type { Banner, Vendor } from "@/lib/types";

export default function OffersPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const { place } = usePlace();

  useEffect(() => {
    let stop = false;
    if (!place?.district) {
      setBanners([]);
      setVendors([]);
      return () => {
        stop = true;
      };
    }
    setBanners([]);
    setVendors([]);
    const bannerQuery = new URLSearchParams({ district: place.district });
    void fetchJson<{ banners?: Banner[]; is_banner_enabled?: boolean }>(`/api/banners?${bannerQuery.toString()}`, { banners: [], is_banner_enabled: true }).then(({ ok, data }) => {
      if (stop) return;
      setBanners(data.banners ?? []);
      setEnabled(data.is_banner_enabled !== false);
      setError(ok ? "" : "Could not load offers.");
    });
    const query = new URLSearchParams({ district: place.district, lat: String(place.latitude), lng: String(place.longitude), limit: "50" });
    void fetchJson<{ vendors?: Vendor[] }>(`/api/vendors?${query.toString()}`, { vendors: [] }).then(({ data }) => {
      if (!stop) setVendors(data.vendors ?? []);
    });
    return () => {
      stop = true;
    };
  }, [reloadTick, place?.district, place?.latitude, place?.longitude]);

  const shopOffers = vendors.flatMap((v) => (v.offers ?? []).map((o) => ({ vendor: v, offer: o })));
  const priced = vendors.flatMap((v) => v.categoryMode === "service" ? [] : (v.products ?? []).filter((p) => offerIsLive(p)).map((p) => ({ vendor: v, product: p })));

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">Offers</h1>
      <p className="text-sm text-slate-500">Only promotions stored for approved businesses.</p>
      {error ? <LoadError message={error} onRetry={() => setReloadTick((n) => n + 1)} /> : null}
      {!enabled ? <p className="mt-4 rounded-3xl bg-white p-4 text-sm text-slate-500">The admin has turned promotional banners off.</p> : null}
      <div className="mt-4 space-y-3">
        {enabled && banners.map((b) => {
          const target = bannerTarget(b);
          const body = (
            <div className="px-5 py-8">
              <p className="text-xl font-bold">{b.title}</p>
              <p className="text-sm text-white/85">{b.subtitle}</p>
              <span className="mt-3 inline-block rounded-full bg-white px-3 py-1 text-sm font-semibold text-blue-800">{target?.kind === "whatsapp" ? "WhatsApp" : "View shop"}</span>
            </div>
          );
          const className = "block overflow-hidden rounded-[28px] text-white";
          const style = { backgroundImage: `linear-gradient(90deg, rgba(8,32,78,.85), rgba(8,32,78,.25)), url(${b.image})`, backgroundSize: "cover" };
          if (target?.kind === "whatsapp") return <a key={b.id} href={target.href} target="_blank" rel="noopener noreferrer" className={className} style={style}><ViewBeacon type="banner" id={b.id} />{body}</a>;
          return <Link key={b.id} href={target?.href || "/offers"} className={className} style={style}><ViewBeacon type="banner" id={b.id} />{body}</Link>;
        })}
        {shopOffers.map(({ vendor, offer }) => (
          <Link key={`${vendor.id}-${offer.id}`} href={`/shop/${vendor.id}`} className="block rounded-[28px] bg-white p-4 shadow-sm">
            <ViewBeacon type="offer" id={`${vendor.id}:${offer.id}`} />
            <p className="flex items-center gap-1 text-xs font-semibold uppercase text-blue-700">{vendor.name}{hasVerifiedBadge(vendor) ? <VerifiedTick /> : null}</p>
            <p className="mt-1 font-semibold">{offer.title}</p>
            <p className="text-sm text-slate-500">{offer.detail}</p>
          </Link>
        ))}
        {priced.map(({ vendor, product }) => (
          <Link key={`${vendor.id}-${product.id}`} href={`/shop/${vendor.id}`} className="block rounded-[28px] bg-white p-4 shadow-sm">
            <p className="font-semibold">{product.name}</p>
            <p className="flex items-center gap-1 text-sm text-slate-500">{vendor.name}{hasVerifiedBadge(vendor) ? <VerifiedTick /> : null}</p>
            <p className="mt-1 text-sm"><span className="mr-2 text-slate-400 line-through">₹{product.price}</span><span className="font-bold text-blue-700">₹{product.offerPrice}</span> {discountPercent(product.price, product.offerPrice) != null ? `· ${discountPercent(product.price, product.offerPrice)}% less` : ""}</p>
          </Link>
        ))}
        {enabled && banners.length === 0 && shopOffers.length === 0 && priced.length === 0 ? <p className="rounded-3xl bg-white p-5 text-sm text-slate-500">No active offers yet.</p> : null}
      </div>
    </div>
  );
}
