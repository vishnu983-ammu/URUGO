"use client";

import dynamic from "next/dynamic";

const Dashboard = dynamic(() => import("./dashboard"), {
  loading: () => <p className="p-6 text-sm text-slate-500">Opening admin…</p>,
});

export default function AdminHome() {
  return <Dashboard />;
}
