import { NextResponse } from "next/server";
import { fetchLatestAndroidRelease } from "@/lib/android-release";
import { readDb, updateDb } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/session";
import type { AndroidBuilds, AndroidBuildStatus, AppSettings } from "@/lib/types";

const EMPTY: AndroidBuilds = {
  version: "1.0",
  builtAt: "",
  status: "unavailable",
  apkUrl: "",
  aabUrl: "",
};

function publicBuilds(settings: AppSettings): AndroidBuilds {
  const raw = settings.androidBuilds;
  return {
    version: raw?.version?.trim() || EMPTY.version,
    builtAt: raw?.builtAt || "",
    status: raw?.status === "ready" ? "ready" : "unavailable",
    apkUrl: raw?.apkUrl || "",
    aabUrl: raw?.aabUrl || "",
    manual: raw?.manual === true,
  };
}

function httpUrl(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length > 2000) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function GET() {
  if (!(await requireSuperAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const saved = publicBuilds(readDb().settings);
  const remote = await fetchLatestAndroidRelease();
  if (saved.manual) {
    return NextResponse.json({ ...saved, source: "manual", githubMessage: remote.ok ? "" : remote.error });
  }
  if (remote.ok) return NextResponse.json({ ...remote.builds, source: "github", githubMessage: "" });
  return NextResponse.json({ ...saved, source: "saved", githubMessage: remote.error });
}

export async function PATCH(req: Request) {
  if (!(await requireSuperAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  if (body.fetch === true) {
    const remote = await fetchLatestAndroidRelease();
    if (!remote.ok) return NextResponse.json({ error: remote.error }, { status: 404 });
    await updateDb((db) => {
      db.settings.androidBuilds = remote.builds;
    });
    return NextResponse.json({ ...remote.builds, source: "github", githubMessage: "" });
  }
  const version = typeof body.version === "string" ? body.version.trim().slice(0, 40) : "";
  if (!version) return NextResponse.json({ error: "Enter a build version." }, { status: 400 });
  const status: AndroidBuildStatus | null = body.status === "ready" || body.status === "unavailable" ? body.status : null;
  if (!status) return NextResponse.json({ error: "Choose whether this build is ready." }, { status: 400 });
  const builtAtRaw = typeof body.builtAt === "string" ? body.builtAt.trim() : "";
  const builtAt = builtAtRaw ? new Date(builtAtRaw).toISOString() : "";
  if (builtAtRaw && Number.isNaN(Date.parse(builtAtRaw))) {
    return NextResponse.json({ error: "Enter a valid build date." }, { status: 400 });
  }
  const apkUrl = httpUrl(body.apkUrl);
  const aabUrl = httpUrl(body.aabUrl);
  if (apkUrl == null || aabUrl == null) {
    return NextResponse.json({ error: "Use an http or https link for each file, or leave it blank." }, { status: 400 });
  }
  const next: AndroidBuilds = { version, builtAt, status, apkUrl, aabUrl, manual: true };
  await updateDb((db) => {
    db.settings.androidBuilds = next;
  });
  return NextResponse.json({ ...next, source: "manual", githubMessage: "" });
}
