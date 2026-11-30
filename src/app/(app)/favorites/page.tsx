"use client";

import { useEffect, useState } from "react";
import { VendorCard } from "@/components/VendorCard";
import { useFavorites } from "@/hooks/useFavorites";
import type { Vendor } from "@/lib/types";

export default function FavoritesPage() {
  const { ids, ready } = useFavorites();
  const [vendors, setVendors] = useState<Vendor[]>([]);

  useEffect(() => {
    fetch("/api/vendors").then((r) => r.json()).then((d) => setVendors(d.vendors ?? []));
  }, []);

  const saved = vendors.filter((v) => ids.includes(v.id));
  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">Favourites</h1>
      <p className="mt-1 text-sm text-slate-500">Saved on this device.</p>
      {!ready ? <div className="mt-4 h-24 animate-pulse rounded-3xl bg-white" /> : null}
      {ready && saved.length === 0 ? <p className="mt-4 rounded-3xl bg-white p-5 text-sm text-slate-500">You have not saved a business yet. Tap the heart on a listing.</p> : null}
      <div className="mt-4 space-y-3">{saved.map((v) => <VendorCard key={v.id} vendor={v} />)}</div>
    </div>
  );
}
