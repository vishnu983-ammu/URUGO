"use client";

import { FormEvent, useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { MatrimonyProfile, MatrimonySettings } from "@/lib/types";

export default function AdminMatrimonyPage() {
  const [settings, setSettings] = useState<MatrimonySettings | null>(null);
  const [profiles, setProfiles] = useState<MatrimonyProfile[]>([]);
  const [message, setMessage] = useState("");

  function load() {
    fetch("/api/admin/matrimony", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => { setSettings(data.settings); setProfiles(data.profiles ?? []); })
      .catch(() => setMessage("Could not load Matrimony."));
  }

  useEffect(() => { load(); }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/admin/matrimony", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settings: true,
        enabled: form.get("enabled") === "on",
        mode: String(form.get("mode")),
        fee: String(form.get("fee")),
        promoEnabled: form.get("promo") === "on",
        promo_days: String(form.get("promo_days")),
        promo_free_count: String(form.get("promo_count")),
        lockStar: form.get("lock_star") === "on",
        lockAddress: form.get("lock_address") === "on",
        lockPhoto: form.get("lock_photo") === "on",
      }),
    });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Matrimony settings saved." : data.error || "Could not save.");
    if (res.ok) setSettings(data.settings);
  }

  async function decide(id: string, status: "approved" | "rejected" | "blocked") {
    const res = await fetch("/api/admin/matrimony", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Profile updated." : data.error || "Could not update that profile.");
    load();
  }

  const queue = profiles.filter((item) => item.status === "pending");

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Matrimony</h1>
      {message ? <p className="mt-2 text-sm font-semibold text-blue-800">{message}</p> : null}
      {settings ? (
        <form onSubmit={(event) => void save(event)} className="mt-4 grid max-w-xl gap-3 rounded-2xl bg-white p-4">
          <h2 className="font-bold">Matrimony Settings</h2>
          <label className="flex items-center gap-2 text-sm font-semibold"><input name="enabled" type="checkbox" defaultChecked={settings.enabled} /> Section enabled</label>
          <label className="text-sm font-semibold">Registration mode
            <select name="mode" defaultValue={settings.mode} className="mt-1 w-full rounded-xl border px-3 py-3">
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </select>
          </label>
          <label className="text-sm font-semibold">Registration fee (₹)
            <input name="fee" type="number" min={0} defaultValue={settings.fee} className="mt-1 w-full rounded-xl border px-3 py-3" />
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input name="promo" type="checkbox" defaultChecked={settings.promoEnabled} /> Launch free / promo window</label>
          <label className="text-sm font-semibold">Free for the first days after the promo starts
            <input name="promo_days" type="number" min={0} max={365} defaultValue={settings.promoDays} className="mt-1 w-full rounded-xl border px-3 py-3" />
          </label>
          <label className="text-sm font-semibold">Or free for the first registered profiles
            <input name="promo_count" type="number" min={0} defaultValue={settings.promoFreeCount} className="mt-1 w-full rounded-xl border px-3 py-3" />
          </label>
          <p className="text-xs text-slate-500">Paid mode uses the existing admin QR. Set days or a profile count to 0 to ignore that limit. If both are 0 while the promo is on, registration stays free.</p>
          <h3 className="font-bold">Default privacy locks</h3>
          <p className="text-xs text-slate-500">New profiles start with these items hidden. Members can change their own locks. A viewer sees a locked item only after the owner accepts a request. The mobile number still needs a separate Yes after interest is accepted.</p>
          <label className="flex items-center gap-2 text-sm font-semibold"><input name="lock_star" type="checkbox" defaultChecked={settings.lockStar} /> Hide star / nakshatram by default</label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input name="lock_address" type="checkbox" defaultChecked={settings.lockAddress} /> Hide detailed address by default</label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input name="lock_photo" type="checkbox" defaultChecked={settings.lockPhoto} /> Lock profile photo by default</label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" defaultChecked disabled /> Mobile number stays hidden until the owner chooses Yes</label>
          <button className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Save settings</button>
        </form>
      ) : null}
      <h2 className="mt-6 font-bold">Matrimony Verification</h2>
      <p className="mt-1 text-sm text-slate-500">{queue.length} profile{queue.length === 1 ? "" : "s"} waiting. Proof and selfie are visible only here.</p>
      <div className="mt-3 grid gap-3">
        {queue.length === 0 ? <p className="text-sm text-slate-500">No profiles are waiting for verification.</p> : null}
        {queue.map((item) => (
          <article key={item.id} className="rounded-2xl bg-white p-4">
            <p className="font-bold">{item.name}, {item.age}</p>
            <p className="text-sm text-slate-600">{item.district} · {item.gender} · looking for {item.lookingFor}</p>
            <p className="text-sm">{item.education} · {item.profession}</p>
            <p className="mt-1 text-sm">Mobile on file: {item.phone}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-sm font-semibold">ID / address proof</p>
                {item.proofUrl.startsWith("data:image/") ? <img src={item.proofUrl} alt="ID proof" className="mt-1 max-h-64 rounded-xl object-contain" /> : <p className="text-sm text-red-700">Proof missing</p>}
              </div>
              <div>
                <p className="text-sm font-semibold">Selfie</p>
                {item.selfieUrl.startsWith("data:image/") ? <img src={item.selfieUrl} alt="Selfie" className="mt-1 max-h-64 rounded-xl object-contain" /> : <p className="text-sm text-red-700">Selfie missing</p>}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void decide(item.id, "approved")} className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Approve</button>
              <button type="button" onClick={() => void decide(item.id, "rejected")} className="rounded-full bg-red-50 px-4 py-2 text-sm font-bold text-red-800">Reject</button>
              <button type="button" onClick={() => void decide(item.id, "blocked")} className="rounded-full bg-slate-900 px-4 py-2 text-sm font-bold text-white">Block</button>
            </div>
          </article>
        ))}
      </div>
    </AdminChrome>
  );
}
