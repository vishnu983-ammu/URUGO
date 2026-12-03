import { memo } from "react";
import Link from "next/link";
import { CategoryGlyph } from "@/components/Icons";
import { DimensionalIcon, symbolMark, symbolTint } from "@/components/CategorySymbols";
import { defaultCategories } from "@/lib/default-categories";

const TILE_FACE: Record<string, { tint: string; mark: string }> = {
  supermarkets: { tint: "#e8f4ff", mark: "cart" },
  hospitals: { tint: "#ffe8ea", mark: "hospital" },
  "blood-donors": { tint: "#ffe4e8", mark: "drop" },
  "real-estate": { tint: "#e7eef8", mark: "bed" },
  "buy-sell": { tint: "#fff4e5", mark: "tag" },
  "travel-agencies": { tint: "#e6fbff", mark: "plane" },
  "nearest-vehicles": { tint: "#e7eeff", mark: "car" },
  matrimony: { tint: "#ffe6f4", mark: "heart" },
  "job-vacancies": { tint: "#e6fffb", mark: "briefcase" },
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

export const CategoryTile = memo(function CategoryTile({ href, label, slug, image, icon, color }: { href: string; label: string; slug: string; image?: string; icon?: string; color?: string }) {
  const face = TILE_FACE[slug];
  const seedIcon = defaultCategories().find((item) => item.slug === slug)?.icon;
  const picked = symbolMark(icon);
  const mark = image ? "" : (picked && icon !== seedIcon ? picked : face?.mark || picked);
  const tint = (mark && symbolTint(mark)) || face?.tint || "#eef4ff";
  return (
    <Link href={href} className="cat-tile min-w-0 gap-1 transition active:scale-95">
      <span className="cat-face relative grid h-11 w-11 place-items-center overflow-hidden rounded-2xl" style={{ ["--tile-tint" as string]: tint }}>
        {image ? <img src={image} alt="" width={32} height={32} loading="lazy" decoding="async" className="relative z-[1] h-8 w-8 rounded-md object-cover" /> : mark ? <span className="relative z-[1]"><DimensionalIcon name={mark} /></span> : <CategoryGlyph icon={icon || "bag"} color={color || "#0B63CE"} compact />}
      </span>
      <span className="cat-label font-semibold text-slate-700">{label}</span>
    </Link>
  );
});
