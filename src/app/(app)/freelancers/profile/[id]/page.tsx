"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PhotoPaywall } from "@/components/PhotoPaywall";
import { Stars } from "@/components/Stars";
import { VerifiedTick } from "@/components/VerifiedTick";
import { mapsDirectionsUrl } from "@/lib/media";
import { recordView } from "@/lib/client-visit";
import { useAppName } from "@/components/BrandingProvider";
import { usePlace } from "@/hooks/usePlace";

type Person = {
  id: string;
  fullName: string;
  subcategoryId: string;
  subcategoryName: string;
  phone: string;
  whatsappNumber: string;
  locality: string;
  district: string;
  experienceYears: number;
  bio: string;
  profilePhotoUrl: string;
  rating: number;
  reviewCount: number;
  distanceKm: number | null;
  proVerified: boolean;
  isVerifiedBadge?: boolean;
  isAvailable: boolean;
  latitude: number;
  longitude: number;
  address?: string;
  workStart?: string;
  workEnd?: string;
  workDays?: string[];
  hasFieldService?: boolean;
  serviceRadiusKm?: number;
  licenseNumber?: string;
  workPhotos?: string[];
  photoQuota?: number;
};
type Review = { id: string; customerName: string; stars: number; comment: string; createdAt: string };

export default function FreelancerProfilePage() {
  const params = useParams<{ id: string }>();
  const appName = useAppName();
  const placeState = usePlace();
  const [person, setPerson] = useState<Person | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const [media, setMedia] = useState({ freePhotoLimit: 3, proPhotoLimit: 12, paymentQrUrl: "", paymentNote: "" });
  const [paywall, setPaywall] = useState(false);

  const lat = placeState.place?.latitude;
  const lng = placeState.place?.longitude;

  function load() {
    const query = new URLSearchParams();
    if (lat != null && lng != null) {
      query.set("lat", String(lat));
      query.set("lng", String(lng));
    }
    fetch(`/api/freelancers/${params.id}?${query.toString()}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) {
          setError(data.error ?? "Profile not found");
          return;
        }
        setPerson(data.freelancer);
        setReviews(data.reviews ?? []);
        if (data.freelancer?.id) recordView("freelancer", data.freelancer.id);
      })
      .catch(() => setError("Profile could not be loaded."));
  }

  useEffect(() => {
    load();
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setSignedIn(d.role === "customer")).catch(() => setSignedIn(false));
    fetch("/api/media").then((r) => r.json()).then(setMedia).catch(() => undefined);
    setToken(localStorage.getItem(`chl-freelancer-${params.id}`) ?? "");
  }, [params.id, lat, lng]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    const res = await fetch(`/api/freelancers/${params.id}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stars, comment }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not save the review");
      return;
    }
    setComment("");
    setMessage("Review saved.");
    load();
  }

  const allowance = person && (person.photoQuota ?? 0) > media.freePhotoLimit ? person.photoQuota ?? media.freePhotoLimit : media.freePhotoLimit;

  async function addWorkPhoto(file: File) {
    if (!person || !token) return;
    const current = person.workPhotos ?? [];
    if (current.length >= allowance) {
      setPaywall(true);
      return;
    }
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const res = await fetch("/api/freelancers/manage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ manage_token: token, work_photos: [...current, canvas.toDataURL("image/jpeg", 0.72)] }),
    });
    const data = await res.json();
    if (data.code === "photo_limit") setPaywall(true);
    else if (!res.ok) setError(data.error ?? "Could not add the photo");
    else load();
  }

  async function sendScreenshot(screenshot: string) {
    const res = await fetch("/api/photo-upgrades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_type: "freelancer", target_id: params.id, manage_token: token, screenshot_url: screenshot }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "Could not send the screenshot");
    else setMessage("Payment screenshot sent. Extra photos unlock after approval.");
    setPaywall(false);
  }

  if (!person) return <div className="px-4 py-8 text-sm text-slate-500">{error || "Loading profile…"}</div>;
  const digits = person.whatsappNumber.replace(/\D/g, "");
  const wa = digits ? `https://wa.me/${digits}?text=${encodeURIComponent(`Hello ${person.fullName}, I found your ${person.subcategoryName} profile on ${appName}.`)}` : "";

  return (
    <div className="px-3 py-4">
      <Link href={`/freelancers/trade/${person.subcategoryId}`} className="text-xs font-semibold text-blue-700">Back to {person.subcategoryName}</Link>
      <div className="mt-2 overflow-hidden rounded-3xl bg-white shadow-[0_8px_18px_rgba(18,55,110,0.08)]">
        <div className="h-44 bg-slate-200 bg-cover bg-center" style={person.profilePhotoUrl ? { backgroundImage: `url(${person.profilePhotoUrl})` } : undefined} />
        <div className="p-3">
          <h1 className="flex items-center gap-1.5 text-xl font-bold">{person.fullName}{person.isVerifiedBadge ? <VerifiedTick /> : null}</h1>
          <p className="mt-1 text-[11px] font-semibold text-sky-800">{person.subcategoryName}</p>
          <p className="mt-1 text-[12px] text-slate-500">
            {person.distanceKm != null ? `${person.distanceKm} km · ` : ""}{person.locality}, {person.district}
            {person.experienceYears > 0 ? ` · ${person.experienceYears} years` : ""}
          </p>
          <p className={`mt-1 text-[12px] font-semibold ${person.isAvailable ? "text-emerald-700" : "text-slate-500"}`}>{person.isAvailable ? "Available" : "Not available"}</p>
          <div className="mt-3 flex gap-2">
            <a href={`tel:${person.phone}`} className="rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Call Now</a>
            {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">WhatsApp</a> : null}
            <a href={mapsDirectionsUrl(person.latitude, person.longitude)} target="_blank" rel="noopener noreferrer" className="rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white">Map</a>
          </div>
          {person.address ? <p className="mt-2 text-sm text-slate-600">{person.address}</p> : null}
          <p className="mt-1 text-sm text-slate-600">{person.workStart && person.workEnd ? `${person.workStart} – ${person.workEnd}` : "Hours not listed"}{person.workDays?.length ? ` · ${person.workDays.join(", ")}` : ""}</p>
          <p className="text-sm text-slate-600">{person.hasFieldService ? `Travels up to ${person.serviceRadiusKm ?? 0} km` : "Customers visit this location"}{person.licenseNumber ? ` · License ${person.licenseNumber}` : ""}</p>
          {person.workPhotos?.length ? <div className="mt-3 flex gap-2 overflow-x-auto">{person.workPhotos.map((photo, index) => <img key={`${person.id}-${index}`} src={photo} alt="" className="h-24 w-24 shrink-0 rounded-xl object-cover" />)}</div> : null}
          {token ? (
            <div className="mt-3">
              <p className="text-xs font-semibold text-slate-600">Work photos {person.workPhotos?.length ?? 0}/{allowance}</p>
              <input type="file" accept="image/*" className="mt-1 text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void addWorkPhoto(file); e.currentTarget.value = ""; }} />
              {(person.workPhotos?.length ?? 0) >= allowance ? <button type="button" onClick={() => setPaywall(true)} className="mt-2 text-sm font-semibold text-blue-700">Add more photos</button> : null}
            </div>
          ) : null}
          {person.bio ? <p className="mt-3 text-sm leading-relaxed text-slate-700">{person.bio}</p> : null}
        </div>
      </div>

      <section className="mt-4 rounded-3xl bg-white p-3 shadow-sm">
        <h2 className="text-sm font-bold">Ratings and reviews</h2>
        <p className="mt-1 flex items-center gap-1 text-sm"><Stars value={person.rating} size={14} /><span className="font-bold">{person.rating || 0}</span><span className="text-slate-500">· {person.reviewCount} reviews</span></p>
        {signedIn ? (
          <form onSubmit={submit} className="mt-3 space-y-2">
            <label className="block text-xs font-semibold text-slate-600">Your rating
              <select value={stars} onChange={(e) => setStars(Number(e.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm">
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n === 1 ? "" : "s"}</option>)}
              </select>
            </label>
            <textarea required minLength={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write your review" className="w-full rounded-xl border px-3 py-2 text-sm" rows={3} />
            <button className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-semibold text-white">Submit review</button>
          </form>
        ) : <p className="mt-2 text-sm text-slate-500"><Link href="/login" className="font-semibold text-blue-700">Sign in</Link> to rate this worker.</p>}
        {message ? <p className="mt-2 text-sm text-emerald-700">{message}</p> : null}
        {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
        <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
          {reviews.length === 0 ? <p className="text-sm text-slate-500">No written reviews yet.</p> : reviews.map((review) => (
            <article key={review.id} className="rounded-2xl bg-slate-50 p-2.5">
              <p className="flex items-center justify-between text-xs"><span className="font-semibold">{review.customerName}</span><Stars value={review.stars} size={12} /></p>
              <p className="mt-1 text-sm text-slate-700">{review.comment}</p>
            </article>
          ))}
        </div>
      </section>
      <PhotoPaywall open={paywall} qr={media.paymentQrUrl} note={media.paymentNote} onClose={() => setPaywall(false)} onSubmit={(shot) => { void sendScreenshot(shot); }} />
    </div>
  );
}
