import { todayInKolkata } from "./pro";
import type { Category, CategoryMode, MediaSettings, Product } from "./types";

const SERVICE_SLUGS = new Set([
  "freelancer",
  "electrician",
  "plumber",
  "hospitals",
  "services",
  "wellness",
  "blood-donors",
  "beauty-parlours",
]);

export function categoryPath(slug: string) {
  if (slug === "freelancer") return "/freelancers";
  if (slug === "blood-donors") return "/blood-donors";
  if (slug === "real-estate") return "/real-estate";
  if (slug === "buy-sell") return "/buy-sell";
  if (slug === "travel-agencies") return "/travel-agencies";
  if (slug === "nearest-vehicles") return "/nearest-vehicles";
  if (slug === "matrimony") return "/matrimony";
  if (slug === "job-vacancies") return "/job-vacancies";
  return `/category/${slug}`;
}

export function defaultMode(slug: string): CategoryMode {
  return SERVICE_SLUGS.has(slug) ? "service" : "product";
}

export function categoryMode(category: Pick<Category, "slug" | "mode"> | undefined, slug = ""): CategoryMode {
  if (category?.mode === "service" || category?.mode === "product") return category.mode;
  return defaultMode(category?.slug || slug);
}

export function photoLimits(media: MediaSettings, category?: Pick<Category, "freePhotoLimit" | "proPhotoLimit"> | null) {
  const free = category?.freePhotoLimit && category.freePhotoLimit > 0 ? category.freePhotoLimit : media.freePhotoLimit;
  const pro = category?.proPhotoLimit && category.proPhotoLimit >= free ? category.proPhotoLimit : media.proPhotoLimit;
  return { free: free > 0 ? free : 3, pro: pro > 0 ? pro : 12 };
}

export function productLimits(media: MediaSettings, category?: Pick<Category, "freeProductLimit" | "proProductTiers"> | null) {
  const free = category?.freeProductLimit && category.freeProductLimit > 0 ? category.freeProductLimit : media.freeProductLimit;
  const tiers = (category?.proProductTiers?.length ? category.proProductTiers : media.proProductTiers).filter((n) => n > free);
  return { free: free > 0 ? free : 5, tiers: tiers.length ? tiers : [25, 50, 100] };
}

export function photoAllowance(quota: number | undefined, media: MediaSettings, category?: Pick<Category, "freePhotoLimit" | "proPhotoLimit"> | null) {
  const { free } = photoLimits(media, category);
  if (quota && quota > free) return quota;
  return free;
}

export function productAllowance(quota: number | undefined, media: MediaSettings, category?: Pick<Category, "freeProductLimit" | "proProductTiers"> | null) {
  const { free } = productLimits(media, category);
  if (quota && quota > free) return quota;
  return free;
}

export function unitModeOf(product: { unit?: string; unitMode?: string }) {
  if (product.unitMode === "kg" || product.unitMode === "pack") return product.unitMode;
  const unit = (product.unit || "").toLowerCase();
  if (/pack|packet|pkt|bottle|tin|box|pouch|\b(?:pc|pcs|piece)s?\b/.test(unit)) return "pack";
  if (!unit || /^\s*(?:per\s+)?kg\s*$|\/kg/.test(unit)) return "kg";
  return /\d/.test(unit) ? "pack" : "kg";
}

export function offerIsLive(product: Pick<Product, "price" | "offerPrice" | "isSpecialOffer" | "offerStartDate" | "offerEndDate" | "active">, today = todayInKolkata()) {
  if (product.active === false || !product.isSpecialOffer) return false;
  const price = Number(product.offerPrice);
  if (!Number.isFinite(price) || price < 0 || price >= product.price) return false;
  const start = (product.offerStartDate || "").slice(0, 10);
  const end = (product.offerEndDate || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end) && start <= today && today <= end;
}

export function readProductInput(body: Record<string, unknown>): { error: string } | { product: Omit<Product, "id"> } {
  const name = String(body.name ?? "").trim();
  const price = Number(body.price ?? body.mrp);
  const unit = String(body.unit ?? "").trim();
  const requestedMode = String(body.unit_mode ?? body.unitMode ?? "");
  const unitMode = requestedMode === "kg" || requestedMode === "pack" ? requestedMode : unitModeOf({ unit });
  const image = String(body.image ?? "").trim();
  const special = Boolean(body.is_special_offer ?? body.isSpecialOffer);
  const offerPrice = body.offer_price != null && body.offer_price !== "" ? Number(body.offer_price) : body.offerPrice != null && body.offerPrice !== "" ? Number(body.offerPrice) : undefined;
  const offerStartDate = String(body.offer_start_date ?? body.offerStartDate ?? "").slice(0, 10);
  const offerEndDate = String(body.offer_end_date ?? body.offerEndDate ?? "").slice(0, 10);
  if (name.length < 2) return { error: "Product name is required" };
  if (!Number.isFinite(price) || price < 0) return { error: "MRP is required" };
  if (!unit) return { error: "Unit is required, for example 1 kg" };
  if (image.length > 1_800_000) return { error: "Product photo is too large" };
  if (special) {
    if (!Number.isFinite(offerPrice) || (offerPrice ?? 0) < 0) return { error: "Selling price is required for a special offer" };
    if ((offerPrice ?? 0) >= price) return { error: "Selling price must be below the MRP" };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(offerStartDate) || !/^\d{4}-\d{2}-\d{2}$/.test(offerEndDate) || offerStartDate > offerEndDate) {
      return { error: "Special offers need a from date and a to date" };
    }
  }
  return {
    product: {
      name,
      price,
      unit,
      unitMode,
      image: image || undefined,
      offerPrice: Number.isFinite(offerPrice) ? offerPrice : undefined,
      isSpecialOffer: special,
      offerStartDate: special ? offerStartDate : "",
      offerEndDate: special ? offerEndDate : "",
      active: true,
    },
  };
}

export function parseTiers(value: unknown, free: number) {
  const raw = Array.isArray(value) ? value : String(value ?? "").split(/[^0-9]+/);
  const tiers = [...new Set(raw.map(Number).filter((n) => Number.isFinite(n) && n > free && n <= 500))].sort((a, b) => a - b);
  return tiers;
}
