"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import { BadgeToggle } from "@/components/VerifiedTick";
import { ServiceAreaFields, type ServiceDraft } from "@/components/ServiceAreaFields";
import type { Freelancer, FreelancerSubcategory } from "@/lib/types";

const emptySub = { name: "", icon: "wrench", image: "", displayOrder: "", active: true };
const emptyPerson = {
  fullName: "",
  subcategoryId: "",
  phone: "",
  whatsappNumber: "",
  district: "Alappuzha",
  locality: "",
  latitude: "9.6849",
  longitude: "76.3375",
  experienceYears: "",
  bio: "",
  profilePhotoUrl: "",
  isVerified: false,
  isAvailable: true,
  status: "approved" as Freelancer["status"],
};

export default function AdminFreelancersPage() {
  const [subs, setSubs] = useState<FreelancerSubcategory[]>([]);
  const [people, setPeople] = useState<Freelancer[]>([]);
  const [subForm, setSubForm] = useState(emptySub);
  const [editingSub, setEditingSub] = useState<string | null>(null);
  const [personForm, setPersonForm] = useState(emptyPerson);
  const [service, setService] = useState<ServiceDraft>({ licenseNumber: "", address: "", workStart: "09:00", workEnd: "18:00", workDays: ["Mon", "Tue", "Wed", "Thu", "Fri"], hasFieldService: true, serviceRadiusKm: 5, latitude: "9.6849", longitude: "76.3375" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(() => {
    fetch("/api/admin/freelancers", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setSubs(d.subcategories ?? []);
        setPeople(d.freelancers ?? []);
      })
      .catch(() => setError("Could not load freelancers"));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function fileToImage(file: File, apply: (url: string) => void) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    apply(canvas.toDataURL("image/jpeg", 0.8));
  }

  async function saveSub(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const payload = { ...subForm, display_order: subForm.displayOrder, is_active: subForm.active, icon_url: subForm.image };
    const res = await fetch(editingSub ? `/api/admin/freelancer-subcategories/${editingSub}` : "/api/admin/freelancer-subcategories", {
      method: editingSub ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not save sub-category");
      return;
    }
    setSubForm(emptySub);
    setEditingSub(null);
    setNotice("Sub-category saved.");
    load();
  }

  async function toggleSub(item: FreelancerSubcategory) {
    await fetch(`/api/admin/freelancer-subcategories/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !item.active }),
    });
    load();
  }

  async function savePerson(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/admin/freelancers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: personForm.fullName,
        subcategory_id: personForm.subcategoryId,
        phone: personForm.phone,
        whatsapp_number: personForm.whatsappNumber || personForm.phone,
        district: personForm.district,
        locality: personForm.locality,
        latitude: Number(service.latitude),
        longitude: Number(service.longitude),
        license_number: service.licenseNumber,
        address: service.address,
        work_start: service.workStart,
        work_end: service.workEnd,
        work_days: service.workDays,
        has_field_service: service.hasFieldService,
        service_radius_km: service.serviceRadiusKm,
        experience_years: Number(personForm.experienceYears || 0),
        bio: personForm.bio,
        profile_photo_url: personForm.profilePhotoUrl,
        plan_type: "free",
        is_available: personForm.isAvailable,
        status: personForm.status,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not add profile");
      return;
    }
    setPersonForm(emptyPerson);
    setNotice("Freelancer profile added.");
    load();
  }

  async function patchPerson(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/freelancers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Could not update profile");
      return;
    }
    load();
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Freelancers and sub-categories</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Trades shown on the Freelancer screen, and the worker profiles listed by district.</p>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-emerald-700">{notice}</p> : null}

      <form onSubmit={saveSub} className="mt-5 grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
        <p className="font-semibold md:col-span-2">{editingSub ? "Edit sub-category" : "Add job profile sub-category"}</p>
        <input required placeholder="Name, e.g. AC Mechanic" value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} className="rounded-xl border px-3 py-3" />
        <input type="number" placeholder="Display order" value={subForm.displayOrder} onChange={(e) => setSubForm({ ...subForm, displayOrder: e.target.value })} className="rounded-xl border px-3 py-3" />
        <label className="text-sm">Icon
          <input type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void fileToImage(file, (url) => setSubForm((current) => ({ ...current, image: url }))); }} />
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={subForm.active} onChange={(e) => setSubForm({ ...subForm, active: e.target.checked })} /> Active</label>
        <div className="flex gap-2 md:col-span-2">
          <button className="rounded-xl bg-blue-800 px-4 py-3 font-semibold text-white">{editingSub ? "Save sub-category" : "Add sub-category"}</button>
          {editingSub ? <button type="button" onClick={() => { setEditingSub(null); setSubForm(emptySub); }} className="rounded-xl bg-slate-100 px-4 py-3">Cancel</button> : null}
        </div>
      </form>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs uppercase text-slate-500"><tr><th className="px-2 py-2">Trade</th><th className="px-2 py-2">Order</th><th className="px-2 py-2">Status</th><th /></tr></thead>
          <tbody>
            {[...subs].sort((a, b) => a.displayOrder - b.displayOrder).map((item) => (
              <tr key={item.id} className="border-t bg-white">
                <td className="px-2 py-3 font-semibold">{item.name}</td>
                <td className="px-2 py-3">{item.displayOrder}</td>
                <td className="px-2 py-3">
                  <button type="button" onClick={() => toggleSub(item)} className={`rounded-full px-2 py-1 text-xs font-bold ${item.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>{item.active ? "ON" : "OFF"}</button>
                </td>
                <td className="px-2 py-3 text-right">
                  <button type="button" className="text-blue-800" onClick={() => { setEditingSub(item.id); setSubForm({ name: item.name, icon: item.icon, image: item.image, displayOrder: String(item.displayOrder), active: item.active }); }}>Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={savePerson} className="mt-8 grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-2">
        <p className="font-semibold md:col-span-2">Add freelancer profile</p>
        <input required placeholder="Full name" value={personForm.fullName} onChange={(e) => setPersonForm({ ...personForm, fullName: e.target.value })} className="rounded-xl border px-3 py-3" />
        <select required value={personForm.subcategoryId} onChange={(e) => setPersonForm({ ...personForm, subcategoryId: e.target.value })} className="rounded-xl border px-3 py-3">
          <option value="">Sub-category</option>
          {subs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <input required placeholder="Phone" value={personForm.phone} onChange={(e) => setPersonForm({ ...personForm, phone: e.target.value })} className="rounded-xl border px-3 py-3" />
        <input placeholder="WhatsApp with country code" value={personForm.whatsappNumber} onChange={(e) => setPersonForm({ ...personForm, whatsappNumber: e.target.value })} className="rounded-xl border px-3 py-3" />
        <input placeholder="District" value={personForm.district} onChange={(e) => setPersonForm({ ...personForm, district: e.target.value })} className="rounded-xl border px-3 py-3" />
        <input placeholder="Locality" value={personForm.locality} onChange={(e) => setPersonForm({ ...personForm, locality: e.target.value })} className="rounded-xl border px-3 py-3" />
        <ServiceAreaFields value={service} onChange={setService} />
        <input type="number" min="0" placeholder="Years of experience" value={personForm.experienceYears} onChange={(e) => setPersonForm({ ...personForm, experienceYears: e.target.value })} className="rounded-xl border px-3 py-3" />
        <select value={personForm.status} onChange={(e) => setPersonForm({ ...personForm, status: e.target.value as Freelancer["status"] })} className="rounded-xl border px-3 py-3">
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
        </select>
        <textarea placeholder="Bio" value={personForm.bio} onChange={(e) => setPersonForm({ ...personForm, bio: e.target.value })} className="rounded-xl border px-3 py-3 md:col-span-2" />
        <label className="text-sm md:col-span-2">Profile photo
          <input type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) void fileToImage(file, (url) => setPersonForm((current) => ({ ...current, profilePhotoUrl: url }))); }} />
        </label>
        <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" checked={personForm.isAvailable} onChange={(e) => setPersonForm({ ...personForm, isAvailable: e.target.checked })} /> Available</label>
        <p className="text-xs text-slate-500 md:col-span-2">New profiles start on the Free plan with no verified tick. Grant Pro after payment from the list below.</p>
        <button className="rounded-xl bg-blue-800 px-4 py-3 font-semibold text-white md:col-span-2">Add profile</button>
      </form>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="text-xs uppercase text-slate-500"><tr><th className="px-2 py-2">Worker</th><th className="px-2 py-2">Trade</th><th className="px-2 py-2">Place</th><th className="px-2 py-2">Status</th><th /></tr></thead>
          <tbody>
            {people.map((person) => (
              <tr key={person.id} className="border-t bg-white">
                <td className="px-2 py-3">
                  <p className="font-semibold">{person.fullName}</p>
                  <p className="text-xs text-slate-500">{person.phone}</p>
                </td>
                <td className="px-2 py-3">{subs.find((item) => item.id === person.subcategoryId)?.name ?? person.subcategoryId}</td>
                <td className="px-2 py-3 text-xs">{person.locality}, {person.district}</td>
                <td className="px-2 py-3 text-xs">{person.status} · {person.planType === "pro" ? `Pro until ${person.verifiedUntil}` : "Free"}{person.isAvailable ? " · Available" : " · Unavailable"}</td>
                <td className="px-2 py-3 text-right">
                  <span className="mr-3 inline-block align-middle"><BadgeToggle on={person.isVerifiedBadge === true} onChange={(next) => void patchPerson(person.id, { is_verified_badge: next })} /></span>
                  <label className="mr-3 text-xs font-semibold">Priority <input type="number" min={0} max={99} defaultValue={person.listingPriority ?? 0} onBlur={(e) => void patchPerson(person.id, { listing_priority: Number(e.target.value) })} className="w-14 rounded-lg border px-1 py-1 font-normal" /></label>
                  <button type="button" className="mr-2 text-blue-800" onClick={() => patchPerson(person.id, { status: person.status === "approved" ? "pending" : "approved" })}>{person.status === "approved" ? "Unapprove" : "Approve"}</button>
                  {person.planType === "pro" ? <button type="button" className="mr-2 text-blue-800" onClick={() => patchPerson(person.id, { plan_type: "free" })}>Revoke Pro</button> : (
                    <form className="mr-2 inline-flex gap-1" onSubmit={(e) => { e.preventDefault(); const until = new FormData(e.currentTarget).get("until"); patchPerson(person.id, { plan_type: "pro", verified_until: until }); }}>
                      <input name="until" type="date" required className="rounded-lg border px-1 py-1 text-xs" />
                      <button className="text-blue-800">Grant Pro</button>
                    </form>
                  )}
                  <button type="button" className="text-blue-800" onClick={() => patchPerson(person.id, { is_available: !person.isAvailable })}>{person.isAvailable ? "Mark unavailable" : "Mark available"}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminChrome>
  );
}
