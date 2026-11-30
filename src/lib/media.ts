import type { MediaSettings } from "./types";

export const DEFAULT_MEDIA: MediaSettings = {
  freePhotoLimit: 3,
  proPhotoLimit: 12,
  freeProductLimit: 5,
  proProductTiers: [25, 50, 100],
  paymentQrUrl: "",
  paymentNote: "Pay the amount shown, then upload a screenshot of the payment.",
};

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export { photoAllowance } from "./catalog";

export function mapsDirectionsUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}
