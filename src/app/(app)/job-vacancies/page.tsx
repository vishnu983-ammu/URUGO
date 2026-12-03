"use client";

import dynamic from "next/dynamic";

const Screen = dynamic(() => import("./screen"), {
  loading: () => <p className="p-6 text-sm text-slate-500">Opening Job Vacancies…</p>,
});

export default function JobVacanciesPage() {
  return <Screen />;
}
