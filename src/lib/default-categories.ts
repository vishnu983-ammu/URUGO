import { defaultMode } from "./catalog";
import type { Category } from "./types";

export function defaultCategories(): Category[] {
  const rows: Category[] = [
    { id: "cat-supermarkets", name: "Supermarkets", slug: "supermarkets", malayalam: "സൂപ്പർമാർക്കറ്റ്", icon: "cart", image: "", color: "#0F6B4C", displayOrder: 1, active: true },
    { id: "cat-freelancer", name: "Freelancer", slug: "freelancer", malayalam: "ഫ്രീലാൻസർ", icon: "wrench", image: "", color: "#0E7490", displayOrder: 2, active: true },
    { id: "cat-real-estate", name: "Real Estate", slug: "real-estate", malayalam: "റിയൽ എസ്റ്റേറ്റ്", icon: "bed", image: "", color: "#1E4D8C", displayOrder: 3, active: true },
    { id: "cat-buy-sell", name: "Buy & Sell", slug: "buy-sell", malayalam: "വാങ്ങലും വിൽക്കലും", icon: "tag", image: "", color: "#B45309", displayOrder: 3.5, active: true },
    { id: "cat-travel", name: "Travel Agencies", slug: "travel-agencies", malayalam: "യാത്രാ ഏജൻസി", icon: "plane", image: "", color: "#0E7490", displayOrder: 3.6, active: true },
    { id: "cat-nearest-vehicles", name: "Taxi & Auto", slug: "nearest-vehicles", malayalam: "ടാക്സി & ഓട്ടോ", icon: "car", image: "", color: "#2457A6", displayOrder: 3.7, active: true },
    { id: "cat-matrimony", name: "Matrimony", slug: "matrimony", malayalam: "വിവാഹം", icon: "heart", image: "", color: "#BE185D", displayOrder: 3.8, active: true },
    { id: "cat-job-vacancies", name: "Job Vacancies", slug: "job-vacancies", malayalam: "ജോലി ഒഴിവുകൾ", icon: "briefcase", image: "", color: "#0F766E", displayOrder: 3.9, active: true },
    { id: "cat-electrician", name: "Electrician", slug: "electrician", malayalam: "ഇലക്‌ട്രീഷ്യൻ", icon: "bolt", image: "", color: "#C45C26", displayOrder: 2, active: false },
    { id: "cat-plumber", name: "Plumber", slug: "plumber", malayalam: "പ്ലംബർ", icon: "drop", image: "", color: "#1B6B93", displayOrder: 3, active: false },
    { id: "cat-stationery", name: "Stationery", slug: "stationery", malayalam: "സ്റ്റേഷനറി", icon: "pen", image: "", color: "#5B4B8A", displayOrder: 4, active: true },
    { id: "cat-solar", name: "Solar", slug: "solar", malayalam: "സോളാർ", icon: "sun", image: "", color: "#D4A017", displayOrder: 5, active: true },
    { id: "cat-hospitals", name: "Hospitals", slug: "hospitals", malayalam: "ആശുപത്രി", icon: "hospital", image: "", color: "#0B63CE", displayOrder: 6, active: true },
    { id: "cat-blood-donors", name: "Blood Donors", slug: "blood-donors", malayalam: "രക്തദാതാക്കൾ", icon: "heart", image: "", color: "#C23B4A", displayOrder: 7, active: true },
    { id: "cat-restaurants", name: "Restaurants", slug: "restaurants", malayalam: "റെസ്റ്റോറന്റ്", icon: "utensils", image: "", color: "#E07A2F", displayOrder: 8, active: true },
    { id: "cat-shops", name: "Shops", slug: "shops", malayalam: "കടകൾ", icon: "bag", image: "", color: "#1B6B93", displayOrder: 9, active: true },
    { id: "cat-pharmacies", name: "Pharmacies", slug: "pharmacies", malayalam: "ഫാർമസി", icon: "pill", image: "", color: "#12856A", displayOrder: 10, active: true },
    { id: "cat-hotels", name: "Hotels", slug: "hotels", malayalam: "ഹോട്ടൽ", icon: "bed", image: "", color: "#3D4F9F", displayOrder: 11, active: true },
    { id: "cat-automobiles", name: "Automobiles", slug: "automobiles", malayalam: "വാഹനങ്ങൾ", icon: "car", image: "", color: "#2457A6", displayOrder: 12, active: true },
    { id: "cat-services", name: "Services", slug: "services", malayalam: "സേവനങ്ങൾ", icon: "wrench", image: "", color: "#0E7490", displayOrder: 13, active: true },
    { id: "cat-wellness", name: "Wellness", slug: "wellness", malayalam: "ആരോഗ്യം", icon: "leaf", image: "", color: "#0F8A6A", displayOrder: 14, active: true },
    { id: "cat-petrol", name: "Petrol Pumps", slug: "petrol-pumps", malayalam: "പെട്രോൾ പമ്പ്", icon: "car", image: "", color: "#B45309", displayOrder: 15, active: true },
    { id: "cat-beauty", name: "Beauty Parlours", slug: "beauty-parlours", malayalam: "ബ്യൂട്ടി പാർലർ", icon: "heart", image: "", color: "#BE185D", displayOrder: 16, active: true },
    { id: "cat-coffee", name: "Coffee Shops", slug: "coffee-shops", malayalam: "കാപ്പി", icon: "bag", image: "", color: "#7C4A2D", displayOrder: 17, active: true },
    { id: "cat-bakeries", name: "Bakeries", slug: "bakeries", malayalam: "ബേക്കറി", icon: "utensils", image: "", color: "#C2410C", displayOrder: 18, active: true },
    { id: "cat-electronics", name: "Electronics", slug: "electronics", malayalam: "ഇലക്ട്രോണിക്സ്", icon: "bolt", image: "", color: "#1D4ED8", displayOrder: 19, active: true },
    { id: "cat-hardware", name: "Hardware", slug: "hardware", malayalam: "ഹാർഡ്‌വെയർ", icon: "wrench", image: "", color: "#334155", displayOrder: 20, active: true },
  ];
  return rows.map((row) => ({ ...row, mode: defaultMode(row.slug) }));
}

export function sortedCategories(list: Category[], activeOnly = false) {
  return [...list]
    .filter((c) => (activeOnly ? c.active : true))
    .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
}
