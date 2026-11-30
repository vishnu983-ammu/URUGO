"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { Banner } from "@/lib/types";

export function MovingBanner({ banners }: { banners: Banner[] }) {
  const [paused, setPaused] = useState(false);
  const startX = useRef(0);
  const dragged = useRef(false);
  if (banners.length === 0) return null;
  const loop = [...banners, ...banners];
  const duration = Math.max(22, banners.length * 10);

  return (
    <section className="-mx-4 overflow-hidden" aria-label="Promotional banners">
      <div
        className="banner-marquee flex w-max gap-3 px-4"
        style={{ animationDuration: `${duration}s`, animationPlayState: paused ? "paused" : "running" }}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onPointerDown={(e) => {
          startX.current = e.clientX;
          dragged.current = false;
          setPaused(true);
        }}
        onPointerMove={(e) => {
          if (Math.abs(e.clientX - startX.current) > 8) dragged.current = true;
        }}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
      >
        {loop.map((banner, i) => (
          <Link
            key={`${banner.id}-${i}`}
            href={banner.vendorId ? `/shop/${banner.vendorId}` : "/offers"}
            draggable={false}
            onClick={(e) => {
              if (dragged.current) e.preventDefault();
            }}
            className="relative h-[7.5rem] w-[78vw] max-w-[300px] shrink-0 overflow-hidden rounded-2xl bg-cover bg-center shadow-sm"
            style={{ backgroundImage: `linear-gradient(90deg, rgba(12,40,30,.82), rgba(12,40,30,.28)), url(${banner.image})` }}
          >
            <div className="flex h-full flex-col justify-end px-4 py-3 text-white">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">Offer</p>
              <p className="truncate text-sm font-bold">{banner.title}</p>
              <p className="truncate text-xs text-white/85">{banner.subtitle}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
