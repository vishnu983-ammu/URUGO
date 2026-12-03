import type { AppSettings } from "./types";

export const DEFAULT_APP_NAME = "Cherthala Hub";

export function appNameOf(settings?: AppSettings) {
  const name = settings?.appName?.trim();
  return name || DEFAULT_APP_NAME;
}

export type SplashFrequency = "launch" | "session" | "day";

export function splashFrequencyOf(value: unknown): SplashFrequency {
  return value === "launch" || value === "day" || value === "session" ? value : "session";
}

export function splashOf(settings?: AppSettings) {
  const url = settings?.splashVideoUrl?.trim() || "";
  const seconds = Math.round(Number(settings?.splashVideoSeconds ?? 0));
  return {
    appName: appNameOf(settings),
    splashVideoEnabled: settings?.splashVideoEnabled === true && Boolean(url),
    splashVideoUrl: url,
    splashVideoSeconds: Number.isFinite(seconds) ? Math.max(0, Math.min(60, seconds)) : 0,
    splashVideoFrequency: splashFrequencyOf(settings?.splashVideoFrequency),
  };
}

export function splashVideoOk(url: string) {
  if (!url) return true;
  if (url.startsWith("data:video/mp4") || url.startsWith("data:video/webm")) return url.length <= 16_000_000;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
