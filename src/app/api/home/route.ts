import { NextResponse } from "next/server";
import { sortedCategories } from "@/lib/default-categories";
import { readDb } from "@/lib/db";
import { WORKER_CATEGORY_SLUGS } from "@/lib/freelancers";
import { featureFlags, liveBanners } from "@/lib/remote-config";

export async function GET() {
  const db = readDb();
  const features = featureFlags(db.settings);
  const banners = liveBanners(db.banners, features);
  return NextResponse.json({
    categories: sortedCategories(db.categories, true).filter((category) => !WORKER_CATEGORY_SLUGS.includes(category.slug)),
    banners,
    features,
    is_banner_enabled: features.show_offer_banner,
  });
}
