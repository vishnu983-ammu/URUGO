import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";

export async function GET() {
  const media = readDb().settings.media;
  return NextResponse.json({
    freePhotoLimit: media.freePhotoLimit,
    proPhotoLimit: media.proPhotoLimit,
    paymentQrUrl: media.paymentQrUrl,
    paymentNote: media.paymentNote,
  });
}
