"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { fetchJson } from "@/lib/client-fetch";
import { LoadMore } from "@/components/LoadMore";
import { VendorCard } from "@/components/VendorCard";
import { useCategories } from "@/hooks/useCategories";
import { usePlace } from "@/hooks/usePlace";
import type { Vendor } from "@/lib/types";

function SearchScreen() {
  const params = useSearchParams();
  const { t } = useLocale();
  const qParam = params.get("q") ?? "";
  const { categories } = useCategories();
  const { place } = usePlace();
  const [q, setQ] = useState(qParam);
  const [category, setCategory] = useState("");
  const [minRating, setMinRating] = useState("0");
  const [open, setOpen] = useState("");
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);

  useEffect(() => {
    setQ(qParam);
  }, [qParam]);

  useEffect(() => {
    setPage(1);
    setVendors([]);
  }, [q, category, minRating, open, place?.district]);

  useEffect(() => {
    if (!place?.district) {
      setVendors([]);
      setLoading(false);
      setMore(false);
      return;
    }
    const query = new URLSearchParams();
    query.set("district", place.district);
    query.set("lat", String(place.latitude));
    query.set("lng", String(place.longitude));
    if (q.trim()) query.set("q", q.trim());
    if (category) query.set("category", category);
    if (minRating !== "0") query.set("minRating", minRating);
    if (open) query.set("open", open);
    query.set("page", String(page));
    query.set("limit", "18");
    let stop = false;
    const timer = setTimeout(() => {
      setLoading(page === 1);
      void fetchJson<{ vendors?: Vendor[]; page?: number; limit?: number; total?: number }>(`/api/vendors?${query.toString()}`, { vendors: [] }).then(({ data }) => {
        if (stop) return;
        const next = data.vendors ?? [];
        setVendors((prev) => page > 1 ? [...prev, ...next] : next);
        setMore((data.page ?? 1) * (data.limit ?? 18) < (data.total ?? next.length));
        setLoading(false);
      });
    }, page === 1 ? 150 : 0);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [q, category, minRating, open, page, place?.district, place?.latitude, place?.longitude]);

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">{t("searchHeading")}{place?.district ? ` · ${place.district}` : ""}</h1>
      <input suppressHydrationWarning value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchShops")} className="mt-4 w-full rounded-2xl border border-blue-100 bg-white px-4 py-3 outline-none" />
      <div className="mt-3 flex gap-2">
        <select value={minRating} onChange={(e) => setMinRating(e.target.value)} className="rounded-full bg-white px-3 py-1 text-xs"><option value="0">Any rating</option><option value="4">4+</option><option value="5">5</option></select>
        <select value={open} onChange={(e) => setOpen(e.target.value)} className="rounded-full bg-white px-3 py-1 text-xs"><option value="">Any hours</option><option value="open">Open now</option><option value="closed">Closed</option></select>
      </div>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto overscroll-x-contain pb-1">
        <button type="button" onClick={() => setCategory("")} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${!category ? "bg-blue-600 text-white" : "bg-white"}`}>All</button>
        {categories.map((c) => (
          <button key={c.id} type="button" onClick={() => setCategory(c.slug)} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${category === c.slug ? "bg-blue-600 text-white" : "bg-white"}`}>{c.name}</button>
        ))}
      </div>
      {loading ? <div className="mt-4 h-24 animate-pulse rounded-3xl bg-white" /> : null}
      {!loading && vendors.length === 0 ? <p className="mt-4 rounded-3xl bg-white p-5 text-sm text-slate-500">No approved businesses match that search.</p> : null}
      <div className="mt-4 space-y-3">{vendors.map((v) => <VendorCard key={v.id} vendor={v} />)}<LoadMore show={more && !loading} onClick={() => setPage((value) => value + 1)} /></div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-500">Loading search…</p>}>
      <SearchScreen />
    </Suspense>
  );
}
