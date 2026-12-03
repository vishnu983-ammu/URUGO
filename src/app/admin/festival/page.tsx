"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { FESTIVAL_THEMES } from "@/lib/festival";
import type { FestivalThemeId } from "@/lib/types";

export default function FestivalThemePage() {
  const [enabled, setEnabled] = useState(false);
  const [theme, setTheme] = useState<FestivalThemeId>("default");
  const [heroes, setHeroes] = useState<Partial<Record<FestivalThemeId, string>>>({});
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  function apply(data: { festivalThemeEnabled?: boolean; activeFestivalTheme?: FestivalThemeId; heroes?: Partial<Record<FestivalThemeId, string>> }) {
    setEnabled(data.festivalThemeEnabled === true);
    setTheme(data.activeFestivalTheme ?? "default");
    setHeroes(data.heroes ?? {});
  }

  useEffect(() => {
    fetch("/api/admin/festival", { cache: "no-store" })
      .then((r) => r.json())
      .then(apply)
      .catch(() => setError("Could not load festival theme settings."));
  }, []);

  async function save(next: { festivalThemeEnabled?: boolean; activeFestivalTheme?: FestivalThemeId; heroTheme?: FestivalThemeId; heroImage?: string }) {
    setError("");
    setNote("");
    const res = await fetch("/api/admin/festival", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not save");
      return;
    }
    apply(data);
    if (next.heroTheme) setNote("Hero image saved for that occasion.");
    else if (next.festivalThemeEnabled === false) setNote("Festival theme is OFF. The app is using the district hero.");
    else if (data.activeFestivalTheme === "default") setNote("Default is active. The app uses the district hero unless you uploaded one.");
    else setNote("Festival saved. The mobile hero and animation update within a few seconds.");
  }

  async function fileFor(id: FestivalThemeId, file: File) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    await save({ heroTheme: id, heroImage: canvas.toDataURL("image/jpeg", 0.72) });
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Festival Theme</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Pick an occasion and turn it on. The mobile hero swaps straight away, and a light falling animation plays. Each occasion already has a hero image. Upload a replacement only if you want one.</p>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {note ? <p className="mt-3 text-sm text-emerald-800">{note}</p> : null}
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
        <div>
          <p className="font-semibold">Festival Theme ON / OFF</p>
          <p className="text-sm text-slate-500">Off restores the district hero and stops the animation. Your occasion choice is kept.</p>
        </div>
        <button type="button" aria-pressed={enabled} onClick={() => void save({ festivalThemeEnabled: !enabled })} className={`relative h-8 w-14 shrink-0 rounded-full ${enabled ? "bg-blue-700" : "bg-slate-300"}`}>
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white ${enabled ? "left-7" : "left-1"}`} />
        </button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {FESTIVAL_THEMES.map((item) => {
          const selected = theme === item.id;
          const custom = heroes[item.id] ?? "";
          const preview = custom || item.hero;
          return (
            <article key={item.id} className={`rounded-2xl bg-white p-4 shadow-sm ring-2 ${selected && enabled ? "ring-blue-700" : "ring-transparent"}`}>
              <button type="button" aria-pressed={selected} onClick={() => void save({ activeFestivalTheme: item.id, festivalThemeEnabled: true })} className="w-full text-left">
                <span className="flex h-8 overflow-hidden rounded-full">
                  {item.swatch.map((color) => <span key={color} className="flex-1" style={{ background: color }} />)}
                </span>
                {preview ? <img src={preview} alt="" className="mt-3 h-24 w-full rounded-xl object-cover" /> : <p className="mt-3 rounded-xl bg-slate-100 px-3 py-6 text-center text-sm text-slate-500">District hero</p>}
                <p className="mt-3 font-semibold">{item.name}{selected && enabled ? " · live" : ""}</p>
                <p className="mt-1 text-sm text-slate-500">{item.detail}</p>
              </button>
              <label className="mt-3 block text-sm font-medium">Custom hero URL
                <input value={custom.startsWith("data:") ? "" : custom} onChange={(e) => setHeroes({ ...heroes, [item.id]: e.target.value })} placeholder="https://… or leave blank for the built-in image" className="mt-1 w-full rounded-xl border px-3 py-2 font-normal" />
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => void save({ heroTheme: item.id, heroImage: heroes[item.id] ?? "" })} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold">Save image</button>
                <label className="cursor-pointer rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold">
                  Upload
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) void fileFor(item.id, file); }} />
                </label>
                {custom ? <button type="button" onClick={() => void save({ heroTheme: item.id, heroImage: "" })} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold">Use built-in</button> : null}
              </div>
            </article>
          );
        })}
      </div>
    </AdminChrome>
  );
}
