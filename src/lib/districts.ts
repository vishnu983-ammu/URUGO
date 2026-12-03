import type { DistrictHero } from "./types";

export type DistrictCatalog = {
  name: string;
  lat: number;
  lng: number;
  image: string;
};

const photo = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=70`;

export const GENERIC_KERALA: DistrictCatalog = {
  name: "Kerala",
  lat: 10.85,
  lng: 76.27,
  image: photo("photo-1602216056096-3b40cc0c9944"),
};

export const KERALA_DISTRICTS: DistrictCatalog[] = [
  { name: "Thiruvananthapuram", lat: 8.5241, lng: 76.9366, image: photo("photo-1507525428034-b723cf961d3e") },
  { name: "Kollam", lat: 8.8932, lng: 76.6141, image: photo("photo-1476514525535-07fb3b4ae5f1") },
  { name: "Pathanamthitta", lat: 9.2648, lng: 76.787, image: photo("photo-1441974231531-c6227db76b6e") },
  { name: "Alappuzha", lat: 9.4981, lng: 76.3388, image: photo("photo-1593693397690-362cb9666fc2") },
  { name: "Kottayam", lat: 9.5916, lng: 76.5222, image: photo("photo-1501785888041-af3ef285b470") },
  { name: "Idukki", lat: 9.9189, lng: 77.1025, image: photo("photo-1506905925346-21bda4d32df4") },
  { name: "Ernakulam", lat: 9.9816, lng: 76.2999, image: photo("photo-1480714378408-67cf0d13bc1b") },
  { name: "Thrissur", lat: 10.5276, lng: 76.2144, image: photo("photo-1548013146-72479768bada") },
  { name: "Palakkad", lat: 10.7867, lng: 76.6548, image: photo("photo-1464822759023-fed622ff2c3b") },
  { name: "Malappuram", lat: 11.051, lng: 76.0711, image: photo("photo-1500530855697-b586d89ba3ee") },
  { name: "Kozhikode", lat: 11.2588, lng: 75.7804, image: photo("photo-1519046904884-53103b34b206") },
  { name: "Wayanad", lat: 11.6854, lng: 76.132, image: photo("photo-1432405972618-c60b0225b8f9") },
  { name: "Kannur", lat: 11.8745, lng: 75.3704, image: photo("photo-1471922694854-ff1b63b20054") },
  { name: "Kasaragod", lat: 12.4996, lng: 74.9869, image: photo("photo-1555881400-74d7acaacd8b") },
];

const DISTRICT_ALIASES: [string, string][] = [
  ["thiruvananthapuram", "Thiruvananthapuram"],
  ["trivandrum", "Thiruvananthapuram"],
  ["pathanamthitta", "Pathanamthitta"],
  ["alappuzha", "Alappuzha"],
  ["alleppey", "Alappuzha"],
  ["aleppey", "Alappuzha"],
  ["cherthala", "Alappuzha"],
  ["kanjikkuzhi", "Alappuzha"],
  ["mararikulam", "Alappuzha"],
  ["kottayam", "Kottayam"],
  ["ernakulam", "Ernakulam"],
  ["cochin", "Ernakulam"],
  ["kochi", "Ernakulam"],
  ["thrissur", "Thrissur"],
  ["trichur", "Thrissur"],
  ["palakkad", "Palakkad"],
  ["palghat", "Palakkad"],
  ["malappuram", "Malappuram"],
  ["kozhikode", "Kozhikode"],
  ["calicut", "Kozhikode"],
  ["kasaragod", "Kasaragod"],
  ["kasargod", "Kasaragod"],
  ["kollam", "Kollam"],
  ["quilon", "Kollam"],
  ["idukki", "Idukki"],
  ["wayanad", "Wayanad"],
  ["kannur", "Kannur"],
  ["cannanore", "Kannur"],
];

export function canonicalDistrict(value: string) {
  const hay = value.trim().toLowerCase();
  if (!hay) return "";
  const exact = KERALA_DISTRICTS.find((item) => item.name.toLowerCase() === hay);
  if (exact) return exact.name;
  return DISTRICT_ALIASES.find(([needle]) => hay === needle || hay.includes(needle))?.[1] ?? "";
}

export function sameDistrict(left: string, right: string) {
  const a = canonicalDistrict(left);
  const b = canonicalDistrict(right);
  return Boolean(a) && a === b;
}

export function coordinatesDistrict(lat: number, lng: number) {
  const nearest = nearestDistrict(lat, lng);
  return nearest.name === GENERIC_KERALA.name ? "" : nearest.name;
}

export function textOrCoordinatesDistrict(text: string, lat?: number, lng?: number) {
  return canonicalDistrict(text) || (Number.isFinite(lat) && Number.isFinite(lng) ? coordinatesDistrict(lat as number, lng as number) : "");
}

export function catalogFor(name: string) {
  return KERALA_DISTRICTS.find((d) => d.name === canonicalDistrict(name)) ?? GENERIC_KERALA;
}

export function nearestDistrict(lat: number, lng: number) {
  if (lat < 8.15 || lat > 12.85 || lng < 74.5 || lng > 77.6) return GENERIC_KERALA;
  let best = KERALA_DISTRICTS[0];
  let bestScore = Number.POSITIVE_INFINITY;
  for (const district of KERALA_DISTRICTS) {
    const score = (district.lat - lat) ** 2 + (district.lng - lng) ** 2;
    if (score < bestScore) {
      best = district;
      bestScore = score;
    }
  }
  return best;
}

export function resolveHero(name: string, heroes: DistrictHero[]) {
  const catalog = catalogFor(name);
  const hero = heroes.find((item) => item.district === name);
  const now = Date.now();
  if (hero?.seasonalActive && hero.seasonalImage) {
    const start = hero.seasonalStartsAt ? Date.parse(hero.seasonalStartsAt) : Number.NEGATIVE_INFINITY;
    const end = hero.seasonalEndsAt ? Date.parse(hero.seasonalEndsAt) : Number.POSITIVE_INFINITY;
    if (now >= start && now <= end) return { image: hero.seasonalImage, source: "seasonal" as const };
  }
  if (hero?.active && hero.customImage) return { image: hero.customImage, source: "custom" as const };
  if (catalog.image) return { image: catalog.image, source: "default" as const };
  return { image: GENERIC_KERALA.image, source: "generic" as const };
}

export function emptyHero(name: string): DistrictHero {
  return {
    district: name,
    customImage: "",
    active: false,
    seasonalImage: "",
    seasonalStartsAt: "",
    seasonalEndsAt: "",
    seasonalActive: false,
  };
}
