"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TRAVEL_LABELS, TRAVEL_SERVICES } from "@/lib/travel";
import { VisitCountLine, useOwnedVisits } from "@/components/VisitInsights";
import type { TravelAgency, TravelBooking, TravelBookingKind, TravelBookingStatus, TravelService } from "@/lib/types";

const KINDS: { id: TravelBookingKind; label: string }[] = [
  { id: "flight", label: "Flight Ticket" },
  { id: "train", label: "Train Ticket" },
  { id: "bus", label: "Bus Ticket" },
  { id: "service", label: "Travel Service" },
];

const empty = { kind: "flight" as TravelBookingKind, title: "", travelDate: "", passenger: "", status: "pending" as TravelBookingStatus, fare: "", notes: "" };

export default function TravelWorkspacePage() {
  const [agency, setAgency] = useState<TravelAgency | null>(null);
  const [bookings, setBookings] = useState<TravelBooking[]>([]);
  const [services, setServices] = useState<TravelService[]>([]);
  const [kind, setKind] = useState<TravelBookingKind>("flight");
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const traffic = useOwnedVisits(Boolean(agency));

  function load() {
    fetch("/api/travel-agencies/bookings", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Sign in to open the workspace.");
          return;
        }
        setAgency(data.agency);
        setServices(data.agency?.services ?? []);
        setBookings(data.bookings ?? []);
        setError("");
      })
      .catch(() => setError("The workspace could not be loaded."));
  }

  useEffect(() => { load(); }, []);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!agency) return;
    const formData = new FormData(event.currentTarget);
    const res = await fetch("/api/travel-agencies/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        ownerName: formData.get("ownerName"),
        phone: formData.get("phone"),
        whatsapp: formData.get("whatsapp"),
        location: formData.get("location"),
        details: formData.get("details"),
        services,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Public profile updated." : (data.error ?? "Could not update the profile."));
    if (res.ok) load();
  }

  async function addBooking(event: React.FormEvent) {
    event.preventDefault();
    const res = await fetch("/api/travel-agencies/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, fare: Number(form.fare) || 0 }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not add that entry.");
      return;
    }
    setForm({ ...empty, kind });
    setMessage("Entry saved.");
    load();
  }

  async function updateBooking(booking: TravelBooking, patch: Partial<TravelBooking> & { remove?: boolean }) {
    await fetch("/api/travel-agencies/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: booking.id, ...booking, ...patch }),
    });
    load();
  }

  const visible = bookings.filter((item) => item.kind === kind);

  if (!agency && error) {
    return (
      <div className="px-4 py-6">
        <p className="text-sm text-red-700">{error}</p>
        <Link href="/login?next=/travel-agencies/workspace" className="mt-3 inline-block font-semibold text-blue-700">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="px-4 py-5">
      <Link href="/travel-agencies" className="text-sm font-semibold text-sky-800">Travel directory</Link>
      <h1 className="mt-1 text-2xl font-bold">Agency workspace</h1>
      {agency ? <p className="text-sm text-slate-600">{agency.name} · {agency.status}<VisitCountLine label="Profile views" value={traffic?.ads.items.find((row) => row.id === agency.id)?.thisMonth} /></p> : <p className="text-sm text-slate-500">Loading…</p>}
      {message ? <p className="mt-3 rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}
      {error && agency ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {agency ? (
        <form onSubmit={(event) => { void saveProfile(event); }} className="mt-4 space-y-2 rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">Public profile</h2>
          <input name="name" defaultValue={agency.name} className="w-full rounded-xl border px-3 py-3" />
          <input name="ownerName" defaultValue={agency.ownerName} className="w-full rounded-xl border px-3 py-3" />
          <input name="phone" defaultValue={agency.phone} className="w-full rounded-xl border px-3 py-3" />
          <input name="whatsapp" defaultValue={agency.whatsapp} className="w-full rounded-xl border px-3 py-3" />
          <input name="location" defaultValue={agency.location} className="w-full rounded-xl border px-3 py-3" />
          <div className="flex flex-wrap gap-2">
            {TRAVEL_SERVICES.map((service) => (
              <button key={service} type="button" onClick={() => setServices((current) => current.includes(service) ? current.filter((item) => item !== service) : [...current, service])} className={`rounded-full px-3 py-1.5 text-xs font-bold ${services.includes(service) ? "bg-sky-700 text-white" : "bg-slate-100"}`}>{TRAVEL_LABELS[service]}</button>
            ))}
          </div>
          <textarea name="details" defaultValue={agency.details} className="w-full rounded-xl border px-3 py-3" rows={2} />
          <button type="submit" className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Save profile</button>
        </form>
      ) : null}
      <div className="mt-4 flex gap-2 overflow-x-auto">
        {KINDS.map((item) => (
          <button key={item.id} type="button" onClick={() => { setKind(item.id); setForm({ ...empty, kind: item.id }); }} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${kind === item.id ? "bg-sky-700 text-white" : "bg-white text-slate-700"}`}>{item.label}</button>
        ))}
      </div>
      <form onSubmit={(event) => { void addBooking(event); }} className="mt-3 space-y-2 rounded-3xl bg-white p-4 shadow-sm">
        <h2 className="font-bold">Add {KINDS.find((item) => item.id === kind)?.label}</h2>
        <input required placeholder="Route, sector, or service" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
        <input type="date" value={form.travelDate} onChange={(e) => setForm({ ...form, travelDate: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
        <input required placeholder="Passenger / customer" value={form.passenger} onChange={(e) => setForm({ ...form, passenger: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as TravelBookingStatus })} className="w-full rounded-xl border px-3 py-3">
          <option value="pending">Pending</option>
          <option value="booked">Booked</option>
          <option value="completed">Completed</option>
        </select>
        <input inputMode="numeric" placeholder="Fare (₹)" value={form.fare} onChange={(e) => setForm({ ...form, fare: e.target.value })} className="w-full rounded-xl border px-3 py-3" />
        <textarea placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-xl border px-3 py-3" rows={2} />
        <button type="submit" className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Save entry</button>
      </form>
      <section className="mt-3 space-y-2">
        {visible.length === 0 ? <p className="rounded-2xl bg-white p-3 text-sm text-slate-500">No entries in this section.</p> : null}
        {visible.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-3 text-sm shadow-sm">
            <p className="font-bold">{item.title}</p>
            <p className="text-slate-600">{item.passenger}{item.travelDate ? ` · ${item.travelDate}` : ""}{item.fare ? ` · ₹${item.fare}` : ""}</p>
            {item.notes ? <p className="text-slate-600">{item.notes}</p> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <select value={item.status} onChange={(e) => void updateBooking(item, { status: e.target.value as TravelBookingStatus })} className="rounded-xl border px-2 py-1">
                <option value="pending">Pending</option>
                <option value="booked">Booked</option>
                <option value="completed">Completed</option>
              </select>
              <button type="button" onClick={() => void updateBooking(item, { remove: true })} className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-800">Remove</button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
