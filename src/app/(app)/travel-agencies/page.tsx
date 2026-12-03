"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LoadMore } from "@/components/LoadMore";
import { Stars } from "@/components/Stars";
import { VerifiedTick } from "@/components/VerifiedTick";
import { ViewBeacon } from "@/components/ViewBeacon";
import { useAppName } from "@/components/BrandingProvider";
import { usePlace } from "@/hooks/usePlace";
import { TRAVEL_LABELS, TRAVEL_SERVICES } from "@/lib/travel";
import type { TravelService } from "@/lib/types";

type Card = {
  id: string;
  name: string;
  location: string;
  phone: string;
  whatsapp: string;
  services: TravelService[];
  details: string;
  isVerifiedBadge: boolean;
  rating: number;
  reviewCount: number;
  distanceKm: number | null;
};

export default function TravelAgenciesPage() {
  const router = useRouter();
  const appName = useAppName();
  const placeState = usePlace();
  const [signedIn, setSignedIn] = useState(false);
  const [mine, setMine] = useState<{ id: string; status: string; name: string } | null>(null);
  const [agencies, setAgencies] = useState<Card[]>([]);
  const [open, setOpen] = useState(false);
  const [services, setServices] = useState<TravelService[]>(["flight", "train", "bus"]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);

  function load(lat?: number, lng?: number, district?: string, nextPage = 1) {
    const params = new URLSearchParams();
    if (district) params.set("district", district);
    if (nextPage === 1) setAgencies([]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      params.set("lat", String(lat));
      params.set("lng", String(lng));
    }
    params.set("page", String(nextPage));
    params.set("limit", "18");
    fetch(`/api/travel-agencies?${params.toString()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setSignedIn(Boolean(data.signedIn));
        setMine(data.mine ?? null);
        setMore(Boolean(data.hasMore));
        setPage(nextPage);
        setAgencies((prev) => {
          if (nextPage === 1) return data.agencies ?? [];
          return [...prev, ...(data.agencies ?? [])];
        });
      })
      .catch(() => setError("Travel agencies could not be loaded."));
  }

  useEffect(() => {
    setAgencies([]);
    load(placeState.place?.latitude, placeState.place?.longitude, placeState.place?.district);
  }, [placeState.place?.latitude, placeState.place?.longitude, placeState.place?.district]);

  function toggle(service: TravelService) {
    setServices((current) => current.includes(service) ? current.filter((item) => item !== service) : [...current, service]);
  }

  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signedIn) {
      router.push("/login?next=/travel-agencies");
      return;
    }
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/travel-agencies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        ownerName: form.get("ownerName"),
        phone: form.get("phone"),
        whatsapp: form.get("whatsapp"),
        location: form.get("location"),
        latitude: placeState.place?.latitude,
        longitude: placeState.place?.longitude,
        services,
        details: form.get("details"),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not register the agency.");
      return;
    }
    setOpen(false);
    setMessage("Agency registered. It appears in the directory after a Super Admin approves it. You can add tickets in the workspace now.");
    load(placeState.place?.latitude, placeState.place?.longitude, placeState.place?.district);
  }

  async function rate(id: string, stars: number) {
    if (!signedIn) {
      router.push("/login?next=/travel-agencies");
      return;
    }
    const res = await fetch("/api/travel-agencies/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId: id, stars }),
    });
    if (res.ok) load(placeState.place?.latitude, placeState.place?.longitude, placeState.place?.district);
  }

  return (
    <div className="px-4 py-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-sky-800">TRAVEL AGENCIES</p>
          <h1 className="text-2xl font-bold">Tickets & trips</h1>
        </div>
        {mine ? (
          <Link href="/travel-agencies/workspace" className="shrink-0 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Workspace</Link>
        ) : (
          <button type="button" onClick={() => signedIn ? setOpen(true) : router.push("/login?next=/travel-agencies")} className="shrink-0 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Register</button>
        )}
      </div>
      <p className="mt-2 text-sm text-slate-600">Nearest agencies first, with Verified Tick and higher star ratings listed ahead.</p>
      {mine?.status === "pending" ? <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-950">{mine.name} is waiting for approval.</p> : null}
      {message ? <p className="mt-3 rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}
      {error ? <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      <section className="mt-4 space-y-3">
        {agencies.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm text-slate-500">No approved travel agencies yet.</p> : null}
        {agencies.map((item) => {
          const phone = item.phone.replace(/\D/g, "");
          const whatsapp = (item.whatsapp || item.phone).replace(/\D/g, "");
          return (
            <article key={item.id} className="rounded-3xl bg-white p-4 shadow-sm">
              <ViewBeacon type="travel" id={item.id} />
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-bold leading-tight">{item.name}</h2>
                {item.isVerifiedBadge ? <VerifiedTick /> : null}
              </div>
              <div className="mt-1 flex items-center gap-2">
                <Stars value={item.rating} size={14} />
                <span className="text-xs text-slate-500">{item.reviewCount ? `${item.rating} · ${item.reviewCount}` : "No ratings yet"}</span>
              </div>
              <p className="mt-1 text-sm text-slate-600">{item.distanceKm != null ? `${item.distanceKm} km · ` : ""}{item.location}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {item.services.map((service) => <span key={service} className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-900">{TRAVEL_LABELS[service]}</span>)}
              </div>
              {item.details ? <p className="mt-2 text-sm text-slate-700">{item.details}</p> : null}
              <div className="mt-3 flex gap-2">
                {phone ? <a href={`tel:${phone}`} className="rounded-full bg-blue-600 px-4 py-2 text-sm font-bold text-white">Call</a> : null}
                {whatsapp ? <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I need travel help from ${item.name} on ${appName}.`)}`} target="_blank" rel="noreferrer" className="rounded-full bg-[#25D366] px-4 py-2 text-sm font-bold text-slate-900">WhatsApp</a> : null}
              </div>
              <div className="mt-2 flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" onClick={() => void rate(item.id, star)} className="text-xs font-semibold text-slate-500">{star}★</button>)}
              </div>
            </article>
          );
        })}
        <LoadMore show={more} onClick={() => load(placeState.place?.latitude, placeState.place?.longitude, placeState.place?.district, page + 1)} />
      </section>
      {open ? (
        <form onSubmit={(event) => { void register(event); }} className="mt-4 space-y-3 rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">Register your agency</h2>
          <input name="name" required placeholder="Agency name" className="w-full rounded-xl border px-3 py-3" />
          <input name="ownerName" required placeholder="Owner / contact name" className="w-full rounded-xl border px-3 py-3" />
          <input name="phone" required placeholder="Phone" className="w-full rounded-xl border px-3 py-3" />
          <input name="whatsapp" placeholder="WhatsApp number" className="w-full rounded-xl border px-3 py-3" />
          <input name="location" required placeholder="Location" className="w-full rounded-xl border px-3 py-3" />
          <p className="text-xs text-slate-500">{placeState.place ? "Coordinates will use your saved place." : "Location text is saved. Coordinates use Cherthala until place access is available."}</p>
          <div className="flex flex-wrap gap-2">
            {TRAVEL_SERVICES.map((service) => (
              <button key={service} type="button" onClick={() => toggle(service)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${services.includes(service) ? "bg-sky-700 text-white" : "bg-slate-100 text-slate-700"}`}>{TRAVEL_LABELS[service]}</button>
            ))}
          </div>
          <textarea name="details" placeholder="Ticket and service details" className="w-full rounded-xl border px-3 py-3" rows={3} />
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Submit</button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold">Cancel</button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
