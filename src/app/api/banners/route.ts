import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { featureFlags, liveBanners } from "@/lib/remote-config";

export async function GET() {
  const db = readDb();
  const features = featureFlags(db.settings);
  return NextResponse.json({
    banners: liveBanners(db.banners, features),
    features,
    is_banner_enabled: features.show_offer_banner,
  });
}
