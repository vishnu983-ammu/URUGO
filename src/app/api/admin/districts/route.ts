import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { GENERIC_KERALA, KERALA_DISTRICTS, resolveHero } from "@/lib/districts";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Admin only" }, { status: 401 });
  const db = readDb();
  const districts = KERALA_DISTRICTS.map((district) => {
    const stored = db.districtHeroes.find((hero) => hero.district === district.name);
    return {
      ...stored,
      district: district.name,
      defaultImage: district.image,
      preview: resolveHero(district.name, db.districtHeroes),
    };
  });
  return NextResponse.json({ districts, genericImage: GENERIC_KERALA.image });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Admin only" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const district = String(body?.district ?? "");
  if (!KERALA_DISTRICTS.some((item) => item.name === district)) {
    return NextResponse.json({ error: "Choose a Kerala district" }, { status: 400 });
  }
  const customImage = String(body?.customImage ?? "").slice(0, 1_500_000);
  const seasonalImage = String(body?.seasonalImage ?? "").slice(0, 1_500_000);
  await updateDb((db) => {
    const hero = db.districtHeroes.find((item) => item.district === district);
    if (!hero) return;
    hero.customImage = customImage;
    hero.active = Boolean(body?.active) && customImage.length > 0;
    hero.seasonalImage = seasonalImage;
    hero.seasonalStartsAt = String(body?.seasonalStartsAt ?? "").slice(0, 30);
    hero.seasonalEndsAt = String(body?.seasonalEndsAt ?? "").slice(0, 30);
    hero.seasonalActive = Boolean(body?.seasonalActive) && seasonalImage.length > 0;
  });
  return NextResponse.json({ ok: true });
}
