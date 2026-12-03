"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { VEHICLE_LABELS } from "@/lib/vehicles";
import type { NearbyVehicle, VehicleChannelSettings } from "@/lib/types";

export default function AdminVehiclesPage() {
  const [channels, setChannels] = useState<VehicleChannelSettings>({ callEnabled: true, whatsappEnabled: true });
  const [vehicles, setVehicles] = useState<NearbyVehicle[]>([]);
  const [message, setMessage] = useState("");

  function load() {
    fetch("/api/admin/vehicles", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setChannels(data.channels ?? { callEnabled: true, whatsappEnabled: true });
        setVehicles(data.vehicles ?? []);
      })
      .catch(() => setMessage("Could not load vehicles."));
  }

  useEffect(() => { load(); }, []);

  async function saveGlobal(next: VehicleChannelSettings) {
    const res = await fetch("/api/admin/vehicles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ global: true, ...next }),
    });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Contact channels saved." : (data.error ?? "Could not save."));
    if (res.ok) setChannels(data.channels ?? next);
  }

  async function save(id: string, patch: Record<string, unknown>) {
    const res = await fetch("/api/admin/vehicles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Saved." : (data.error ?? "Could not update that vehicle."));
    load();
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Taxi & Auto</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Approve drivers before they appear. Turn Call off to hide the Call button and leave WhatsApp only. At least one channel stays on.</p>
      {message ? <p className="mt-3 text-sm font-semibold text-blue-800">{message}</p> : null}
      <div className="mt-4 flex flex-wrap gap-4 rounded-2xl bg-white p-4 shadow-sm">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={channels.callEnabled} onChange={(e) => void saveGlobal({ ...channels, callEnabled: e.target.checked })} />
          Call (call_enabled)
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={channels.whatsappEnabled} onChange={(e) => void saveGlobal({ ...channels, whatsappEnabled: e.target.checked })} />
          WhatsApp (whatsapp_enabled)
        </label>
      </div>
      <div className="mt-4 grid gap-3">
        {vehicles.length === 0 ? <p className="text-sm text-slate-500">No vehicles registered yet.</p> : null}
        {vehicles.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex gap-3">
              {item.photoUrl ? <img src={item.photoUrl} alt="" className="h-20 w-20 rounded-xl object-cover" /> : null}
              <div>
                <p className="font-bold">{item.driverName}</p>
                <p className="text-sm text-slate-600">{VEHICLE_LABELS[item.vehicleType]} · {item.vehicleNumber} · {item.location} · {item.status}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
              <button type="button" onClick={() => void save(item.id, { status: "approved" })} className="rounded-full bg-emerald-700 px-3 py-1.5 font-bold text-white">Approve</button>
              <button type="button" onClick={() => void save(item.id, { status: "rejected" })} className="rounded-full bg-red-50 px-3 py-1.5 font-bold text-red-800">Reject</button>
              <label className="flex items-center gap-1 font-semibold"><input type="checkbox" checked={item.callEnabled} onChange={(e) => void save(item.id, { callEnabled: e.target.checked })} /> Call</label>
              <label className="flex items-center gap-1 font-semibold"><input type="checkbox" checked={item.whatsappEnabled} onChange={(e) => void save(item.id, { whatsappEnabled: e.target.checked })} /> WhatsApp</label>
            </div>
          </article>
        ))}
      </div>
    </AdminChrome>
  );
}
