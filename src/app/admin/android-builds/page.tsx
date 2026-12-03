"use client";

import { FormEvent, useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { AndroidBuilds } from "@/lib/types";

const EMPTY: AndroidBuilds = {
  version: "1.0",
  builtAt: "",
  status: "unavailable",
  apkUrl: "",
  aabUrl: "",
};

function dateValue(iso: string) {
  if (!iso || Number.isNaN(Date.parse(iso))) return "";
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function displayDate(iso: string) {
  if (!iso || Number.isNaN(Date.parse(iso))) return "Not recorded";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default function AndroidBuildsPage() {
  const [builds, setBuilds] = useState<AndroidBuilds>(EMPTY);
  const [builtAtInput, setBuiltAtInput] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState("");
  const [githubMessage, setGithubMessage] = useState("");

  function apply(data: AndroidBuilds & { source?: string; githubMessage?: string }) {
    setBuilds({ ...EMPTY, ...data });
    setBuiltAtInput(dateValue(data.builtAt || ""));
    setSource(data.source || "");
    setGithubMessage(data.githubMessage || "");
  }

  useEffect(() => {
    fetch("/api/admin/android-builds", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setDenied(true);
          return;
        }
        apply(data);
      })
      .catch(() => setError("Could not load Android builds."));
  }, []);

  async function fetchLatest() {
    setBusy(true);
    setError("");
    setSaved("");
    const res = await fetch("/api/admin/android-builds", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fetch: true }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not fetch the GitHub release.");
      return;
    }
    apply(data);
    setSaved("Latest GitHub release loaded.");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved("");
    const res = await fetch("/api/admin/android-builds", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...builds, builtAt: builtAtInput }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not save the build links.");
      return;
    }
    apply(data);
    setSaved("Manual build links saved.");
  }

  const ready = builds.status === "ready";

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Android Builds (APK & AAB)</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Download the latest Android package and Play Store bundle. A successful build publishes both files to the rolling GitHub release named latest, and this page loads those links.</p>
      {denied ? <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-950">Only the super admin can use Android build downloads.</p> : null}
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {saved ? <p className="mt-3 text-sm text-emerald-700">{saved}</p> : null}
      {denied ? null : (
        <>
          <section className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-3xl bg-white p-4 shadow-sm">
              <p className="text-xs text-slate-500">Version</p>
              <p className="mt-1 text-2xl font-bold text-[#0b2f66]">{builds.version || "1.0"}</p>
            </div>
            <div className="rounded-3xl bg-white p-4 shadow-sm">
              <p className="text-xs text-slate-500">Build date</p>
              <p className="mt-1 text-lg font-bold text-[#0b2f66]">{displayDate(builds.builtAt)}</p>
            </div>
            <div className="rounded-3xl bg-white p-4 shadow-sm">
              <p className="text-xs text-slate-500">Status</p>
              <p className={`mt-1 text-lg font-bold ${ready ? "text-emerald-700" : "text-amber-800"}`}>{ready ? "Ready" : "Unavailable"}</p>
            </div>
          </section>
          <p className="mt-3 text-sm text-slate-500">{source === "github" ? "Showing the latest GitHub release." : source === "manual" ? "Showing a manual override. Fetch from GitHub to replace it." : "No GitHub release is loaded yet."}</p>
          {githubMessage ? <p className="mt-2 text-sm text-amber-800">{githubMessage}</p> : null}
          <button type="button" disabled={busy} onClick={() => void fetchLatest()} className="mt-4 rounded-2xl bg-white px-4 py-3 font-semibold text-[#0b2f66] shadow-sm disabled:text-slate-400">Fetch Latest from GitHub</button>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <DownloadButton label="Download APK" url={builds.apkUrl} ready={ready} />
            <DownloadButton label="Download AAB" url={builds.aabUrl} ready={ready} />
          </div>
          <form onSubmit={save} className="mt-6 space-y-3 rounded-3xl bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">Release links</h2>
            <p className="text-sm text-slate-500">These fields follow the GitHub release unless you save a manual override.</p>
            <label className="block text-sm font-medium">Version
              <input value={builds.version} onChange={(event) => setBuilds({ ...builds, version: event.target.value })} className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
            </label>
            <label className="block text-sm font-medium">Build date
              <input type="datetime-local" value={builtAtInput} onChange={(event) => setBuiltAtInput(event.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
            </label>
            <label className="block text-sm font-medium">Status
              <select value={builds.status} onChange={(event) => setBuilds({ ...builds, status: event.target.value === "ready" ? "ready" : "unavailable" })} className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3">
                <option value="unavailable">Unavailable</option>
                <option value="ready">Ready</option>
              </select>
            </label>
            <label className="block text-sm font-medium">APK URL
              <input value={builds.apkUrl} onChange={(event) => setBuilds({ ...builds, apkUrl: event.target.value })} placeholder="https://..." className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
            </label>
            <label className="block text-sm font-medium">AAB URL
              <input value={builds.aabUrl} onChange={(event) => setBuilds({ ...builds, aabUrl: event.target.value })} placeholder="https://..." className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" />
            </label>
            <button type="submit" disabled={busy} className="w-full rounded-2xl bg-[#0b2f66] py-3 font-semibold text-white disabled:bg-slate-300">{busy ? "Saving…" : "Save build links"}</button>
          </form>
        </>
      )}
    </AdminChrome>
  );
}

function DownloadButton({ label, url, ready }: { label: string; url: string; ready: boolean }) {
  if (ready && url) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="rounded-2xl bg-blue-700 px-4 py-4 text-center font-semibold text-white">
        {label}
      </a>
    );
  }
  return (
    <button type="button" disabled className="rounded-2xl bg-slate-200 px-4 py-4 text-center font-semibold text-slate-500">
      {label}
      <span className="mt-1 block text-xs font-medium">{url ? "Marked unavailable" : "No file linked"}</span>
    </button>
  );
}
