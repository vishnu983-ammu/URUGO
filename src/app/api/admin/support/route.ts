import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { requireAdmin } from "@/lib/session";

export async function GET(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const partnerId = new URL(req.url).searchParams.get("partnerId") ?? "";
  if (partnerId) {
    await updateDb((db) => {
      for (const message of db.supportChats) {
        if (message.partnerId === partnerId && message.senderRole === "partner") message.isRead = true;
      }
    });
  }
  const db = readDb();
  const messages = partnerId ? db.supportChats.filter((message) => message.partnerId === partnerId) : [];
  const threads = new Map<string, { partnerId: string; shopId: string; shopName: string; partnerName: string; lastText: string; lastAt: string; unread: number }>();
  for (const message of db.supportChats) {
    const partner = db.partners.find((item) => item.id === message.partnerId);
    const shop = db.vendors.find((item) => item.id === message.shopId);
    const current = threads.get(message.partnerId) ?? {
      partnerId: message.partnerId,
      shopId: message.shopId,
      shopName: shop?.name ?? "Shop",
      partnerName: partner?.name ?? "Partner",
      lastText: "",
      lastAt: "",
      unread: 0,
    };
    if (message.createdAt >= current.lastAt) {
      current.lastText = message.messageText;
      current.lastAt = message.createdAt;
    }
    if (message.senderRole === "partner" && !message.isRead) current.unread += 1;
    threads.set(message.partnerId, current);
  }
  const list = [...threads.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  return NextResponse.json({
    threads: list,
    messages,
    unread: list.reduce((sum, thread) => sum + thread.unread, 0),
  });
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const partnerId = String(body?.partnerId ?? body?.partner_id ?? "");
  const text = String(body?.message ?? body?.message_text ?? "").trim();
  if (!partnerId || !text || text.length > 1000) return NextResponse.json({ error: "Write a reply" }, { status: 400 });
  const db = readDb();
  const partner = db.partners.find((item) => item.id === partnerId);
  if (!partner) return NextResponse.json({ error: "Partner not found" }, { status: 404 });
  const message = {
    id: newId(),
    partnerId,
    shopId: partner.vendorId,
    senderRole: "super_admin" as const,
    messageText: text,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  await updateDb((store) => {
    store.supportChats.push(message);
  });
  return NextResponse.json({ message });
}
