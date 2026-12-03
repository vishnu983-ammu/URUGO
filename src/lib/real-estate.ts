import type { Database, RealEstateListing, RealEstateSettings } from "./types";

export const LISTING_TYPES = ["sale", "rent", "lease"] as const;
export const PROPERTY_CATEGORIES = ["plot", "house", "apartment", "commercial"] as const;

export const LISTING_LABELS: Record<(typeof LISTING_TYPES)[number], string> = {
  sale: "Sale",
  rent: "Rent",
  lease: "Lease",
};

export const PROPERTY_LABELS: Record<(typeof PROPERTY_CATEGORIES)[number], string> = {
  plot: "Plot / Land",
  house: "House / Villa",
  apartment: "Apartment / Flat",
  commercial: "Commercial / Shop",
};

export function realEstateSettings(settings: Database["settings"] | undefined): RealEstateSettings {
  return {
    enabled: settings?.realEstate?.enabled !== false,
    fee: Math.max(0, Math.round(Number(settings?.realEstate?.fee ?? 499))),
    durationDays: Math.max(1, Math.round(Number(settings?.realEstate?.durationDays ?? 30))),
  };
}

export function listingLive(listing: RealEstateListing, now = Date.now()) {
  if (listing.status !== "active" || !listing.expiresAt) return false;
  return Date.parse(listing.expiresAt) > now;
}

export function expireListings(listings: RealEstateListing[], now = Date.now()) {
  let changed = false;
  for (const listing of listings) {
    if (listing.status === "active" && listing.expiresAt && Date.parse(listing.expiresAt) <= now) {
      listing.status = "expired";
      changed = true;
    }
  }
  return changed;
}

export function publicListing(listing: RealEstateListing) {
  return {
    id: listing.id,
    listingType: listing.listingType,
    propertyCategory: listing.propertyCategory,
    title: listing.title,
    price: listing.price,
    location: listing.location,
    area: listing.area,
    description: listing.description,
    phone: listing.phone,
    whatsapp: listing.whatsapp,
    photos: listing.photos,
    expiresAt: listing.expiresAt ?? "",
  };
}
