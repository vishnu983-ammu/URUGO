"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CategoryGlyph } from "@/components/Icons";
import { usePlace } from "@/hooks/usePlace";

type Subcategory = { id: string; name: string; icon: string; image: string };

const TINTS = ["#e8f4ff", "#ffe8ea", "#e6fbff", "#fff4dc", "#ffe6f4", "#e8eeff", "#e7fff3", "#fff0dc"];

export default function FreelancersPage() {
  const placeState = usePlace();
  const [subs, setSubs] = useState<Subcategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/freelancers")
      .then((r) => r.json())
      .then((d) => setSubs(d.subcategories ?? []))
      .finally(() => setLoading(false));
  }, []);

  const district = placeState.place?.district;
  return (
    <div className="px-3 py-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold">Freelancers</h1>
        <Link href="/freelancers/join" className="rounded-full bg-[#102a56] px-3 py-1.5 text-[11px] font-semibold text-white">Add profile</Link>
      </div>
      <p className="text-[11px] text-slate-500">{district ? `Choose a trade near ${district}.` : "Choose a trade. Listings use your district once location is known."}</p>
      {loading ? <div className="mt-4 grid grid-cols-3 gap-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200" />)}</div> : null}
      <div className="mt-4 grid grid-cols-3 gap-3">
        {subs.map((item, index) => (
          <Link key={item.id} href={`/freelancers/trade/${item.id}`} className="flex min-w-0 flex-col items-center gap-1.5 active:translate-y-px">
            <span className="grid h-16 w-16 place-items-center rounded-[22px] border border-white shadow-[0_8px_16px_rgba(20,50,100,0.14)]" style={{ background: `linear-gradient(180deg, #ffffff 0%, ${TINTS[index % TINTS.length]} 100%)` }}>
              {item.image ? <img src={item.image} alt="" className="h-10 w-10 rounded-xl object-cover" /> : <CategoryGlyph icon={item.icon || "wrench"} color="#0284c7" />}
            </span>
            <span className="line-clamp-2 w-full text-center text-[11px] font-semibold leading-tight text-slate-700">{item.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
