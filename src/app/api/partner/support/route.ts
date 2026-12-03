import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requirePartner } from "@/lib/session";

export async function GET(req: Request) {
  const auth = await requirePartner();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const open = new URL(req.url).searchParams.get("open") === "1";
  if (open) {
    await updateDb((db) => {
      for (const message of db.supportChats) {
        if (message.partnerId === auth.partner.id && message.senderRole === "super_admin") message.isRead = true;
      }
    });
  }
  const messages = readDb().supportChats.filter((message) => message.partnerId === auth.partner.id);
  return NextResponse.json({
    messages,
    unread: messages.filter((message) => message.senderRole === "super_admin" && !message.isRead).length,
  });
}

export async function POST(req: Request) {
  const auth = await requirePartner();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const text = String(body?.message ?? body?.message_text ?? "").trim();
  if (!text || text.length > 1000) return NextResponse.json({ error: "Write a message" }, { status: 400 });
  const message = {
    id: newId(),
    partnerId: auth.partner.id,
    shopId: auth.vendor.id,
    senderRole: "partner" as const,
    messageText: text,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  await updateDb((db) => {
    db.supportChats.push(message);
  });
  return NextResponse.json({ message });
}
