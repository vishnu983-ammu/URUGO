"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { DEFAULT_APP_NAME } from "@/lib/branding";
import { cachedGet } from "@/lib/client-cache";

type SplashFrequency = "launch" | "session" | "day";

type Brand = {
  appName: string;
  splashVideoEnabled: boolean;
  splashVideoUrl: string;
  splashVideoSeconds: number;
  splashVideoFrequency: SplashFrequency;
};

const BrandingContext = createContext<Brand>({
  appName: DEFAULT_APP_NAME,
  splashVideoEnabled: false,
  splashVideoUrl: "",
  splashVideoSeconds: 0,
  splashVideoFrequency: "session",
});

export function useAppName() {
  const name = useContext(BrandingContext).appName.trim();
  return name || DEFAULT_APP_NAME;
}

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [brand, setBrand] = useState<Brand>({
    appName: DEFAULT_APP_NAME,
    splashVideoEnabled: false,
    splashVideoUrl: "",
    splashVideoSeconds: 0,
    splashVideoFrequency: "session",
  });

  useEffect(() => {
    cachedGet<Brand | null>("/api/branding", 120_000, null)
      .then((data) => {
        if (!data || typeof data.appName !== "string") return;
        setBrand({
          appName: data.appName,
          splashVideoEnabled: data.splashVideoEnabled === true,
          splashVideoUrl: String(data.splashVideoUrl || ""),
          splashVideoSeconds: Number(data.splashVideoSeconds) || 0,
          splashVideoFrequency: data.splashVideoFrequency === "launch" || data.splashVideoFrequency === "day" ? data.splashVideoFrequency : "session",
        });
      })
      .catch(() => undefined);
  }, []);

  return <BrandingContext.Provider value={brand}>{children}</BrandingContext.Provider>;
}

function splashKey(url: string) {
  return `chl_splash:${url.slice(0, 80)}`;
}

function kolkataDay() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

export function SplashVideo() {
  const brand = useContext(BrandingContext);
  const [show, setShow] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    return () => {
      const video = videoRef.current;
      if (!video) return;
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [show]);

  useEffect(() => {
    if (!brand.splashVideoEnabled || !brand.splashVideoUrl) return;
    const key = splashKey(brand.splashVideoUrl);
    if (brand.splashVideoFrequency === "session" && sessionStorage.getItem(key) === "1") return;
    if (brand.splashVideoFrequency === "day" && localStorage.getItem(key) === kolkataDay()) return;
    setShow(true);
  }, [brand.splashVideoEnabled, brand.splashVideoUrl, brand.splashVideoFrequency]);

  function dismiss() {
    const key = splashKey(brand.splashVideoUrl);
    if (brand.splashVideoFrequency === "session") sessionStorage.setItem(key, "1");
    if (brand.splashVideoFrequency === "day") localStorage.setItem(key, kolkataDay());
    setShow(false);
  }

  useEffect(() => {
    if (!show || brand.splashVideoSeconds < 1) return;
    const timer = window.setTimeout(dismiss, brand.splashVideoSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [show, brand.splashVideoSeconds, brand.splashVideoUrl]);

  if (!show) return null;
  return (
    <div className="absolute inset-0 z-[80] flex items-center justify-center bg-black">
      <video
        ref={videoRef}
        src={brand.splashVideoUrl}
        className="h-full w-full object-contain"
        autoPlay
        muted
        playsInline
        preload="metadata"
        onEnded={dismiss}
        onError={dismiss}
      />
      <button type="button" onClick={dismiss} className="absolute bottom-6 right-4 rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-slate-900">Skip</button>
    </div>
  );
}
