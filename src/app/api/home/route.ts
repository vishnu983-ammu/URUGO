import { NextResponse } from "next/server";
import { sortedCategories } from "@/lib/default-categories";
import { readDb } from "@/lib/db";
import { WORKER_CATEGORY_SLUGS } from "@/lib/freelancers";
import { loyaltyEnabled } from "@/lib/loyalty";
import { bannersForDistrict, featureFlags } from "@/lib/remote-config";

export async function GET(req: Request) {
  const db = readDb();
  const features = featureFlags(db.settings);
  const district = new URL(req.url).searchParams.get("district") || "";
  const banners = bannersForDistrict(db.banners, features, db.vendors, district);
  return NextResponse.json({
    categories: sortedCategories(db.categories, true).filter((category) => !WORKER_CATEGORY_SLUGS.includes(category.slug)),
    banners,
    features,
    loyaltyPointsEnabled: loyaltyEnabled(db.settings),
    is_banner_enabled: features.show_offer_banner,
  });
}
