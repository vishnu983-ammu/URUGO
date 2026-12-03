import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { FEATURE_KEYS, featureFlags } from "@/lib/remote-config";
import { requireAdmin } from "@/lib/session";
import { splashFrequencyOf, splashOf, splashVideoOk } from "@/lib/branding";
import type { FeatureFlags } from "@/lib/types";

function payload(settings: ReturnType<typeof readDb>["settings"]) {
  const features = featureFlags(settings);
  return {
    movingBannerEnabled: features.show_offer_banner,
    is_banner_enabled: features.show_offer_banner,
    features,
    ...splashOf(settings),
    appName: settings.appName?.trim() || "",
    splashVideoEnabled: settings.splashVideoEnabled === true,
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
  const nextUrl = typeof body.splash_video_url === "string" || typeof body.splashVideoUrl === "string"
    ? String(body.splash_video_url ?? body.splashVideoUrl).trim()
    : null;
  if (nextUrl != null && !splashVideoOk(nextUrl)) {
    return NextResponse.json({ error: "Use an MP4 or WebM file, or an http(s) video URL." }, { status: 400 });
  }
  const hasSeconds = body.splash_video_seconds != null || body.splashVideoSeconds != null;
  const nextSeconds = hasSeconds ? Math.round(Number(body.splash_video_seconds ?? body.splashVideoSeconds)) : null;
  if (nextSeconds != null && (!Number.isFinite(nextSeconds) || nextSeconds < 0 || nextSeconds > 60)) {
    return NextResponse.json({ error: "Duration must be from 0 to 60 seconds. Use 0 to play until the video ends." }, { status: 400 });
  }
  const frequencyRaw = body.splash_video_frequency ?? body.splashVideoFrequency;
  if (frequencyRaw != null && !["launch", "session", "day"].includes(String(frequencyRaw))) {
    return NextResponse.json({ error: "Choose every launch, once per session, or once per day." }, { status: 400 });
  }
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
    if (seen) {
      db.settings.features = features;
      db.settings.movingBannerEnabled = features.show_offer_banner;
    }
    if (typeof body.app_name === "string" || typeof body.appName === "string") {
      db.settings.appName = String(body.app_name ?? body.appName).trim().slice(0, 40);
      seen = true;
    }
    if (typeof body.splash_video_enabled === "boolean" || typeof body.splashVideoEnabled === "boolean") {
      db.settings.splashVideoEnabled = body.splash_video_enabled === true || body.splashVideoEnabled === true;
      seen = true;
    }
    if (typeof body.splash_video_url === "string" || typeof body.splashVideoUrl === "string") {
      db.settings.splashVideoUrl = nextUrl || "";
      seen = true;
    }
    if (nextSeconds != null) {
      db.settings.splashVideoSeconds = nextSeconds;
      seen = true;
    }
    if (frequencyRaw != null) {
      db.settings.splashVideoFrequency = splashFrequencyOf(frequencyRaw);
      seen = true;
    }
    if (db.settings.splashVideoEnabled && !db.settings.splashVideoUrl?.trim()) {
      db.settings.splashVideoEnabled = false;
      error = "Add a video before turning the opening animation on.";
      return;
    }
    if (!seen && !error) error = "toggle";
  });
  if (error === "toggle") return NextResponse.json({ error: "Send a feature toggle" }, { status: 400 });
  if (error) return NextResponse.json({ error }, { status: 400 });
  return NextResponse.json(payload(readDb().settings));
}
