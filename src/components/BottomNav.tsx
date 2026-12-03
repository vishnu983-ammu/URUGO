"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { fetchJson } from "@/lib/client-fetch";
import type { CopyKey } from "@/lib/i18n";

const items: { href: string; label: CopyKey; icon: typeof HomeIcon }[] = [
  { href: "/", label: "navHome", icon: HomeIcon },
  { href: "/categories", label: "navCategories", icon: GridIcon },
  { href: "/favorites", label: "navFavorites", icon: HeartIcon },
  { href: "/offers", label: "navOffers", icon: TagIcon },
  { href: "/account", label: "navSettings", icon: UserIcon },
];

export function BottomNav() {
  const path = usePathname();
  const { t } = useLocale();
  const [ready, setReady] = useState(false);
  const [offerCount, setOfferCount] = useState(0);
  useEffect(() => setReady(true), []);
  useEffect(() => {
    let district = "";
    let lat = "";
    let lng = "";
    try {
      const saved = JSON.parse(localStorage.getItem("chl_place") || "null") as { district?: string; latitude?: number; longitude?: number } | null;
      district = saved?.district || "";
      lat = saved?.latitude != null ? String(saved.latitude) : "";
      lng = saved?.longitude != null ? String(saved.longitude) : "";
    } catch {
      district = "";
    }
    if (!district) {
      setOfferCount(0);
      return;
    }
    const query = new URLSearchParams({ district, limit: "20" });
    if (lat && lng) {
      query.set("lat", lat);
      query.set("lng", lng);
    }
    void fetchJson<{ vendors?: { offers?: unknown[] }[] }>(`/api/vendors?${query.toString()}`, { vendors: [] }).then(({ data }) => {
      const count = (data.vendors ?? []).reduce((sum, vendor) => sum + (vendor.offers?.length ?? 0), 0);
      setOfferCount(count);
    });
  }, []);
  if (path.startsWith("/matrimony")) return null;
  return (
    <nav className="bottom-nav pb-safe z-30 shrink-0 bg-[#f5f8fc] px-3 pt-1">
      <div className="grid h-[68px] grid-cols-5 items-center rounded-[22px] border border-white bg-white px-0.5 shadow-[0_8px_22px_rgba(16,58,120,0.12)]">
        {items.map((item) => {
          const active = ready && (item.href === "/" ? path === "/" : path === item.href || path.startsWith(`${item.href}/`));
          return (
            <Link key={item.href} href={item.href} suppressHydrationWarning className={`relative flex min-w-0 flex-col items-center gap-0.5 px-0.5 text-center text-[9px] font-semibold leading-tight ${active ? "text-blue-600" : "text-slate-400"}`}>
              <item.icon className="h-[18px] w-[18px]" />
              {item.href === "/offers" && offerCount > 0 ? <span className="absolute right-1 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{offerCount > 9 ? "9+" : offerCount}</span> : null}
              <span className="line-clamp-2 max-w-full">{t(item.label)}</span>
              <span className={`h-0.5 w-5 rounded-full ${active ? "bg-blue-600" : "bg-transparent"}`} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function HomeIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 11.5 12 4l8 7.5V20H4z" /></svg>;
}
function GridIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /></svg>;
}
function HeartIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 19s-7-4.2-7-8.2A3.6 3.6 0 0 1 12 8a3.6 3.6 0 0 1 7 2.8C19 14.8 12 19 12 19z" /></svg>;
}
function TagIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 12.5 12.5 3H20v7.5L10.5 21z" /></svg>;
}
function UserIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="3" /><path d="M5 19c1.4-3 3.8-4.5 7-4.5s5.6 1.5 7 4.5" /></svg>;
}
