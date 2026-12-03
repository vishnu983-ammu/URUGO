import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { isJobCategory, isJobShift, jobSettings, knownDistrict, publishWindow } from "@/lib/jobs";
import { requireAdmin } from "@/lib/session";
import type { JobPost } from "@/lib/types";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({
    settings: jobSettings(db.settings),
    posts: db.jobPosts,
    reports: db.jobReports,
  });
}

export async function PATCH(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  if (body.settings === true) {
    const fee = Math.round(Number(body.fee));
    const days = Math.round(Number(body.duration_days ?? body.durationDays));
    const quota = Math.round(Number(body.yearly_free_quota ?? body.yearlyFreeQuota));
    const reports = Math.round(Number(body.report_threshold ?? body.reportThreshold));
    if (!Number.isFinite(fee) || fee < 0) return NextResponse.json({ error: "Enter the job ad fee in rupees." }, { status: 400 });
    if (!Number.isFinite(days) || days < 1 || days > 365) return NextResponse.json({ error: "Duration must be 1 to 365 days." }, { status: 400 });
    if (!Number.isFinite(quota) || quota < 0 || quota > 24) return NextResponse.json({ error: "Yearly free posts must be 0 to 24." }, { status: 400 });
    if (!Number.isFinite(reports) || reports < 1 || reports > 20) return NextResponse.json({ error: "Report threshold must be 1 to 20." }, { status: 400 });
    const period = body.quota_period === "rolling" || body.quotaPeriod === "rolling" ? "rolling" : "calendar";
    await updateDb((db) => {
      const current = jobSettings(db.settings);
      db.settings.jobs = {
        enabled: typeof body.enabled === "boolean" ? body.enabled : current.enabled,
        fee,
        durationDays: days,
        yearlyFreeQuota: quota,
        quotaPeriod: body.quota_period === "rolling" || body.quota_period === "calendar" || body.quotaPeriod === "rolling" || body.quotaPeriod === "calendar" ? period : current.quotaPeriod,
        reportThreshold: reports,
        bannedOwnerIds: current.bannedOwnerIds,
      };
    });
    return NextResponse.json({ ok: true, settings: jobSettings(readDb().settings) });
  }
  const id = String(body.id ?? "");
  const db = readDb();
  const post = db.jobPosts.find((item) => item.id === id);
  if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (body.payment === "approved" || body.payment === "rejected") {
    if (post.status !== "pending_payment") return NextResponse.json({ error: "This payment is already decided." }, { status: 409 });
    await updateDb((store) => {
      const row = store.jobPosts.find((item) => item.id === id);
      if (!row || row.status !== "pending_payment") return;
      if (body.payment === "rejected") {
        row.status = "rejected";
        row.reason = String(body.reason ?? "").trim().slice(0, 240);
        return;
      }
      publishWindow(row);
    });
    return NextResponse.json({ ok: true });
  }
  if (body.ban === true || body.ban === false) {
    await updateDb((store) => {
      const settings = jobSettings(store.settings);
      const ids = new Set(settings.bannedOwnerIds);
      if (body.ban === true) ids.add(post.ownerId);
      else ids.delete(post.ownerId);
      store.settings.jobs = { ...settings, bannedOwnerIds: [...ids] };
      if (body.ban === true) {
        const row = store.jobPosts.find((item) => item.id === id);
        if (row && (row.status === "active" || row.status === "hidden")) {
          row.status = "blocked";
          row.reason = "Poster blocked by Super Admin";
        }
      }
    });
    return NextResponse.json({ ok: true });
  }
  if (body.remove === true) {
    await updateDb((store) => {
      store.jobPosts = store.jobPosts.filter((item) => item.id !== id);
      store.jobReports = store.jobReports.filter((item) => item.jobId !== id);
    });
    return NextResponse.json({ ok: true });
  }
  const status = ["active", "hidden", "blocked", "closed", "rejected"].includes(body.status) ? body.status as JobPost["status"] : "";
  const title = body.title != null ? String(body.title).trim() : post.title;
  const company = body.company != null ? String(body.company).trim() : post.company;
  const location = body.location != null ? String(body.location).trim() : post.location;
  const district = body.district != null ? String(body.district).trim() : post.district;
  const category = body.category != null ? String(body.category) : post.category;
  const shift = body.shift != null ? String(body.shift) : post.shift;
  const salary = body.salary != null ? Math.round(Number(body.salary)) : post.salary;
  const description = body.description != null ? String(body.description).trim() : post.description;
  if (title.length < 2 || company.length < 2 || location.length < 2) return NextResponse.json({ error: "Title, company, and location are required." }, { status: 400 });
  if (!knownDistrict(district) || !isJobCategory(category) || !isJobShift(shift)) return NextResponse.json({ error: "Check the district, category, and shift." }, { status: 400 });
  if (!Number.isFinite(salary) || salary < 1) return NextResponse.json({ error: "Enter the pay in rupees." }, { status: 400 });
  await updateDb((store) => {
    const row = store.jobPosts.find((item) => item.id === id);
    if (!row) return;
    row.title = title;
    row.company = company;
    row.location = location;
    row.district = district;
    row.category = category;
    row.shift = shift;
    row.salary = salary;
    row.qualification = body.qualification != null ? String(body.qualification).trim() : row.qualification;
    row.description = description;
    row.phone = body.phone != null ? String(body.phone).replace(/\D/g, "") : row.phone;
    row.whatsapp = body.whatsapp != null ? String(body.whatsapp).replace(/\D/g, "") : row.whatsapp;
    if (status) {
      row.status = status;
      row.reason = status === "active" ? "" : String(body.reason ?? row.reason ?? "").trim().slice(0, 240);
      if (status === "active" && !row.expiresAt) publishWindow(row);
    }
  });
  return NextResponse.json({ ok: true });
}
