import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId, newToken } from "@/lib/hash";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const db = readDb();
  const customer = db.customers.find((c) => c.email === email);
  const partner = db.partners.find((p) => p.email === email);
  const account = customer ? { role: "customer" as const, id: customer.id } : partner ? { role: "partner" as const, id: partner.id } : null;
  if (!account) return NextResponse.json({ ok: true, resetPath: null });
  const token = newToken();
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await updateDb((store) => {
    store.passwordResets.push({
      id: newId(),
      role: account.role,
      userId: account.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 1000 * 60 * 30).toISOString(),
      used: false,
    });
  });
  return NextResponse.json({
    ok: true,
    resetPath: `/reset?token=${token}`,
    note: "Email delivery is not configured on this server. Use this reset link within 30 minutes.",
  });
}
