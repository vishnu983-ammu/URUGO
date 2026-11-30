import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { updateDb } from "@/lib/db";
import { hashPassword } from "@/lib/hash";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const token = String(body?.token ?? "");
  const password = String(body?.password ?? "");
  if (password.length < 6) return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
  const tokenHash = createHash("sha256").update(token).digest("hex");
  let error = "";
  await updateDb((db) => {
    const reset = db.passwordResets.find((item) => item.tokenHash === tokenHash && !item.used);
    if (!reset || Date.parse(reset.expiresAt) < Date.now()) {
      error = "This reset link is invalid or expired";
      return;
    }
    const passwordHash = hashPassword(password);
    if (reset.role === "customer") {
      const user = db.customers.find((c) => c.id === reset.userId);
      if (!user) {
        error = "Account not found";
        return;
      }
      user.passwordHash = passwordHash;
    } else {
      const user = db.partners.find((p) => p.id === reset.userId);
      if (!user) {
        error = "Account not found";
        return;
      }
      user.passwordHash = passwordHash;
    }
    reset.used = true;
  });
  if (error) return NextResponse.json({ error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
