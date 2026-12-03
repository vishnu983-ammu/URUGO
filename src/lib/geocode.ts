import { GENERIC_KERALA, canonicalDistrict, nearestDistrict } from "./districts";

export type ResolvedPlace = {
  inServiceArea: boolean;
  latitude: number;
  longitude: number;
  district: string;
  locality: string;
  municipality: string;
};

const cache = new Map<string, { at: number; place: ResolvedPlace }>();

export function roundCoord(value: number) {
  return Math.round(value * 10000) / 10000;
}

export async function reverseGeocode(lat: number, lng: number): Promise<ResolvedPlace | null> {
  const key = `${roundCoord(lat).toFixed(3)},${roundCoord(lng).toFixed(3)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.place;

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1`;
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "CherthalaHub/1.0 (hyperlocal directory; local use)",
    },
    next: { revalidate: 600 },
  }).catch(() => null);
  if (!res || !res.ok) return fallbackPlace(lat, lng);
  const data = await res.json().catch(() => null);
  const address = data?.address ?? {};
  const state = String(address.state ?? "");
  const country = String(address.country_code ?? "").toLowerCase();
  const inKerala = country === "in" && /kerala/i.test(state);
  if (!inKerala) {
    const outside: ResolvedPlace = {
      inServiceArea: false,
      latitude: roundCoord(lat),
      longitude: roundCoord(lng),
      district: "",
      locality: String(address.city || address.town || address.village || address.state || "Outside Kerala"),
      municipality: "",
    };
    cache.set(key, { at: Date.now(), place: outside });
    return outside;
  }
  const district = matchDistrict(address, lat, lng);
  if (!district || district === GENERIC_KERALA.name) return fallbackPlace(lat, lng);
  const locality = firstText(address.town, address.village, address.suburb, address.hamlet, address.city_district, address.city, address.county);
  const municipality = firstText(address.municipality, address.city, address.county, locality);
  const place: ResolvedPlace = {
    inServiceArea: true,
    latitude: roundCoord(lat),
    longitude: roundCoord(lng),
    district,
    locality: locality || district,
    municipality: municipality || district,
  };
  cache.set(key, { at: Date.now(), place });
  return place;
}

function matchDistrict(address: Record<string, string>, lat: number, lng: number) {
  const named = canonicalDistrict(String(address.state_district || ""))
    || canonicalDistrict(String(address.county || ""))
    || canonicalDistrict(String(address.city || ""))
    || canonicalDistrict(String(address.town || ""));
  if (named) return named;
  const state = String(address.state ?? "");
  if (!/kerala/i.test(state)) return null;
  const nearest = nearestDistrict(lat, lng);
  return nearest.name === GENERIC_KERALA.name ? null : nearest.name;
}

function fallbackPlace(lat: number, lng: number): ResolvedPlace | null {
  const nearest = nearestDistrict(lat, lng);
  if (nearest.name === GENERIC_KERALA.name) return null;
  return {
    inServiceArea: true,
    latitude: roundCoord(lat),
    longitude: roundCoord(lng),
    district: nearest.name,
    locality: nearest.name,
    municipality: nearest.name,
  };
}

function firstText(...values: unknown[]) {
  for (const value of values) {
    const text = String(value ?? "").trim();
    if (text) return text;
  }
  return "";
}
