import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { FESTIVAL_THEME_IDS, isFestivalThemeId, storedFestival } from "@/lib/festival";
import { requireAdmin } from "@/lib/session";
import type { FestivalThemeId } from "@/lib/types";

function payload() {
  const settings = readDb().settings;
  const stored = storedFestival(settings);
  const heroes = Object.fromEntries(FESTIVAL_THEME_IDS.map((id) => [id, settings.festivalHeroes?.[id] ?? ""])) as Record<FestivalThemeId, string>;
  return {
    festivalThemeEnabled: stored.enabled,
    activeFestivalTheme: stored.theme,
    heroes,
  };
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(payload());
}

export async function PATCH(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  const enabled = body.festivalThemeEnabled ?? body.festival_theme_enabled;
  const theme = body.activeFestivalTheme ?? body.active_festival_theme;
  const heroTheme = body.heroTheme ?? body.hero_theme;
  const heroImage = body.heroImage ?? body.hero_image;
  if (enabled !== undefined && typeof enabled !== "boolean") {
    return NextResponse.json({ error: "Festival theme switch must be on or off" }, { status: 400 });
  }
  if (theme !== undefined && !isFestivalThemeId(theme)) {
    return NextResponse.json({ error: "Choose a festival theme" }, { status: 400 });
  }
  if (heroTheme !== undefined && (!isFestivalThemeId(heroTheme) || typeof heroImage !== "string")) {
    return NextResponse.json({ error: "Choose an occasion and an image" }, { status: 400 });
  }
  if (typeof heroImage === "string" && heroImage.length > 1_500_000) {
    return NextResponse.json({ error: "Hero image is too large" }, { status: 400 });
  }
  if (enabled === undefined && theme === undefined && heroTheme === undefined) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }
  await updateDb((db) => {
    if (typeof enabled === "boolean") db.settings.festivalThemeEnabled = enabled;
    if (isFestivalThemeId(theme)) db.settings.activeFestivalTheme = theme;
    if (isFestivalThemeId(heroTheme) && typeof heroImage === "string") {
      const next = { ...(db.settings.festivalHeroes ?? {}) };
      const image = heroImage.trim();
      if (image) next[heroTheme] = image;
      else delete next[heroTheme];
      db.settings.festivalHeroes = next;
    }
  });
  return NextResponse.json(payload());
}
