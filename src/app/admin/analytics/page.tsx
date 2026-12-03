"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";

type Series = {
  labels: string[];
  users: { signups: number[]; active: number[] };
  partners: { active: number[]; posted: number[]; engagement: number[] };
};

type Payload = { weekly: Series; monthly: Series; yearly: Series };

const RANGES = [
  ["weekly", "Weekly"],
  ["monthly", "Monthly"],
  ["yearly", "Yearly"],
] as const;

function Chart({ title, note, labels, series }: { title: string; note: string; labels: string[]; series: { name: string; color: string; values: number[] }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...series.flatMap((item) => item.values));
  const empty = series.every((item) => item.values.every((value) => value === 0));
  const width = 640;
  const height = 220;
  const pad = 28;
  const group = (width - pad * 2) / Math.max(labels.length, 1);
  const bar = Math.min(18, (group - 8) / series.length);
  return (
    <section className="rounded-3xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">{note}</p>
      <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
        {series.map((item) => <span key={item.name} className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />{item.name}</span>)}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 w-full" role="img" aria-label={title}>
        {[0, 0.5, 1].map((step) => {
          const y = pad + (height - pad * 2) * (1 - step);
          return <line key={step} x1={pad} x2={width - 8} y1={y} y2={y} stroke="#e2e8f0" />;
        })}
        {labels.map((label, index) => {
          const x = pad + group * index;
          return (
            <g key={label} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)} onClick={() => setActive(index)}>
              <rect x={x} y={pad} width={group} height={height - pad * 2} fill={active === index ? "#f8fafc" : "transparent"} />
              {series.map((item, seriesIndex) => {
                const value = item.values[index] ?? 0;
                const barHeight = ((height - pad * 2) * value) / max;
                return <rect key={item.name} x={x + 4 + seriesIndex * bar} y={height - pad - barHeight} width={bar - 2} height={barHeight} rx="3" fill={item.color} />;
              })}
              <text x={x + group / 2} y={height - 8} textAnchor="middle" fontSize="11" fill="#64748b">{label}</text>
            </g>
          );
        })}
      </svg>
      {empty ? <p className="text-sm text-slate-500">No activity in this period yet.</p> : null}
      {active != null ? (
        <p className="mt-2 rounded-2xl bg-slate-50 px-3 py-2 text-sm">
          <span className="font-bold">{labels[active]}</span>
          {series.map((item) => <span key={item.name}> · {item.name} {item.values[active] ?? 0}</span>)}
        </p>
      ) : <p className="mt-2 text-xs text-slate-400">Select a bar to read the numbers.</p>}
    </section>
  );
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [range, setRange] = useState<(typeof RANGES)[number][0]>("weekly");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/analytics", { cache: "no-store" })
      .then((res) => res.json())
      .then((body) => {
        if (body.error) setError(body.error);
        else setData(body);
      })
      .catch(() => setError("Could not load usage graphs."));
  }, []);

  const current = data?.[range];
  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Analytics / Usage Graphs</h1>
      <p className="mt-1 max-w-3xl text-sm text-slate-500">Weekly, monthly, and yearly counts for app users and partners. Visit totals never include who viewed a shop, offer, or listing.</p>
      <div className="mt-4 flex gap-2">
        {RANGES.map(([id, label]) => <button key={id} type="button" onClick={() => setRange(id)} className={`rounded-full px-4 py-2 text-sm font-bold ${range === id ? "bg-[#102a56] text-white" : "bg-white text-[#102a56]"}`}>{label}</button>)}
      </div>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {!current ? <p className="mt-4 text-sm text-slate-500">Loading graphs…</p> : (
        <div className="mt-4 grid gap-4">
          <Chart
            title="App users"
            note="New signups, and active users who signed in, ordered, reviewed, or used loyalty in the period."
            labels={current.labels}
            series={[
              { name: "New signups", color: "#102a56", values: current.users.signups },
              { name: "Active users", color: "#0f766e", values: current.users.active },
            ]}
          />
          <Chart
            title="Partners and service providers"
            note="Active partners signed in, received an order, or posted in the period. Posts are new offers, jobs, and listings. Visits are total profile, offer, and listing views."
            labels={current.labels}
            series={[
              { name: "Active partners", color: "#9f1239", values: current.partners.active },
              { name: "Posts", color: "#b45309", values: current.partners.posted },
              { name: "Visits", color: "#1d4ed8", values: current.partners.engagement },
            ]}
          />
        </div>
      )}
    </AdminChrome>
  );
}
