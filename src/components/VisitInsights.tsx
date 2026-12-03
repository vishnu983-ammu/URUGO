"use client";

import { useEffect, useState } from "react";
import { cachedGet } from "@/lib/client-cache";

export type VisitMonth = { month: string; label: string; views: number };
export type VisitStat = { thisMonth: number; months: VisitMonth[]; items: { id: string; title: string; thisMonth: number; months: VisitMonth[] }[] };

function Card({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-[#f4f7fb] px-2 py-3 text-center">
      <p className="text-2xl font-black text-[#102a56]">{value}</p>
      <p className="mt-1 text-[11px] font-semibold leading-4 text-slate-600">{label}</p>
    </div>
  );
}

function Earlier({ stat }: { stat: VisitStat }) {
  if (stat.months.length === 0) return null;
  return (
    <ul className="mt-2 grid gap-1 text-xs text-slate-600">
      {stat.months.map((month) => <li key={month.month} className="flex justify-between"><span>{month.label}</span><span className="font-bold text-[#102a56]">{month.views}</span></li>)}
    </ul>
  );
}

export function VisitInsights({ profile, offers, jobs }: { profile: VisitStat; offers: VisitStat; jobs: VisitStat }) {
  return (
    <section className="mb-3 rounded-3xl bg-white p-3 shadow-sm">
      <h2 className="text-sm font-bold">Analytics</h2>
      <p className="mt-1 text-[11px] leading-4 text-slate-500">Visit counts only. Names and phone numbers of viewers are never stored.</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Card label="Profile views this month" value={profile.thisMonth} />
        <Card label="Offer views" value={offers.thisMonth} />
        <Card label="Job vacancy views" value={jobs.thisMonth} />
      </div>
      <Earlier stat={profile} />
      {jobs.items.length > 0 ? (
        <ul className="mt-3 grid gap-1 border-t pt-2 text-xs">
          {jobs.items.map((item) => <li key={item.id} className="flex justify-between gap-2"><span className="truncate">{item.title}</span><span className="shrink-0 font-bold">{item.thisMonth} this month</span></li>)}
        </ul>
      ) : null}
    </section>
  );
}

export function VisitCountLine({ label, value }: { label: string; value: number | undefined }) {
  return <p className="mt-1 text-xs font-semibold text-slate-500">{label}: {value ?? 0} this month</p>;
}

export function useOwnedVisits(enabled = true) {
  const [stats, setStats] = useState<{ profile: VisitStat; offers: VisitStat; jobs: VisitStat; ads: VisitStat } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let stop = false;
    cachedGet<typeof stats>("/api/analytics/mine", 45_000, null)
      .then((body) => { if (!stop && body) setStats(body); })
      .catch(() => undefined);
    return () => { stop = true; };
  }, [enabled]);
  return stats;
}
