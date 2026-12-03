import { NextResponse } from "next/server";
import { readDb, updateDb } from "@/lib/db";
import { newId } from "@/lib/hash";
import { jobSettings } from "@/lib/jobs";
import { getSession } from "@/lib/session";
import type { JobReport, JobReportReason } from "@/lib/types";

const REASONS = new Set(["money", "fake", "spam"]);

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "customer" && session.role !== "partner")) return NextResponse.json({ error: "Sign in to report a job." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const jobId = String(body?.job_id ?? body?.jobId ?? "");
  const reason = String(body?.reason ?? "") as JobReportReason;
  if (!REASONS.has(reason)) return NextResponse.json({ error: "Choose a report reason." }, { status: 400 });
  const db = readDb();
  const job = db.jobPosts.find((item) => item.id === jobId && item.status === "active");
  if (!job) return NextResponse.json({ error: "That job is no longer listed." }, { status: 404 });
  if (job.ownerId === session.userId) return NextResponse.json({ error: "You cannot report your own job." }, { status: 403 });
  if (db.jobReports.some((item) => item.jobId === jobId && item.reporterId === session.userId)) return NextResponse.json({ error: "You have already reported this job." }, { status: 409 });
  const report: JobReport = { id: newId(), jobId, reporterId: session.userId, reason, createdAt: new Date().toISOString() };
  const threshold = jobSettings(db.settings).reportThreshold;
  await updateDb((store) => {
    store.jobReports.push(report);
    const row = store.jobPosts.find((item) => item.id === jobId);
    if (!row || row.status !== "active") return;
    row.reportCount += 1;
    if (row.reportCount >= threshold) {
      row.status = "hidden";
      row.reason = `Auto-hidden after ${row.reportCount} reports`;
    }
  });
  return NextResponse.json({ ok: true });
}
