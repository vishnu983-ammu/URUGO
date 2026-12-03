import { canonicalDistrict, sameDistrict, textOrCoordinatesDistrict } from "./districts";
import type { AppSettings, Banner, FeatureFlags } from "./types";

export const FEATURE_KEYS = [
  "show_search_bar",
  "show_offer_banner",
  "show_nearby_businesses",
  "show_special_deals",
  "show_loyalty_section",
] as const;

export const DEFAULT_FEATURES: FeatureFlags = {
  show_search_bar: true,
  show_offer_banner: true,
  show_nearby_businesses: true,
  show_special_deals: true,
  show_loyalty_section: true,
};

export function featureFlags(settings: AppSettings | undefined): FeatureFlags {
  return { ...DEFAULT_FEATURES, ...(settings?.features ?? {}) };
}

export function todayInKolkata(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

export function bannerIsLive(banner: Banner, today = todayInKolkata()) {
  if (!banner.active) return false;
  const start = (banner.startsAt || "").slice(0, 10);
  const end = (banner.endsAt || "").slice(0, 10);
  if (!start || !end) return false;
  return today >= start && today <= end;
}

export function liveBanners(banners: Banner[], flags: FeatureFlags, today = todayInKolkata()) {
  if (!flags.show_offer_banner) return [];
  return banners
    .filter((banner) => bannerIsLive(banner, today))
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.createdAt.localeCompare(b.createdAt));
}

export function bannerDistrict(banner: Banner, vendors: { id: string; district?: string; lat: number; lng: number }[]) {
  const explicit = canonicalDistrict(banner.district || "");
  if (explicit) return explicit;
  const vendor = vendors.find((item) => item.id === banner.vendorId);
  if (!vendor) return "";
  return textOrCoordinatesDistrict(vendor.district || "", vendor.lat, vendor.lng);
}

export function bannersForDistrict(banners: Banner[], flags: FeatureFlags, vendors: { id: string; district?: string; lat: number; lng: number }[], district: string, today = todayInKolkata()) {
  const wanted = canonicalDistrict(district);
  if (!wanted) return [];
  return liveBanners(banners, flags, today).filter((banner) => sameDistrict(bannerDistrict(banner, vendors), wanted));
}

export function whatsappHref(number: string, message: string) {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function bannerMessage(banner: Banner) {
  const custom = (banner.whatsappMessage || "").trim();
  if (custom) return custom;
  return banner.subtitle ? `${banner.title} — ${banner.subtitle}` : banner.title;
}

export function bannerTarget(banner: Banner): { kind: "whatsapp" | "shop"; href: string } | null {
  if (banner.actionType === "whatsapp") {
    const digits = (banner.whatsappNumber || "").replace(/\D/g, "");
    if (digits.length < 10) return null;
    return { kind: "whatsapp", href: whatsappHref(digits, bannerMessage(banner)) };
  }
  if (banner.vendorId) return { kind: "shop", href: `/shop/${banner.vendorId}` };
  return null;
}
