"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { VendorCard } from "@/components/VendorCard";
import { useCategories } from "@/hooks/useCategories";
import { usePlace } from "@/hooks/usePlace";
import type { Vendor } from "@/lib/types";

export default function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { categories, loading, error } = useCategories();
  const { place } = usePlace();
  const cat = categories.find((c) => c.slug === slug);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const special = slug === "blood-donors" ? "/blood-donors" : slug === "real-estate" ? "/real-estate" : slug === "buy-sell" ? "/buy-sell" : slug === "travel-agencies" ? "/travel-agencies" : slug === "nearest-vehicles" ? "/nearest-vehicles" : slug === "matrimony" ? "/matrimony" : slug === "job-vacancies" ? "/job-vacancies" : "";

  useEffect(() => {
    if (special) router.replace(special);
  }, [special, router]);

  useEffect(() => {
    if (!slug || special) return;
    if (!place?.district) {
      setVendors([]);
      return;
    }
    setVendors([]);
    const query = new URLSearchParams({ category: slug, district: place.district, lat: String(place.latitude), lng: String(place.longitude), limit: "18" });
    fetch(`/api/vendors?${query.toString()}`)
      .then((r) => r.json())
      .then((d) => setVendors(d.vendors ?? []))
      .catch(() => setVendors([]));
  }, [slug, special, place?.district, place?.latitude, place?.longitude]);

  if (special) return <p className="p-6 text-sm text-emerald-900/60">Opening…</p>;
  if (loading) return <p className="p-6 text-sm text-emerald-900/60">Loading category…</p>;
  if (error) return <p className="p-6 text-sm text-red-700">{error}</p>;
  if (!cat) {
    return (
      <div className="p-6">
        <p>This category is not available.</p>
        <Link href="/" className="text-emerald-700">Back home</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="px-4 pb-4 pt-6" style={{ background: cat.color }}>
        <Link href="/categories" className="text-sm text-white/80">All categories</Link>
        <h1 className="mt-2 text-2xl font-bold text-white">{cat.name}</h1>
        <p className="text-sm text-white/80">{cat.malayalam ? `${cat.malayalam} · ` : ""}{place ? `${place.locality}, ${place.district}` : "Choose a district"}</p>
      </header>
      <div className="space-y-3 px-4 py-5">
        {vendors.length === 0 ? (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-emerald-900/60">
            No approved {cat.name.toLowerCase()} listings yet.
          </p>
        ) : (
          vendors.map((v) => <VendorCard key={v.id} vendor={v} />)
        )}
      </div>
    </div>
  );
}
