import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { publicFestival } from "@/lib/festival";

export async function GET() {
  return NextResponse.json(publicFestival(readDb().settings), { headers: { "Cache-Control": "private, max-age=30" } });
}
