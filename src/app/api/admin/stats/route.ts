import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { bannerIsLive } from "@/lib/remote-config";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({
    customers: db.customers.length,
    approved: db.vendors.filter((v) => v.status === "approved").length,
    pending:
      db.vendors.filter((v) => v.status === "pending").length
      + db.freelancers.filter((person) => person.status === "pending").length
      + db.partnerRequests.filter((item) => item.status === "pending").length
      + db.loyaltyClaims.filter((item) => item.status === "pending").length
      + db.photoUpgrades.filter((item) => item.status === "pending_approval").length,
    banners: db.banners.filter((banner) => bannerIsLive(banner)).length,
    notifications: db.notifications.length,
    categories: db.categories.filter((c) => c.active).length,
    movingBannerEnabled: db.settings.movingBannerEnabled,
  });
}
