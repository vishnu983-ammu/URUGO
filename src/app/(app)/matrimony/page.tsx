"use client";

import dynamic from "next/dynamic";

const Screen = dynamic(() => import("./screen"), {
  loading: () => <p className="p-6 text-sm text-slate-500">Opening Matrimony…</p>,
});

export default function MatrimonyPage() {
  return <Screen />;
}
