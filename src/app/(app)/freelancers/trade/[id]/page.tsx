"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LoadMore } from "@/components/LoadMore";
import { Stars } from "@/components/Stars";
import { VerifiedTick } from "@/components/VerifiedTick";
import { mapsDirectionsUrl } from "@/lib/media";
import { usePlace } from "@/hooks/usePlace";

type Person = {
  id: string;
  fullName: string;
  subcategoryName: string;
  locality: string;
  rating: number;
  reviewCount: number;
  distanceKm: number | null;
  proVerified: boolean;
  isVerifiedBadge?: boolean;
  profilePhotoUrl: string;
  phone: string;
  whatsappNumber: string;
  latitude: number;
  longitude: number;
};

export default function FreelancerTradePage() {
  const params = useParams<{ id: string }>();
  const placeState = usePlace();
  const [title, setTitle] = useState("Freelancers");
  const [people, setPeople] = useState<Person[]>([]);
  const [more, setMore] = useState(false);
  const pageRef = useRef(1);
  const [loading, setLoading] = useState(true);

  const place = placeState.place;

  useEffect(() => {
    if (!place?.district) {
      setPeople([]);
      setLoading(placeState.status === "detecting");
      return;
    }
    const query = new URLSearchParams({ subcategory: params.id, district: place.district, lat: String(place.latitude), lng: String(place.longitude) });
    pageRef.current = 1;
    query.set("page", "1");
    query.set("limit", "18");
    setPeople([]);
    setLoading(true);
    fetch(`/api/freelancers?${query.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        const match = (d.subcategories ?? []).find((item: { id: string; name: string }) => item.id === params.id);
        setTitle(match?.name ?? "Freelancers");
        setPeople(d.freelancers ?? []);
        setMore(Boolean(d.hasMore));
      })
      .finally(() => setLoading(false));
  }, [params.id, place?.latitude, place?.longitude, place?.district, placeState.status]);

  return (
    <div className="px-3 py-4">
      <Link href="/freelancers" className="text-xs font-semibold text-blue-700">All trades</Link>
      <h1 className="mt-1 text-lg font-bold">{title}</h1>
      <p className="text-[11px] text-slate-500">{place ? `Nearest in ${place.district}. Pro verified workers are listed first, then by rating.` : "Waiting for your location."}</p>
      {loading ? <div className="mt-3 h-28 animate-pulse rounded-2xl bg-slate-200" /> : null}
      {!loading && people.length === 0 ? <p className="mt-3 rounded-2xl bg-white p-4 text-sm text-slate-500">No available workers in this district for this trade.</p> : null}
      <div className="mt-3 space-y-2.5">
        {people.map((person) => {
          const digits = person.whatsappNumber.replace(/\D/g, "");
          const wa = digits ? `https://wa.me/${digits}` : "";
          return (
          <article key={person.id} className="flex gap-2.5 rounded-2xl bg-white p-2.5 shadow-[0_8px_18px_rgba(18,55,110,0.08)]">
            <Link href={`/freelancers/profile/${person.id}`} className="flex min-w-0 flex-1 gap-2.5">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-200 bg-cover bg-center" style={person.profilePhotoUrl ? { backgroundImage: `url(${person.profilePhotoUrl})` } : undefined} />
              <div className="min-w-0">
                <p className="flex items-center gap-1 truncate text-sm font-bold">{person.fullName}{person.isVerifiedBadge ? <VerifiedTick /> : null}</p>
                <p className="mt-0.5 text-[10px] font-semibold text-sky-800">{person.subcategoryName}</p>
                <p className="mt-1 flex items-center gap-1 text-[11px]"><Stars value={person.rating} size={11} /><span className="font-bold">{person.rating || 0}</span><span className="text-slate-400">({person.reviewCount})</span></p>
                <p className="mt-0.5 text-[11px] text-slate-500">{person.distanceKm != null ? `${person.distanceKm} km · ` : ""}{person.locality}</p>
              </div>
            </Link>
            <div className="flex shrink-0 flex-col gap-1">
              <a href={`tel:${person.phone}`} className="rounded-full bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white">Call</a>
              {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-full bg-emerald-600 px-2.5 py-1 text-center text-[11px] font-semibold text-white">WhatsApp</a> : null}
              <a href={mapsDirectionsUrl(person.latitude, person.longitude)} target="_blank" rel="noopener noreferrer" className="rounded-full bg-sky-600 px-2.5 py-1 text-center text-[11px] font-semibold text-white">Map</a>
            </div>
          </article>
          );
        })}
        <LoadMore show={more} onClick={() => {
          const next = pageRef.current + 1;
          const query = new URLSearchParams({ subcategory: params.id, page: String(next), limit: "18" });
          if (place) {
            query.set("lat", String(place.latitude));
            query.set("lng", String(place.longitude));
            query.set("district", place.district);
          }
          fetch(`/api/freelancers?${query.toString()}`).then((r) => r.json()).then((d) => {
            pageRef.current = next;
            setMore(Boolean(d.hasMore));
            setPeople((prev) => [...prev, ...(d.freelancers ?? [])]);
          }).catch(() => undefined);
        }} />
      </div>
    </div>
  );
}
