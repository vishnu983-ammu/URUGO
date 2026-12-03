"use client";

import { useEffect, useState } from "react";
import { LoadError } from "@/components/LoadError";
import { VendorCard } from "@/components/VendorCard";
import { useFavorites } from "@/hooks/useFavorites";
import { fetchJson } from "@/lib/client-fetch";
import { usePlace } from "@/hooks/usePlace";
import type { Vendor } from "@/lib/types";

export default function FavoritesPage() {
  const { ids, ready } = useFavorites();
  const { place } = usePlace();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [failed, setFailed] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let stop = false;
    if (!place?.district) {
      setVendors([]);
      return () => {
        stop = true;
      };
    }
    setVendors([]);
    const query = new URLSearchParams({ district: place.district, lat: String(place.latitude), lng: String(place.longitude), limit: "50" });
    void fetchJson<{ vendors?: Vendor[] }>(`/api/vendors?${query.toString()}`, { vendors: [] }).then(({ ok, data }) => {
      if (stop) return;
      setVendors(data.vendors ?? []);
      setFailed(!ok);
    });
    return () => {
      stop = true;
    };
  }, [reloadTick, place?.district, place?.latitude, place?.longitude]);

  const saved = vendors.filter((v) => ids.includes(v.id));
  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">Favourites</h1>
      <p className="mt-1 text-sm text-slate-500">Saved on this device.</p>
      {failed ? <LoadError onRetry={() => setReloadTick((n) => n + 1)} /> : null}
      {!ready ? <div className="mt-4 h-24 animate-pulse rounded-3xl bg-white" /> : null}
      {ready && saved.length === 0 ? <p className="mt-4 rounded-3xl bg-white p-5 text-sm text-slate-500">You have not saved a business yet. Tap the heart on a listing.</p> : null}
      <div className="mt-4 space-y-3">{saved.map((v) => <VendorCard key={v.id} vendor={v} />)}</div>
    </div>
  );
}
