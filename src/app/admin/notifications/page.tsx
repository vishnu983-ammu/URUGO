"use client";

import { useEffect, useMemo, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { KERALA_DISTRICTS } from "@/lib/districts";

type Person = {
  id: string;
  name: string;
  phone: string;
  age: number;
  gender: string;
  district?: string;
  address?: string;
  blocked?: boolean;
  location?: { locality?: string; district?: string };
};
type Shop = { id: string; name: string; area: string; district?: string };
type Campaign = { id: string; title: string; createdAt: string; recipientUserIds: string[]; shopName?: string; actionType: string; showLaunchPopup?: boolean };

const presets = [
  { label: "18–25", min: "18", max: "25" },
  { label: "18–30", min: "18", max: "30" },
  { label: "26–40", min: "26", max: "40" },
  { label: "40+", min: "40", max: "" },
];

export default function OfferBroadcastPage() {
  const [people, setPeople] = useState<Person[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [image, setImage] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [shopQuery, setShopQuery] = useState("");
  const [shopId, setShopId] = useState("");
  const [district, setDistrict] = useState("");
  const [locality, setLocality] = useState("");
  const [gender, setGender] = useState("");
  const [minAge, setMinAge] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [showLaunchPopup, setShowLaunchPopup] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function load() {
    fetch("/api/admin/customers").then((res) => res.json()).then((data) => setPeople(data.customers ?? []));
    fetch("/api/admin/vendors?status=approved").then((res) => res.json()).then((data) => setShops(data.vendors ?? []));
    fetch("/api/admin/offer-broadcasts").then((res) => res.json()).then((data) => setCampaigns(data.campaigns ?? []));
  }
  useEffect(() => { load(); }, []);

  const matched = useMemo(() => {
    const town = locality.trim().toLowerCase();
    const min = minAge === "" ? null : Number(minAge);
    const max = maxAge === "" ? null : Number(maxAge);
    return people.filter((person) => {
      if (person.blocked) return false;
      const home = person.district || person.location?.district || "";
      if (district && home !== district) return false;
      const place = `${person.location?.locality || ""} ${person.address || ""}`.toLowerCase();
      if (town && !place.includes(town)) return false;
      if (gender && person.gender !== gender) return false;
      if (min != null && person.age < min) return false;
      if (max != null && person.age > max) return false;
      return true;
    });
  }, [people, district, locality, gender, minAge, maxAge]);

  const matchedKey = matched.map((person) => person.id).join(",");
  useEffect(() => {
    setSelected(matchedKey ? matchedKey.split(",") : []);
  }, [matchedKey]);

  const shopMatches = shops.filter((shop) => shop.name.toLowerCase().includes(shopQuery.trim().toLowerCase())).slice(0, 8);
  const chosen = shops.find((shop) => shop.id === shopId);
  const message = title || details ? `${title}${details ? `\n${details}` : ""}` : "";

  async function file(selectedFile: File) {
    const bitmap = await createImageBitmap(selectedFile);
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    setImage(canvas.toDataURL("image/jpeg", 0.82));
  }

  function toggle(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/offer-broadcasts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        details,
        offer_image_url: image,
        valid_until: validUntil,
        whatsapp_number: whatsapp,
        whatsapp_message: message,
        linked_shop_id: shopId,
        recipient_user_ids: selected,
        target_filters: { district, locality, gender, minAge, maxAge },
        show_launch_popup: showLaunchPopup,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not send");
      return;
    }
    setNotice(`Sent to ${data.sent} customer inbox${data.sent === 1 ? "" : "es"}${data.pushed ? ` and ${data.pushed} device${data.pushed === 1 ? "" : "s"}` : ""}.`);
    setTitle("");
    setDetails("");
    setImage("");
    setValidUntil("");
    setWhatsapp("");
    setShopId("");
    setShopQuery("");
    setShowLaunchPopup(false);
    load();
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Create and share a targeted offer</h1>
      <form onSubmit={send} className="mt-4 grid gap-4">
        <section className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">Offer</h2>
          <label className="text-sm font-semibold">Offer image
            <input type="file" accept="image/*" className="mt-1 block text-sm" onChange={(e) => { const filePicked = e.target.files?.[0]; if (filePicked) void file(filePicked); }} />
          </label>
          {image ? <img src={image} alt="" className="h-32 w-full rounded-xl object-cover" /> : null}
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Offer headline" className="rounded-xl border px-3 py-3" />
          <textarea required value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Offer description" rows={3} className="rounded-xl border px-3 py-3" />
          <label className="text-sm font-semibold">Valid until
            <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2" />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-3 text-sm font-semibold">
            <span>Show as Front Popup on App Open (with Sound)</span>
            <input type="checkbox" role="switch" aria-checked={showLaunchPopup} checked={showLaunchPopup} onChange={(e) => setShowLaunchPopup(e.target.checked)} className="h-5 w-5" />
          </label>
          <p className="text-xs text-slate-500">{showLaunchPopup ? "Selected customers also see this offer as a popup the next time they open the app." : "This offer stays in the notification inbox and does not cover the home screen."}</p>
        </section>
        <section className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">Where the offer opens</h2>
          <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="WhatsApp number, e.g. 91XXXXXXXXXX" className="rounded-xl border px-3 py-3" />
          {message ? <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">WhatsApp message: {message}</p> : null}
          <input value={shopQuery} onChange={(e) => setShopQuery(e.target.value)} placeholder="Search a shop to link" className="rounded-xl border px-3 py-3" />
          <p className="text-xs text-slate-500">{chosen ? `Linked: ${chosen.name} · ${chosen.area}` : "No shop linked"}</p>
          <div className="grid gap-1 sm:grid-cols-2">
            {shopMatches.map((shop) => (
              <button key={shop.id} type="button" onClick={() => { setShopId(shop.id); setShopQuery(shop.name); }} className={`rounded-xl px-3 py-2 text-left text-sm ${shopId === shop.id ? "bg-[#102a56] text-white" : "bg-slate-50"}`}>{shop.name}<span className="block text-xs opacity-70">{shop.area}</span></button>
            ))}
          </div>
        </section>
        <section className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">Audience · {selected.length} selected of {matched.length} matched</h2>
          <div className="grid gap-2 md:grid-cols-3">
            <select value={district} onChange={(e) => setDistrict(e.target.value)} className="rounded-xl border px-3 py-2">
              <option value="">All districts</option>
              {KERALA_DISTRICTS.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
            <input value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="Locality or town, e.g. Cherthala" className="rounded-xl border px-3 py-2" />
            <select value={gender} onChange={(e) => setGender(e.target.value)} className="rounded-xl border px-3 py-2">
              <option value="">All genders</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
            </select>
            <input type="number" value={minAge} onChange={(e) => setMinAge(e.target.value)} placeholder="Min age" className="rounded-xl border px-3 py-2" />
            <input type="number" value={maxAge} onChange={(e) => setMaxAge(e.target.value)} placeholder="Max age" className="rounded-xl border px-3 py-2" />
          </div>
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => (
              <button key={preset.label} type="button" onClick={() => { setMinAge(preset.min); setMaxAge(preset.max); }} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold">{preset.label}</button>
            ))}
            <button type="button" onClick={() => setSelected(matched.map((person) => person.id))} className="rounded-full bg-[#102a56] px-3 py-1 text-sm font-semibold text-white">Select all matched</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase text-slate-500"><tr><th /><th>Name</th><th>Age</th><th>Gender</th><th>Place</th><th>Phone</th></tr></thead>
              <tbody>
                {matched.map((person) => (
                  <tr key={person.id} className="border-t">
                    <td className="py-2"><input type="checkbox" checked={selected.includes(person.id)} onChange={() => toggle(person.id)} /></td>
                    <td className="font-semibold">{person.name}</td>
                    <td>{person.age || "—"}</td>
                    <td className="capitalize">{person.gender}</td>
                    <td>{person.district || person.location?.district || "Not set"}{person.location?.locality ? ` · ${person.location.locality}` : ""}</td>
                    <td>{person.phone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {matched.length === 0 ? <p className="py-3 text-sm text-slate-500">No customers match these filters.</p> : null}
          </div>
        </section>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {notice ? <p className="text-sm text-emerald-800">{notice}</p> : null}
        <button className="rounded-full bg-emerald-800 py-3 font-semibold text-white">Send offer notification</button>
      </form>
      <section className="mt-6">
        <h2 className="font-bold">Campaign history</h2>
        <div className="mt-2 grid gap-2">
          {campaigns.map((item) => (
            <article key={item.id} className="rounded-2xl bg-white p-3 text-sm">
              <p className="font-semibold">{item.title}</p>
              <p className="text-xs text-slate-500">{item.recipientUserIds.length} recipients · {item.actionType}{item.shopName ? ` · ${item.shopName}` : ""} · {item.showLaunchPopup ? "launch popup" : "inbox only"} · {item.createdAt.slice(0, 16).replace("T", " ")}</p>
            </article>
          ))}
          {campaigns.length === 0 ? <p className="text-sm text-slate-500">No offer campaigns yet.</p> : null}
        </div>
      </section>
    </AdminChrome>
  );
}
