import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { FEATURE_KEYS, featureFlags } from "@/lib/remote-config";
import { requireAdmin } from "@/lib/session";
import type { FeatureFlags } from "@/lib/types";

function payload(settings: ReturnType<typeof readDb>["settings"]) {
  const features = featureFlags(settings);
  return {
    movingBannerEnabled: features.show_offer_banner,
    is_banner_enabled: features.show_offer_banner,
    features,
  };
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(payload(readDb().settings));
}

export async function PATCH(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  let error = "";
  await updateDb((db) => {
    const features: FeatureFlags = featureFlags(db.settings);
    let seen = false;
    if (body.features && typeof body.features === "object") {
      for (const key of FEATURE_KEYS) {
        if (typeof body.features[key] === "boolean") {
          features[key] = body.features[key];
          seen = true;
        }
      }
    }
    const legacy = body.movingBannerEnabled ?? body.is_banner_enabled ?? body.banner_active;
    if (typeof legacy === "boolean") {
      features.show_offer_banner = legacy;
      seen = true;
    }
    if (typeof body.key === "string" && typeof body.value === "boolean" && (FEATURE_KEYS as readonly string[]).includes(body.key)) {
      features[body.key as keyof FeatureFlags] = body.value;
      seen = true;
    }
    if (!seen) {
      error = "toggle";
      return;
    }
    db.settings.features = features;
    db.settings.movingBannerEnabled = features.show_offer_banner;
  });
  if (error) return NextResponse.json({ error: "Send a feature toggle" }, { status: 400 });
  return NextResponse.json(payload(readDb().settings));
}
