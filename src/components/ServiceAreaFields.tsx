"use client";

import type { PointerEvent } from "react";
import { WEEK_DAYS } from "@/lib/media";

export type ServiceDraft = {
  licenseNumber: string;
  address: string;
  workStart: string;
  workEnd: string;
  workDays: string[];
  hasFieldService: boolean;
  serviceRadiusKm: number;
  latitude: string;
  longitude: string;
};

export function ServiceAreaFields({ value, onChange }: { value: ServiceDraft; onChange: (next: ServiceDraft) => void }) {
  function set<K extends keyof ServiceDraft>(key: K, next: ServiceDraft[K]) {
    onChange({ ...value, [key]: next });
  }

  function dragRadius(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = event.clientY - rect.top - rect.height / 2;
    const reach = Math.min(Math.hypot(dx, dy), rect.width / 2);
    set("serviceRadiusKm", Math.max(1, Math.round((reach / (rect.width / 2)) * 80)));
  }

  function useHere() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      onChange({ ...value, latitude: pos.coords.latitude.toFixed(5), longitude: pos.coords.longitude.toFixed(5) });
    });
  }

  return (
    <div className="grid gap-3 md:col-span-2">
      <input placeholder="License Number (if applicable)" value={value.licenseNumber} onChange={(e) => set("licenseNumber", e.target.value)} className="rounded-xl border px-3 py-3" />
      <textarea required placeholder="Full address: street, house, landmark" value={value.address} onChange={(e) => set("address", e.target.value)} className="rounded-xl border px-3 py-3" rows={2} />
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs font-semibold text-slate-600">Start time
          <input required type="time" value={value.workStart} onChange={(e) => set("workStart", e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2" />
        </label>
        <label className="text-xs font-semibold text-slate-600">End time
          <input required type="time" value={value.workEnd} onChange={(e) => set("workEnd", e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2" />
        </label>
      </div>
      <div>
        <p className="text-xs font-semibold text-slate-600">Working days</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {WEEK_DAYS.map((day) => {
            const on = value.workDays.includes(day);
            return (
              <button key={day} type="button" onClick={() => set("workDays", on ? value.workDays.filter((item) => item !== day) : [...value.workDays, day])} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${on ? "bg-[#102a56] text-white" : "bg-slate-100 text-slate-600"}`}>{day}</button>
            );
          })}
        </div>
      </div>
      <fieldset className="rounded-xl border p-3 text-sm">
        <legend className="px-1 font-semibold">Field service</legend>
        <label className="mr-4"><input type="radio" checked={value.hasFieldService} onChange={() => set("hasFieldService", true)} /> Yes, I travel to the customer</label>
        <label><input type="radio" checked={!value.hasFieldService} onChange={() => set("hasFieldService", false)} /> No, customers visit me</label>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <input placeholder="Latitude" value={value.latitude} onChange={(e) => set("latitude", e.target.value)} className="min-w-0 flex-1 rounded-xl border px-3 py-2" />
        <input placeholder="Longitude" value={value.longitude} onChange={(e) => set("longitude", e.target.value)} className="min-w-0 flex-1 rounded-xl border px-3 py-2" />
        <button type="button" onClick={useHere} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold">Use current location</button>
      </div>
      {value.hasFieldService ? (
        <div>
          <p className="text-sm font-semibold">Service radius: {value.serviceRadiusKm} km</p>
          <p className="text-xs text-slate-500">Drag inside the circle to set how far you travel from {value.latitude || "the pin"}, {value.longitude}.</p>
          <div className="relative mx-auto mt-2 h-52 w-52 touch-none rounded-full bg-sky-100" onPointerDown={dragRadius} onPointerMove={(event) => { if (event.buttons) dragRadius(event); }}>
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-blue-700 bg-blue-500/25" style={{ width: `${(value.serviceRadiusKm / 80) * 100}%`, height: `${(value.serviceRadiusKm / 80) * 100}%` }} />
            <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-800" />
          </div>
        </div>
      ) : <p className="text-xs text-slate-500">These coordinates are where customers come for service. The address above is shown with them.</p>}
    </div>
  );
}
