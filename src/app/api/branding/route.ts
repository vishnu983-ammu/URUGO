import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { splashOf } from "@/lib/branding";

export async function GET() {
  return NextResponse.json(splashOf(readDb().settings), { headers: { "Cache-Control": "private, max-age=60" } });
}
