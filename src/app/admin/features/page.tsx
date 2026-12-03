"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { FeatureFlags } from "@/lib/types";

const ROWS: { key: keyof FeatureFlags; label: string; detail: string }[] = [
  { key: "show_search_bar", label: "Search bar", detail: "Search field and Near Me on the home screen." },
  { key: "show_offer_banner", label: "Scrolling offer banner", detail: "Scheduled ad carousel. Only in-date, active banners appear." },
  { key: "show_nearby_businesses", label: "Nearby businesses", detail: "Horizontal nearby shop cards." },
  { key: "show_special_deals", label: "Today's special deals", detail: "Priced product deals strip." },
  { key: "show_loyalty_section", label: "Loyalty section", detail: "Loyalty points link on the home screen." },
];

const initial: FeatureFlags = {
  show_search_bar: true,
  show_offer_banner: true,
  show_nearby_businesses: true,
  show_special_deals: true,
  show_loyalty_section: true,
};

export default function FeatureControlsPage() {
  const [flags, setFlags] = useState<FeatureFlags>(initial);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const load = useCallback(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.features) setFlags(d.features);
      })
      .catch(() => setError("Could not load feature switches"));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(key: keyof FeatureFlags) {
    const next = !flags[key];
    setFlags({ ...flags, [key]: next });
    setSaved("");
    setError("");
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value: next }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFlags((current) => ({ ...current, [key]: !next }));
      setError(data.error ?? "Could not save");
      return;
    }
    setFlags(data.features);
    const label = ROWS.find((row) => row.key === key)?.label ?? "Switch";
    setSaved(`${label} is ${next ? "ON" : "OFF"}. The mobile app picks this up within a few seconds.`);
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">App Settings</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Turn home-screen sections on or off, and set the name and opening video customers see.</p>
      <BrandingForm />
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {saved ? <p className="mt-3 text-sm text-emerald-700">{saved}</p> : null}
      <h2 className="mt-8 text-lg font-bold">Feature switches</h2>
      <div className="mt-3 grid gap-3">
        {ROWS.map((row) => {
          const on = flags[row.key];
          return (
            <div key={row.key} className="flex items-center justify-between gap-4 rounded-2xl bg-white p-4 shadow-sm">
              <div>
                <p className="font-semibold">{row.label}</p>
                <p className="text-sm text-slate-500">{row.detail}</p>
              </div>
              <button type="button" aria-pressed={on} onClick={() => toggle(row.key)} className={`relative h-8 w-14 shrink-0 rounded-full ${on ? "bg-blue-700" : "bg-slate-300"}`}>
                <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${on ? "left-7" : "left-1"}`} />
              </button>
              <span className={`hidden w-12 text-xs font-bold sm:inline ${on ? "text-emerald-700" : "text-slate-400"}`}>{on ? "ON" : "OFF"}</span>
            </div>
          );
        })}
      </div>
    </AdminChrome>
  );
}

function BrandingForm() {
  const [appName, setAppName] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [url, setUrl] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [frequency, setFrequency] = useState("session");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [storedFile, setStoredFile] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) return;
        setAppName(data.appName || "");
        setEnabled(data.splashVideoEnabled === true);
        const savedUrl = String(data.splashVideoUrl || "");
        setStoredFile(savedUrl.startsWith("data:"));
        setUrl(savedUrl.startsWith("data:") ? "" : savedUrl);
        setSeconds(Number(data.splashVideoSeconds) || 0);
        setFrequency(data.splashVideoFrequency === "launch" || data.splashVideoFrequency === "day" ? data.splashVideoFrequency : "session");
      })
      .catch(() => setError("Could not load branding."));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved("");
    const file = new FormData(event.currentTarget).get("video");
    let videoUrl = url.trim();
    if (file instanceof File && file.size > 0) {
      if (!["video/mp4", "video/webm"].includes(file.type)) {
        setBusy(false);
        setError("Upload an MP4 or WebM video.");
        return;
      }
      if (file.size > 12_000_000) {
        setBusy(false);
        setError("That video is too large. Use a file under 12 MB or paste a video URL.");
        return;
      }
      videoUrl = await file.arrayBuffer().then((buffer) => {
        const bytes = new Uint8Array(buffer);
        let binary = "";
        for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
        return `data:${file.type};base64,${btoa(binary)}`;
      });
    }
    const body: Record<string, string | number | boolean> = {
      app_name: appName.trim(),
      splash_video_enabled: enabled,
      splash_video_seconds: seconds,
      splash_video_frequency: frequency,
    };
    if (videoUrl || !storedFile) body.splash_video_url = videoUrl;
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Could not save branding.");
      return;
    }
    setSaved("App name and opening video saved.");
    setEnabled(data.splashVideoEnabled === true);
    setStoredFile(String(data.splashVideoUrl || "").startsWith("data:"));
  }

  return (
    <form onSubmit={(event) => void save(event)} className="mt-5 grid max-w-2xl gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold">Branding</h2>
      <label className="text-sm font-semibold">App name
        <input value={appName} onChange={(event) => setAppName(event.target.value)} maxLength={40} placeholder="Cherthala Hub" className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
      </label>
      <p className="text-xs text-slate-500">Shown in the home header, the browser title, and WhatsApp messages. Leave it blank to keep Cherthala Hub.</p>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
        Play an opening animation when the app opens
      </label>
      <label className="text-sm font-semibold">Video URL
        <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/open.mp4" className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
      </label>
      <label className="text-sm font-semibold">Or upload MP4 / WebM
        <input name="video" type="file" accept="video/mp4,video/webm" className="mt-1 block w-full text-sm font-normal" />
      </label>
      <label className="text-sm font-semibold">How often it plays
        <select value={frequency} onChange={(event) => setFrequency(event.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal">
          <option value="launch">Every launch</option>
          <option value="session">Once per session</option>
          <option value="day">Once per day</option>
        </select>
      </label>
      <label className="text-sm font-semibold">Dismiss after seconds
        <input type="number" min={0} max={60} value={seconds} onChange={(event) => setSeconds(Number(event.target.value))} className="mt-1 w-28 rounded-xl border px-3 py-3 font-normal" />
      </label>
      <p className="text-xs text-slate-500">Use 0 to keep the video until it ends. Customers can always tap Skip. The video plays muted so phones allow autoplay.</p>
      {storedFile ? <p className="text-xs text-slate-500">An uploaded video is already saved. Leave the URL empty to keep it, or upload a new file to replace it.</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {saved ? <p className="text-sm text-emerald-700">{saved}</p> : null}
      <button disabled={busy} className="w-fit rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Save branding</button>
    </form>
  );
}
