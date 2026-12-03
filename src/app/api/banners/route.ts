import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { bannersForDistrict, featureFlags } from "@/lib/remote-config";

export async function GET(req: Request) {
  const db = readDb();
  const features = featureFlags(db.settings);
  const district = new URL(req.url).searchParams.get("district") || "";
  return NextResponse.json({
    banners: bannersForDistrict(db.banners, features, db.vendors, district),
    features,
    is_banner_enabled: features.show_offer_banner,
  });
}
