"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PhotoPaywall } from "@/components/PhotoPaywall";
import { ServiceAreaFields, type ServiceDraft } from "@/components/ServiceAreaFields";

const blank: ServiceDraft = { licenseNumber: "", address: "", workStart: "09:00", workEnd: "18:00", workDays: ["Mon", "Tue", "Wed", "Thu", "Fri"], hasFieldService: true, serviceRadiusKm: 5, latitude: "9.6849", longitude: "76.3375" };

export default function JoinFreelancerPage() {
  const [subs, setSubs] = useState<{ id: string; name: string }[]>([]);
  const [media, setMedia] = useState({ freePhotoLimit: 3, paymentQrUrl: "", paymentNote: "" });
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [trade, setTrade] = useState("");
  const [service, setService] = useState(blank);
  const [photos, setPhotos] = useState<string[]>([]);
  const [pendingShot, setPendingShot] = useState("");
  const [paywall, setPaywall] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    fetch("/api/freelancers").then((res) => res.json()).then((data) => setSubs(data.subcategories ?? []));
    fetch("/api/media").then((res) => res.json()).then(setMedia);
  }, []);

  async function addPhoto(file: File) {
    if (photos.length >= media.freePhotoLimit) {
      setPaywall(true);
      return;
    }
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    setPhotos((current) => [...current, canvas.toDataURL("image/jpeg", 0.72)].slice(0, media.freePhotoLimit));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/freelancers/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: name,
        phone,
        subcategory_id: trade,
        latitude: Number(service.latitude),
        longitude: Number(service.longitude),
        license_number: service.licenseNumber,
        address: service.address,
        work_start: service.workStart,
        work_end: service.workEnd,
        work_days: service.workDays,
        has_field_service: service.hasFieldService,
        service_radius_km: service.serviceRadiusKm,
        work_photos: photos,
        payment_screenshot: pendingShot,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (data.code === "photo_limit") setPaywall(true);
      setError(data.error ?? "Could not submit");
      return;
    }
    if (data.manageToken) localStorage.setItem(`chl-freelancer-${data.id}`, data.manageToken);
    setDone(data.id);
  }

  return (
    <>
      <form onSubmit={submit} className="grid gap-3 px-3 py-4">
        <Link href="/freelancers" className="text-sm font-semibold text-[#102a56]">← Freelancers</Link>
        <h1 className="text-xl font-bold">Add your freelancer profile</h1>
        {done ? <p className="rounded-2xl bg-emerald-50 p-3 text-sm">Submitted for review. Your manage code is saved on this phone for profile {done}.</p> : null}
        <input required placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl border px-3 py-3" />
        <input required placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-xl border px-3 py-3" />
        <select required value={trade} onChange={(e) => setTrade(e.target.value)} className="rounded-xl border px-3 py-3">
          <option value="">Trade</option>
          {subs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <ServiceAreaFields value={service} onChange={setService} />
        <div>
          <p className="text-sm font-semibold">Work photos ({photos.length}/{media.freePhotoLimit} free)</p>
          <input type="file" accept="image/*" className="mt-1 text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void addPhoto(file); e.currentTarget.value = ""; }} />
          {photos.length >= media.freePhotoLimit ? <button type="button" onClick={() => setPaywall(true)} className="mt-2 text-sm font-semibold text-[#102a56]">Add more photos</button> : null}
          {pendingShot ? <p className="mt-1 text-xs font-semibold text-emerald-700">Payment screenshot will be sent with this profile.</p> : null}
        </div>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button className="rounded-full bg-[#102a56] py-3 font-semibold text-white">Submit profile</button>
      </form>
      <PhotoPaywall open={paywall} qr={media.paymentQrUrl} note={media.paymentNote} onClose={() => setPaywall(false)} onSubmit={(shot) => { setPendingShot(shot); setPaywall(false); }} />
    </>
  );
}
