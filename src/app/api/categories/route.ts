import { NextResponse } from "next/server";
import { sortedCategories } from "@/lib/default-categories";
import { readDb } from "@/lib/db";

export async function GET() {
  return NextResponse.json({ categories: sortedCategories(readDb().categories, true) }, { headers: { "Cache-Control": "private, max-age=120" } });
}
