"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LoadError } from "@/components/LoadError";
import { fetchJson } from "@/lib/client-fetch";
import type { LoyaltyClaim } from "@/lib/types";

export default function LoyaltyPage() {
  const [points, setPoints] = useState(0);
  const [rule, setRule] = useState(100);
  const [claims, setClaims] = useState<LoyaltyClaim[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [needAuth, setNeedAuth] = useState(false);
  const [failed, setFailed] = useState(false);

  function load() {
    setFailed(false);
    void fetchJson<{ points?: number; rule?: number; claims?: LoyaltyClaim[] }>("/api/loyalty/claims", {}).then(({ ok, status, data }) => {
      if (status === 401) {
        setNeedAuth(true);
        return;
      }
      if (!ok) {
        setFailed(true);
        setClaims([]);
        return;
      }
      setPoints(data.points ?? 0);
      setRule(data.rule ?? 100);
      setClaims(data.claims ?? []);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function scanCode() {
    const Detector = (window as Window & { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (source: ImageBitmapSource) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot scan a QR code. Type the shop code from the counter.");
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const video = document.createElement("video");
    video.srcObject = stream;
    await video.play();
    const detector = new Detector({ formats: ["qr_code"] });
    const found = await detector.detect(video).catch(() => []);
    stream.getTracks().forEach((track) => track.stop());
    const value = found[0]?.rawValue ?? "";
    const code = value.match(/\d{3,6}/)?.[0];
    if (!code) {
      setError("No shop code was found in that QR. Enter it manually.");
      return;
    }
    const input = document.querySelector<HTMLInputElement>("input[name=shopCode]");
    if (input) input.value = code;
    setMessage(`Shop code ${code} filled from the QR.`);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/loyalty/claims", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shopCode: form.get("shopCode"),
        billAmount: form.get("billAmount"),
        clientRequestId: crypto.randomUUID(),
      }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "Could not submit");
    else {
      setMessage(data.message);
      e.currentTarget.reset();
      load();
    }
  }

  if (needAuth) return <div className="px-4 py-8 text-center"><p>Sign in to claim loyalty points.</p><Link href="/login" className="font-semibold text-blue-700">Sign in</Link></div>;

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">Loyalty</h1>
      <p className="mt-1 text-sm text-slate-500">{points} approved points. 1 point for every ₹{rule}. Pending claims are not counted.</p>
      {failed ? <LoadError onRetry={load} /> : null}
      <form onSubmit={submit} className="mt-4 space-y-3 rounded-3xl bg-white p-4 shadow-sm">
        <input name="shopCode" required placeholder="Shop code, e.g. 001" className="w-full rounded-xl border border-blue-100 px-3 py-3" />
        <button type="button" onClick={scanCode} className="w-full rounded-2xl border border-blue-100 py-3 text-sm font-semibold text-blue-800">Scan the shop QR</button>
        <input name="billAmount" required type="number" min="1" placeholder="Bill amount" className="w-full rounded-xl border border-blue-100 px-3 py-3" />
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {message ? <p className="text-sm text-blue-700">{message}</p> : null}
        <button className="w-full rounded-2xl bg-blue-600 py-3 font-semibold text-white">Submit claim</button>
      </form>
      <div className="mt-4 space-y-2">
        {claims.map((claim) => (
          <article key={claim.id} className="rounded-2xl bg-white p-3 text-sm">
            <p className="font-semibold">Shop {claim.shopCode} · ₹{claim.billAmount}</p>
            <p className="text-slate-500">{claim.status} · {claim.points} points if approved</p>
          </article>
        ))}
      </div>
    </div>
  );
}
