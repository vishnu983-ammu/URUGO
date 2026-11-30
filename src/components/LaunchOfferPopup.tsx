"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type ShopPreview = { id: string; name: string; area: string; district: string };
type LaunchPopup = {
  id: string;
  title: string;
  details: string;
  imageUrl: string;
  whatsappUrl: string;
  shop: ShopPreview | null;
};

function playChime() {
  try {
    const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + index * 0.11;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.34);
    });
    void ctx.resume().catch(() => undefined);
    window.setTimeout(() => void ctx.close().catch(() => undefined), 900);
  } catch {
    /* Autoplay or audio hardware can block the chime. The popup still shows. */
  }
}

export function LaunchOfferPopup() {
  const pathname = usePathname();
  const router = useRouter();
  const [popup, setPopup] = useState<LaunchPopup | null>(null);
  const settled = useRef(false);
  const played = useRef("");

  useEffect(() => {
    if (settled.current || popup) return;
    let cancel = false;
    fetch("/api/notifications")
      .then(async (res) => {
        if (cancel || !res.ok) return;
        const data = await res.json();
        const next = data.launchPopup as LaunchPopup | null;
        if (next?.id) setPopup(next);
        else settled.current = true;
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [pathname, popup]);

  useEffect(() => {
    if (!popup || played.current === popup.id) return;
    played.current = popup.id;
    playChime();
  }, [popup]);

  async function dismiss() {
    const id = popup?.id;
    setPopup(null);
    settled.current = true;
    if (!id) return;
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dismiss_popup_id: id }),
    }).catch(() => undefined);
  }

  function openOffer() {
    if (!popup) return;
    const shopId = popup.shop?.id;
    const whatsappUrl = popup.whatsappUrl;
    void dismiss();
    if (shopId) router.push(`/shop/${shopId}`);
    else if (whatsappUrl) window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  }

  if (!popup) return null;

  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-4 sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="launch-offer-title" className="relative w-full overflow-hidden rounded-3xl bg-white shadow-xl">
        <button type="button" onClick={() => void dismiss()} aria-label="Dismiss offer" className="absolute right-2 top-2 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-xl font-bold text-slate-700 shadow">
          ×
        </button>
        {popup.imageUrl ? <img src={popup.imageUrl} alt="" className="h-40 w-full object-cover" /> : null}
        <div className="p-4">
          <p id="launch-offer-title" className="pr-8 text-lg font-bold">{popup.title}</p>
          <p className="mt-1 text-sm text-slate-600">{popup.details}</p>
          {popup.shop ? (
            <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
              <span className="font-semibold">{popup.shop.name}</span>
              <span className="block text-xs text-slate-500">{popup.shop.area}{popup.shop.district ? ` · ${popup.shop.district}` : ""}</span>
            </p>
          ) : null}
          <button type="button" onClick={openOffer} className="mt-4 w-full rounded-full bg-emerald-700 py-3 text-sm font-bold text-white">
            Click Here
          </button>
        </div>
      </div>
    </div>
  );
}
