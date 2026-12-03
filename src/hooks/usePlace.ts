"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { canonicalDistrict } from "@/lib/districts";

const STORAGE_KEY = "chl_place";
const STALE_MS = 15 * 60 * 1000;

export type DistrictCard = { name: string; lat: number; lng: number; image: string; source: string };

export type SavedPlace = {
  latitude: number;
  longitude: number;
  district: string;
  locality: string;
  municipality: string;
  source: "gps" | "manual";
  updatedAt: string;
};

export type PlaceStatus = "detecting" | "ready" | "manual" | "denied" | "unavailable" | "failed" | "outside";

export function usePlace() {
  const [place, setPlace] = useState<SavedPlace | null>(null);
  const [status, setStatus] = useState<PlaceStatus>("detecting");
  const [permission, setPermission] = useState("Checking");
  const [message, setMessage] = useState("");
  const [districts, setDistricts] = useState<DistrictCard[]>([]);
  const [genericImage, setGenericImage] = useState("");
  const placeRef = useRef<SavedPlace | null>(null);
  useEffect(() => {
    placeRef.current = place;
  }, [place]);

  const apply = useCallback((next: SavedPlace) => {
    const district = canonicalDistrict(next.district);
    if (!district) {
      setStatus("failed");
      setMessage("That place is not a Kerala district we cover. Choose one below.");
      return;
    }
    const saved = { ...next, district };
    setPlace(saved);
    setStatus(saved.source === "manual" ? "manual" : "ready");
    setMessage("");
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  }, []);

  const locate = useCallback(async (_force: boolean, quiet = false) => {
    const capacitor = (window as unknown as { Capacitor?: { Plugins?: { Geolocation?: { getCurrentPosition: (options: { enableHighAccuracy: boolean; timeout: number; maximumAge: number }) => Promise<{ coords: { latitude: number; longitude: number } }> } } } }).Capacitor?.Plugins?.Geolocation;
    if (!capacitor && !navigator.geolocation) {
      setStatus("failed");
      setPermission("Unavailable");
      setMessage("This browser cannot read a device location. You can choose a district instead.");
      return;
    }
    if (!quiet) {
      setStatus("detecting");
      setMessage("");
    }
    let permissionState = "prompt";
    try {
      const result = await navigator.permissions?.query({ name: "geolocation" });
      permissionState = result?.state ?? "prompt";
    } catch {
      permissionState = "prompt";
    }
    setPermission(permissionState === "granted" ? "Allowed" : permissionState === "denied" ? "Blocked" : "Not chosen yet");
    if (permissionState === "denied") {
      setStatus("denied");
      setMessage("Location access is blocked. Allow it in the browser settings to see your district, or choose one below.");
      return;
    }
    const onFix = async (pos: { coords: { latitude: number; longitude: number } }) => {
        setPermission("Allowed");
        const res = await fetch("/api/location/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) {
          if (quiet && placeRef.current) return;
          setStatus("failed");
          setMessage(data?.error ?? "Location could not be identified. Try again.");
          return;
        }
        if (!data.inServiceArea) {
          setPlace(null);
          localStorage.removeItem(STORAGE_KEY);
          setStatus("outside");
          setMessage(`${data.locality || "This place"} is outside Kerala. Choose a district we cover, or open the app when you are back in Kerala.`);
          return;
        }
        const next: SavedPlace = {
          latitude: data.latitude,
          longitude: data.longitude,
          district: data.district,
          locality: data.locality,
          municipality: data.municipality,
          source: "gps",
          updatedAt: new Date().toISOString(),
        };
        const current = placeRef.current;
        if (
          current?.source === "gps"
          && current.latitude === next.latitude
          && current.longitude === next.longitude
          && current.district === next.district
          && current.locality === next.locality
        ) {
          placeRef.current = { ...current, updatedAt: next.updatedAt };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(placeRef.current));
          return;
        }
        apply(next);
    };
    const onError = (error: { code?: number }) => {
        if (quiet && placeRef.current) return;
        if (error.code === 1) {
          setPermission("Blocked");
          setStatus("denied");
          setMessage("Location access was denied. It is used only to show your district and nearby shops. You can allow it and try again, or choose a district.");
          return;
        }
        if (error.code === 2) {
          setStatus("unavailable");
          setMessage("Device location is turned off. Turn on location services, then retry.");
          return;
        }
        setStatus("failed");
        setMessage("Location could not be found. Check the signal and retry.");
    };
    const options = { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 };
    if (capacitor) {
      void capacitor.getCurrentPosition(options).then(onFix).catch(onError);
      return;
    }
    navigator.geolocation.getCurrentPosition(onFix, onError, options);
  }, [apply]);

  const chooseManual = useCallback(async (district: string) => {
    const res = await fetch("/api/location/resolve", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ district }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.district) {
      setMessage(data?.error ?? "That district could not be selected.");
      return;
    }
    apply({
      latitude: data.latitude,
      longitude: data.longitude,
      district: data.district,
      locality: data.locality,
      municipality: data.municipality,
      source: "manual",
      updatedAt: new Date().toISOString(),
    });
  }, [apply]);

  const locateRef = useRef(locate);
  locateRef.current = locate;

  useEffect(() => {
    let stop = false;
    fetch("/api/districts")
      .then((r) => r.json())
      .then((d) => {
        if (stop) return;
        setDistricts(d.districts ?? []);
        setGenericImage(d.genericImage ?? "");
      })
      .catch(() => {
        if (!stop) setMessage("District artwork could not be loaded.");
      });
    let stored: SavedPlace | null = null;
    try {
      stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch {
      stored = null;
    }
    if (stored?.district && stored.source === "manual" && canonicalDistrict(stored.district)) {
      setPlace({ ...stored, district: canonicalDistrict(stored.district) });
      setStatus("manual");
      return () => {
        stop = true;
      };
    }
    void locateRef.current(true, false);
    const giveUp = window.setTimeout(() => {
      setStatus((current) => current === "detecting" ? "failed" : current);
    }, 16000);
    return () => {
      stop = true;
      window.clearTimeout(giveUp);
    };
  }, []);

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState !== "visible") return;
      const current = placeRef.current;
      if (!current || current.source !== "gps") return;
      if (Date.now() - Date.parse(current.updatedAt) < STALE_MS) return;
      void locateRef.current(false, true);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  return { place, status, permission, message, districts, genericImage, locate, chooseManual };
}
