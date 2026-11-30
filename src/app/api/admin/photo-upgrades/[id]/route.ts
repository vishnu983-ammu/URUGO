import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const decision = body?.status === "approved" || body?.status === "rejected" ? body.status : "";
  if (!decision) return NextResponse.json({ error: "Choose approve or reject" }, { status: 400 });
  const current = readDb().photoUpgrades.find((item) => item.id === id);
  if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (current.status !== "pending_approval") return NextResponse.json({ error: "This request is already decided" }, { status: 409 });
  await updateDb((db) => {
    const request = db.photoUpgrades.find((item) => item.id === id);
    if (!request) return;
    request.status = decision;
    request.decidedAt = new Date().toISOString();
    if (decision !== "approved") return;
    const quota = request.requestedQuota || db.settings.media.proPhotoLimit;
    if (request.targetType === "freelancer") {
      const person = db.freelancers.find((item) => item.id === request.targetId);
      if (person) person.photoQuota = request.kind === "products" ? person.photoQuota : quota;
    } else {
      const shop = db.vendors.find((item) => item.id === request.targetId);
      if (!shop) return;
      if (request.kind === "products") shop.productQuota = quota;
      else shop.photoQuota = quota;
    }
  });
  return NextResponse.json({ ok: true });
}
