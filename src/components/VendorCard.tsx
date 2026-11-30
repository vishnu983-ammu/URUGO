"use client";

import Link from "next/link";
import type { Vendor } from "@/lib/types";
import { useFavorites } from "@/hooks/useFavorites";
import { isProVerified } from "@/lib/pro";
import { Stars } from "./Stars";
import { VerifiedTick } from "./VerifiedTick";

export function VendorCard({ vendor }: { vendor: Vendor }) {
  const fav = useFavorites();
  const saved = fav.has(vendor.id);
  return (
    <article className="flex gap-3 rounded-3xl bg-white p-3 shadow-[0_10px_30px_rgba(18,55,110,0.08)]">
      <div className="h-24 w-24 shrink-0 rounded-2xl bg-slate-200 bg-cover bg-center" style={{ backgroundImage: `url(${vendor.gallery[0] ?? ""})` }} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1 truncate font-semibold text-slate-900">{vendor.name}{isProVerified(vendor) ? <VerifiedTick /> : null}</p>
            <p className="text-xs text-slate-500">{vendor.categoryName ?? vendor.category} · {vendor.area}</p>
          </div>
          <button type="button" aria-label={saved ? "Remove favourite" : "Save favourite"} onClick={() => fav.toggle(vendor.id)} className={`grid h-8 w-8 place-items-center rounded-full ${saved ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-400"}`}>
            ♥
          </button>
        </div>
        <div className="mt-1 flex items-center gap-1.5">
          <Stars value={vendor.ratingAvg} size={14} />
          <span className="text-xs text-slate-500">{vendor.ratingCount ? `${vendor.ratingAvg} (${vendor.ratingCount})` : "No reviews yet"}</span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {vendor.distanceKm != null ? `${vendor.distanceKm} km · ` : ""}
          Hours not listed
        </p>
        <Link href={`/shop/${vendor.id}`} className="mt-2 inline-flex rounded-full bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white">
          View details
        </Link>
      </div>
    </article>
  );
}
