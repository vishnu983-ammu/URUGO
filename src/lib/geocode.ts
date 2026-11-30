import { KERALA_DISTRICTS, nearestDistrict, GENERIC_KERALA } from "./districts";

export type ResolvedPlace = {
  inServiceArea: boolean;
  latitude: number;
  longitude: number;
  district: string;
  locality: string;
  municipality: string;
};

const cache = new Map<string, { at: number; place: ResolvedPlace }>();

const DISTRICT_ALIASES: [string, string][] = [
  ["thiruvananthapuram", "Thiruvananthapuram"],
  ["trivandrum", "Thiruvananthapuram"],
  ["kollam", "Kollam"],
  ["quilon", "Kollam"],
  ["pathanamthitta", "Pathanamthitta"],
  ["alappuzha", "Alappuzha"],
  ["alleppey", "Alappuzha"],
  ["aleppey", "Alappuzha"],
  ["kottayam", "Kottayam"],
  ["idukki", "Idukki"],
  ["ernakulam", "Ernakulam"],
  ["thrissur", "Thrissur"],
  ["trichur", "Thrissur"],
  ["palakkad", "Palakkad"],
  ["palghat", "Palakkad"],
  ["malappuram", "Malappuram"],
  ["kozhikode", "Kozhikode"],
  ["calicut", "Kozhikode"],
  ["wayanad", "Wayanad"],
  ["kannur", "Kannur"],
  ["cannanore", "Kannur"],
  ["kasaragod", "Kasaragod"],
  ["kasargod", "Kasaragod"],
];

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
  if (!res || !res.ok) return null;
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
  const district = matchDistrict(address);
  if (!district || district === GENERIC_KERALA.name) return null;
  const locality = firstText(address.town, address.village, address.suburb, address.city, address.hamlet, address.county);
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

function matchDistrict(address: Record<string, string>) {
  const named = String(address.state_district || address.county || "");
  const fromName = alias(named);
  if (fromName) return fromName;
  const state = String(address.state ?? "");
  if (!/kerala/i.test(state)) return null;
  const lat = Number(address.lat);
  const lng = Number(address.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const nearest = nearestDistrict(lat, lng);
  return KERALA_DISTRICTS.some((d) => d.name === nearest.name) ? nearest.name : null;
}

function alias(value: string) {
  const hay = value.toLowerCase();
  return DISTRICT_ALIASES.find(([needle]) => hay.includes(needle))?.[1] ?? null;
}

function firstText(...values: unknown[]) {
  for (const value of values) {
    const text = String(value ?? "").trim();
    if (text) return text;
  }
  return "";
}
