"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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
    setPlace(next);
    setStatus(next.source === "manual" ? "manual" : "ready");
    setMessage("");
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const locate = useCallback(async (force: boolean, quiet = false) => {
    if (!navigator.geolocation) {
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
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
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
        apply({
          latitude: data.latitude,
          longitude: data.longitude,
          district: data.district,
          locality: data.locality,
          municipality: data.municipality,
          source: "gps",
          updatedAt: new Date().toISOString(),
        });
      },
      (error) => {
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
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: force ? 0 : 5 * 60 * 1000 },
    );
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

  useEffect(() => {
    fetch("/api/districts")
      .then((r) => r.json())
      .then((d) => {
        setDistricts(d.districts ?? []);
        setGenericImage(d.genericImage ?? "");
      })
      .catch(() => setMessage("District artwork could not be loaded."));
    let stored: SavedPlace | null = null;
    try {
      stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch {
      stored = null;
    }
    if (stored?.district && stored.source === "manual") {
      setPlace(stored);
      setStatus("manual");
      return;
    }
    const fresh = Boolean(stored?.district && Date.now() - Date.parse(stored.updatedAt) < STALE_MS);
    if (fresh && stored) {
      setPlace(stored);
      setStatus("ready");
    }
    void locate(false, fresh);
  }, [locate]);

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState !== "visible") return;
      if (!place || place.source !== "gps") return;
      if (Date.now() - Date.parse(place.updatedAt) < STALE_MS) return;
      void locate(false, true);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [locate, place]);

  return { place, status, permission, message, districts, genericImage, locate, chooseManual };
}
