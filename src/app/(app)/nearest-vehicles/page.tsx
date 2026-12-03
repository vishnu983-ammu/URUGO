"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LoadMore } from "@/components/LoadMore";
import { Stars } from "@/components/Stars";
import { VerifiedTick } from "@/components/VerifiedTick";
import { ViewBeacon } from "@/components/ViewBeacon";
import { VisitCountLine, useOwnedVisits } from "@/components/VisitInsights";
import { useAppName } from "@/components/BrandingProvider";
import { usePlace } from "@/hooks/usePlace";
import { VEHICLE_LABELS } from "@/lib/vehicles";
import type { VehicleType } from "@/lib/types";

type Card = {
  id: string;
  driverName: string;
  vehicleType: VehicleType;
  vehicleNumber: string;
  location: string;
  photoUrl: string;
  rating: number;
  reviewCount: number;
  isVerifiedBadge: boolean;
  distanceKm: number | null;
  call: boolean;
  whatsapp: boolean;
  phone: string;
  whatsappNumber: string;
};

const filters = [
  { id: "all", label: "All" },
  { id: "auto", label: "Auto" },
  { id: "car", label: "Car" },
] as const;

export default function NearestVehiclesPage() {
  const router = useRouter();
  const appName = useAppName();
  const placeState = usePlace();
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const [signedIn, setSignedIn] = useState(false);
  const [mine, setMine] = useState<{ id?: string; status: string; driverName: string; vehicleNumber: string } | null>(null);
  const [vehicles, setVehicles] = useState<Card[]>([]);
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState("");
  const [selected, setSelected] = useState<Card | null>(null);
  const [plan, setPlan] = useState<"now" | "plan" | "">("");
  const [pickup, setPickup] = useState("");
  const [drop, setDrop] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const traffic = useOwnedVisits(signedIn);

  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);

  function load(lat?: number, lng?: number, type = filter, nextPage = 1, district = placeState.place?.district) {
    const params = new URLSearchParams();
    if (district) params.set("district", district);
    if (nextPage === 1) setVehicles([]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      params.set("lat", String(lat));
      params.set("lng", String(lng));
    }
    if (type !== "all") params.set("type", type);
    params.set("page", String(nextPage));
    params.set("limit", "18");
    fetch(`/api/vehicles?${params.toString()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setSignedIn(Boolean(data.signedIn));
        setMine(data.mine ?? null);
        setMore(Boolean(data.hasMore));
        setPage(nextPage);
        setVehicles((prev) => nextPage > 1 ? [...prev, ...(data.vehicles ?? [])] : (data.vehicles ?? []));
      })
      .catch(() => setError("Nearby vehicles could not be loaded."));
  }

  useEffect(() => {
    setVehicles([]);
    load(placeState.place?.latitude, placeState.place?.longitude, filter, 1, placeState.place?.district);
  }, [placeState.place?.latitude, placeState.place?.longitude, placeState.place?.district, filter]);

  async function compress(file: File) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72);
  }

  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signedIn) {
      router.push("/login?next=/nearest-vehicles");
      return;
    }
    if (!photo) {
      setError("Upload a photo showing you and the vehicle together.");
      return;
    }
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/vehicles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        driverName: form.get("driverName"),
        phone: form.get("phone"),
        whatsapp: form.get("whatsapp"),
        vehicleType: form.get("vehicleType"),
        vehicleNumber: form.get("vehicleNumber"),
        location: form.get("location"),
        latitude: placeState.place?.latitude,
        longitude: placeState.place?.longitude,
        photoUrl: photo,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not register the vehicle.");
      return;
    }
    setOpen(false);
    setPhoto("");
    setMessage("Vehicle sent for approval. It appears here after a Super Admin verifies it.");
    load(placeState.place?.latitude, placeState.place?.longitude);
  }

  function whatsappLink(item: Card) {
    const number = item.whatsappNumber.replace(/\D/g, "");
    const kind = VEHICLE_LABELS[item.vehicleType];
    const lines = [
      `Hello, this ride request is from ${appName}.`,
      plan === "plan" ? "Ride Planning" : "Ride Now",
      `Vehicle: ${kind} ${item.vehicleNumber}`,
      `Driver: ${item.driverName}`,
    ];
    if (plan === "plan") {
      lines.push(`Pickup: ${pickup.trim()}`);
      lines.push(`Drop: ${drop.trim()}`);
    }
    return `https://wa.me/${number}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  function openWhatsApp(item: Card) {
    if (plan === "plan" && (pickup.trim().length < 2 || drop.trim().length < 2)) {
      setError("Add the pickup and drop locations.");
      return;
    }
    window.open(whatsappLink(item), "_blank", "noopener,noreferrer");
    setPlan("");
    setSelected(null);
  }

  async function rate(id: string, stars: number) {
    if (!signedIn) {
      router.push("/login?next=/nearest-vehicles");
      return;
    }
    const res = await fetch("/api/vehicles/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vehicleId: id, stars }),
    });
    if (res.ok) load(placeState.place?.latitude, placeState.place?.longitude);
  }

  return (
    <div className="px-4 py-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-blue-800">NEAREST VEHICLES</p>
          <h1 className="text-2xl font-bold">Taxi & Auto</h1>
        </div>
        <button type="button" onClick={() => signedIn ? setOpen(true) : router.push("/login?next=/nearest-vehicles")} disabled={Boolean(mine && mine.status !== "rejected")} className="shrink-0 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Register My Vehicle</button>
      </div>
      <p className="mt-2 text-sm text-slate-600">Verified vehicles and higher ratings come first, then the nearest driver.</p>
      {mine ? <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-950">{mine.driverName} · {mine.vehicleNumber} · {mine.status}<VisitCountLine label="Profile views" value={traffic?.ads.items.find((row) => row.id === mine.id)?.thisMonth} /></p> : null}
      {message ? <p className="mt-3 rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}
      {error ? <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      <div className="mt-3 flex gap-2">
        {filters.map((item) => (
          <button key={item.id} type="button" onClick={() => setFilter(item.id)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${filter === item.id ? "bg-blue-700 text-white" : "bg-white text-slate-700"}`}>{item.label}</button>
        ))}
      </div>
      <section className="mt-4 space-y-3">
        {vehicles.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm text-slate-500">No vehicles in this list yet.</p> : null}
        {vehicles.map((item) => (
          <article key={item.id} className="overflow-hidden rounded-3xl bg-white shadow-sm">
            <ViewBeacon type="vehicle" id={item.id} />
            <button type="button" onClick={() => { setSelected(item); setPlan(""); setPickup(""); setDrop(""); setError(""); }} className="block w-full text-left">
              {item.photoUrl ? <img src={item.photoUrl} alt="" width={400} height={160} loading="lazy" decoding="async" className="h-40 w-full object-cover" /> : null}
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-bold leading-tight">{item.driverName}</h2>
                  {item.isVerifiedBadge ? <VerifiedTick /> : null}
                </div>
                <p className="text-sm font-semibold text-blue-800">{VEHICLE_LABELS[item.vehicleType]} · {item.vehicleNumber}</p>
                <div className="mt-1 flex items-center gap-2">
                  <Stars value={item.rating} size={14} />
                  <span className="text-xs text-slate-500">{item.reviewCount ? `${item.rating} · ${item.reviewCount}` : "No ratings yet"}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{item.distanceKm != null ? `${item.distanceKm} km · ` : ""}{item.location}</p>
              </div>
            </button>
            <div className="flex gap-1 px-4 pb-3">
              {[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" onClick={() => void rate(item.id, star)} className="text-xs font-semibold text-slate-500">{star}★</button>)}
            </div>
          </article>
        ))}
        <LoadMore show={more} onClick={() => load(placeState.place?.latitude, placeState.place?.longitude, filter, page + 1, placeState.place?.district)} />
      </section>

      {selected ? (
        <div className="fixed inset-0 z-50 grid place-items-end bg-slate-900/50 p-3">
          <div className="w-full max-w-md rounded-3xl bg-white p-4 shadow-xl">
            <h2 className="text-lg font-bold">{selected.driverName}</h2>
            <p className="text-sm text-slate-600">{VEHICLE_LABELS[selected.vehicleType]} · {selected.vehicleNumber}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {selected.call ? <a href={`tel:${selected.phone.replace(/\D/g, "")}`} className="rounded-full bg-blue-600 px-4 py-2 text-sm font-bold text-white">Call</a> : null}
              {selected.whatsapp ? <button type="button" onClick={() => setPlan(plan === "now" || plan === "plan" ? plan : "now")} className="rounded-full bg-[#25D366] px-4 py-2 text-sm font-bold text-slate-900">WhatsApp</button> : null}
            </div>
            {selected.whatsapp && plan ? (
              <div className="mt-3 space-y-2">
                <p className="text-sm font-semibold">How do you want to ride?</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setPlan("now")} className={`rounded-full px-3 py-1.5 text-sm font-bold ${plan === "now" ? "bg-[#102a56] text-white" : "bg-slate-100"}`}>Ride Now</button>
                  <button type="button" onClick={() => setPlan("plan")} className={`rounded-full px-3 py-1.5 text-sm font-bold ${plan === "plan" ? "bg-[#102a56] text-white" : "bg-slate-100"}`}>Ride Planning</button>
                </div>
                {plan === "plan" ? (
                  <>
                    <input value={pickup} onChange={(e) => setPickup(e.target.value)} placeholder="From / pickup location" className="w-full rounded-xl border px-3 py-3" />
                    <input value={drop} onChange={(e) => setDrop(e.target.value)} placeholder="To / drop location" className="w-full rounded-xl border px-3 py-3" />
                  </>
                ) : null}
                <button type="button" onClick={() => openWhatsApp(selected)} className="rounded-full bg-[#128C7E] px-4 py-2 text-sm font-bold text-white">Send on WhatsApp</button>
              </div>
            ) : null}
            <button type="button" onClick={() => { setSelected(null); setPlan(""); }} className="mt-3 text-sm font-semibold text-slate-500">Close</button>
          </div>
        </div>
      ) : null}

      {open ? (
        <form onSubmit={(event) => { void register(event); }} className="mt-4 space-y-3 rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">Register My Vehicle</h2>
          <input name="driverName" required placeholder="Driver / operator name" className="w-full rounded-xl border px-3 py-3" />
          <input name="phone" required placeholder="Mobile number" className="w-full rounded-xl border px-3 py-3" />
          <input name="whatsapp" placeholder="WhatsApp number" className="w-full rounded-xl border px-3 py-3" />
          <label className="block text-sm font-medium">Vehicle type
            <select name="vehicleType" defaultValue="auto" className="mt-1 w-full rounded-xl border px-3 py-3">
              <option value="auto">Auto</option>
              <option value="car">Car</option>
              <option value="taxi">Taxi</option>
            </select>
          </label>
          <input name="vehicleNumber" required placeholder="Vehicle number" className="w-full rounded-xl border px-3 py-3" />
          <input name="location" required placeholder="Available location / area" className="w-full rounded-xl border px-3 py-3" />
          <label className="block text-sm font-medium">Proof photo (driver and vehicle together)
            <input required type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void compress(file).then(setPhoto); }} />
          </label>
          {photo ? <p className="text-xs font-semibold text-emerald-700">Photo ready.</p> : null}
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Submit</button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold">Cancel</button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
