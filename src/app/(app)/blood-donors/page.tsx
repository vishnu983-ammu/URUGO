"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LoadMore } from "@/components/LoadMore";
import { useLocale } from "@/components/LocaleProvider";
import { usePlace } from "@/hooks/usePlace";
import { BLOOD_GROUPS, type BloodGroup } from "@/lib/types";

type Profile = { fullName: string; phoneNumber: string; district: string };
type Donor = {
  full_name: string;
  phone_number: string;
  district: string;
  town: string;
  age: number;
  blood_group: BloodGroup;
  consent_given: boolean;
  anonymous: boolean;
  available: boolean;
  contact_request: boolean;
  contact_call: boolean;
  contact_whatsapp: boolean;
  updated_at: string;
};
type PublicDonor = {
  id: string;
  anonymous: boolean;
  full_name: string;
  district: string;
  town: string;
  age: number;
  blood_group: BloodGroup;
  call: string;
  whatsapp: string;
  request: string;
  distance_km: number | null;
};
type Incoming = { id: string; status: string; createdAt: string };

export default function BloodDonorsPage() {
  const router = useRouter();
  const { lang, t } = useLocale();
  const { place, status } = usePlace();
  const placeRef = useRef(place);
  const filtersRef = useRef({ group: "", district: "", town: "" });
  const districtPicked = useRef(false);
  placeRef.current = place;
  const [ready, setReady] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [donor, setDonor] = useState<Donor | null>(null);
  const [editing, setEditing] = useState(false);
  const [bloodGroup, setBloodGroup] = useState("");
  const [age, setAge] = useState("");
  const [district, setDistrict] = useState("");
  const [town, setTown] = useState("");
  const [available, setAvailable] = useState(true);
  const [anonymous, setAnonymous] = useState(true);
  const [contactRequest, setContactRequest] = useState(true);
  const [contactCall, setContactCall] = useState(false);
  const [contactWhatsapp, setContactWhatsapp] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [directory, setDirectory] = useState<PublicDonor[]>([]);
  const [incoming, setIncoming] = useState<Incoming[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [filterGroup, setFilterGroup] = useState("");
  const [filterDistrict, setFilterDistrict] = useState("");
  const [filterTown, setFilterTown] = useState("");
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);
  filtersRef.current = { group: filterGroup, district: filterDistrict, town: filterTown };

  async function load(filters?: { group?: string; district?: string; town?: string }, nextPage = 1) {
    const params = new URLSearchParams();
    const group = filters?.group ?? filtersRef.current.group;
    const chosenDistrict = filters?.district ?? filtersRef.current.district;
    const area = filters?.town ?? filtersRef.current.town;
    const here = placeRef.current;
    if (group) params.set("group", group);
    if (chosenDistrict) params.set("district", chosenDistrict);
    if (area.trim()) params.set("town", area.trim());
    if (here) {
      params.set("lat", String(here.latitude));
      params.set("lng", String(here.longitude));
    }
    params.set("page", String(nextPage));
    params.set("limit", "18");
    const data = await fetch(`/api/blood-donors?${params.toString()}`).then((res) => res.json()).catch(() => null);
    if (!data || data.error) {
      setError(data?.error ?? "Could not load Blood Donors.");
      return;
    }
    setProfile(data.profile ?? null);
    setDonor(data.donor ?? null);
    if (new URLSearchParams(window.location.search).get("register") === "1" && data.profile && !data.donor) setRegistering(true);
    setMore(Boolean(data.hasMore));
    setPage(nextPage);
    setDirectory((prev) => nextPage > 1 ? [...prev, ...(data.directory ?? [])] : (data.directory ?? []));
    setIncoming(data.incoming ?? []);
    setDistricts(data.districts ?? []);
    if (!filters) {
      setBloodGroup(data.donor?.blood_group ?? "");
      setAge(data.donor?.age ? String(data.donor.age) : "");
      setDistrict(data.donor?.district || data.profile?.district || "");
      setTown(data.donor?.town ?? "");
      setAvailable(data.donor?.available !== false);
      setAnonymous(data.donor ? data.donor.anonymous === true : true);
      setContactRequest(data.donor ? data.donor.contact_request === true : true);
      setContactCall(data.donor ? data.donor.contact_call === true : false);
      setContactWhatsapp(data.donor ? data.donor.contact_whatsapp === true : false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    if (!districtPicked.current && place?.district) setFilterDistrict(place.district);
    if (!districtPicked.current && !place?.district && status === "detecting") return;
    const active = districtPicked.current ? filtersRef.current.district : (place?.district || "");
    setDirectory([]);
    void load({ district: active }).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [place?.district, place?.latitude, place?.longitude, status]);

  function openRegistration() {
    if (!profile) {
      router.push(`/login?next=${encodeURIComponent("/blood-donors?register=1")}`);
      return;
    }
    setEditing(false);
    setConsent(false);
    setRegistering(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!bloodGroup || !consent) return;
    setSaving(true);
    setError("");
    const res = await fetch("/api/blood-donors", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        blood_group: bloodGroup,
        age: Number(age),
        district,
        town,
        available,
        anonymous,
        contact_request: contactRequest,
        contact_call: contactCall,
        contact_whatsapp: contactWhatsapp,
        is_consent_checked: true,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error ?? "Could not save.");
      return;
    }
    setDonor(data.donor);
    setConsent(false);
    setEditing(false);
    setRegistering(false);
    await load();
  }

  async function requestHelp(id: string) {
    const res = await fetch("/api/blood-donors/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ donorId: id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) setError(data.error ?? "Could not send the request.");
    await load();
  }

  async function decide(id: string, status: "approved" | "rejected") {
    await fetch("/api/blood-donors/requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await load();
  }

  if (!ready) return <p className="p-6 text-sm text-slate-500">Loading donors…</p>;

  const showForm = Boolean(profile) && (registering || editing);
  const contactReady = contactRequest || contactCall || contactWhatsapp;
  const canSave = Boolean(bloodGroup) && consent && contactReady && !saving;

  return (
    <div className="px-4 py-6">
      <Link href="/" className="text-sm font-semibold text-blue-700">Home</Link>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-rose-700">{t("bloodDonors")}</p>
          <h1 className="text-2xl font-bold">{t("findDonor")}</h1>
          <p className="mt-1 text-sm text-slate-500">Search without signing in. Donor cards show only the contact modes chosen at registration.</p>
        </div>
        {!donor && !showForm ? (
          <button type="button" onClick={openRegistration} className="shrink-0 rounded-2xl bg-rose-700 px-3 py-2 text-right text-sm font-bold text-white">
            {t("donateBlood")}
            <span className="mt-0.5 block text-[10px] font-semibold text-white/80">{t("registerDonor")}</span>
          </button>
        ) : null}
      </div>

      {donor && !showForm ? (
        <section className="mt-5 space-y-2 rounded-3xl bg-white p-4 text-sm shadow-sm">
          <Row label={t("name")} value={donor.full_name} />
          <Row label={t("mobile")} value={donor.phone_number} />
          <Row label="Age" value={String(donor.age || "")} />
          <Row label={t("district")} value={donor.district || t("notSet")} />
          <Row label="Town" value={donor.town || t("notSet")} />
          <Row label={t("bloodGroup")} value={donor.blood_group} />
          <Row label="Available" value={donor.available ? "Yes" : "No"} />
          <Row label="Listing" value={donor.anonymous ? (lang === "ml" ? t("anonymousMl") : t("anonymous")) : "Name visible"} />
          <Row label={t("contactMode")} value={[donor.contact_request ? t("requestMode") : "", donor.contact_call ? t("callMode") : "", donor.contact_whatsapp ? t("whatsappMode") : ""].filter(Boolean).join(", ")} />
          <p className="pt-1 text-xs text-slate-400">Updated {new Date(donor.updated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
          <button
            type="button"
            onClick={() => {
              setBloodGroup(donor.blood_group);
              setAge(donor.age ? String(donor.age) : "");
              setDistrict(donor.district);
              setTown(donor.town);
              setAvailable(donor.available);
              setAnonymous(donor.anonymous);
              setContactRequest(donor.contact_request);
              setContactCall(donor.contact_call);
              setContactWhatsapp(donor.contact_whatsapp);
              setConsent(false);
              setEditing(true);
            }}
            className="mt-2 w-full rounded-2xl bg-blue-600 py-3 font-semibold text-white"
          >
            {t("edit")}
          </button>
        </section>
      ) : null}

      {incoming.some((item) => item.status === "pending") ? (
        <section className="mt-4 rounded-3xl bg-rose-50 p-4">
          <h2 className="font-bold">Emergency requests</h2>
          <div className="mt-2 space-y-2">
            {incoming.filter((item) => item.status === "pending").map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3 text-sm">
                <span>Someone needs your blood group.</span>
                <span className="flex gap-2">
                  <button type="button" onClick={() => void decide(item.id, "approved")} className="rounded-full bg-emerald-700 px-3 py-1.5 font-bold text-white">Approve</button>
                  <button type="button" onClick={() => void decide(item.id, "rejected")} className="rounded-full bg-white px-3 py-1.5 font-bold text-red-800">Reject</button>
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {showForm && profile ? (
        <form onSubmit={save} className="mt-5 space-y-3">
          <Field label={t("name")} value={profile.fullName} />
          <Field label={t("mobile")} value={profile.phoneNumber} />
          <label className="block text-sm font-medium">Age
            <input value={age} onChange={(e) => setAge(e.target.value)} inputMode="numeric" className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3" />
          </label>
          <label className="block text-sm font-medium">{t("district")}
            <select value={district} onChange={(e) => setDistrict(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3">
              <option value="">Select district</option>
              {districts.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Town / location
            <input value={town} onChange={(e) => setTown(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3" />
          </label>
          <label className="block text-sm font-medium">
            {t("bloodGroup")}
            <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3">
              <option value="">{t("selectGroup")}</option>
              {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
            </select>
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t("contactMode")}</legend>
            <label className="block rounded-2xl bg-white p-4 text-sm">
              <span className="flex items-center gap-3 font-semibold"><input type="checkbox" checked={contactRequest} onChange={(e) => setContactRequest(e.target.checked)} />{t("requestMode")}</span>
              <span className="mt-1 block pl-7 text-xs leading-5 text-slate-600">{t("requestModeNote")}</span>
            </label>
            <label className="block rounded-2xl bg-white p-4 text-sm">
              <span className="flex items-center gap-3 font-semibold"><input type="checkbox" checked={contactCall} onChange={(e) => setContactCall(e.target.checked)} />{t("callMode")}</span>
              <span className="mt-1 block pl-7 text-xs leading-5 text-slate-600">{t("callModeNote")}</span>
            </label>
            <label className="block rounded-2xl bg-white p-4 text-sm">
              <span className="flex items-center gap-3 font-semibold"><input type="checkbox" checked={contactWhatsapp} onChange={(e) => setContactWhatsapp(e.target.checked)} />{t("whatsappMode")}</span>
              <span className="mt-1 block pl-7 text-xs leading-5 text-slate-600">{t("whatsappModeNote")}</span>
            </label>
          </fieldset>
          <label className="flex items-center gap-3 rounded-2xl bg-white p-4 text-sm">
            <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
            <span>Available to donate</span>
          </label>
          <label className="flex items-start gap-3 rounded-2xl bg-white p-4 text-sm">
            <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="mt-1" />
            <span>Anonymous donor. Hide my name on the public list. Phone contact follows the mode selected above.</span>
          </label>
          <label className="flex items-start gap-3 rounded-2xl bg-white p-4 text-sm">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            <span>{t("consent")}</span>
          </label>
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          <div className="flex gap-2">
            <button type="submit" disabled={!canSave} className="flex-1 rounded-2xl bg-blue-600 py-3 font-semibold text-white disabled:bg-slate-300">
              {saving ? t("saving") : t("save")}
            </button>
            {editing || registering ? (
              <button type="button" onClick={() => { setEditing(false); setRegistering(false); setConsent(false); }} className="rounded-2xl bg-white px-4 py-3 font-semibold">
                {t("cancel")}
              </button>
            ) : null}
          </div>
        </form>
      ) : null}

      <section className="mt-6">
        <h2 className="font-bold">{t("donorList")}</h2>
        <p className="mt-1 text-xs text-slate-500">{t("nearestFirst")}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <select value={filterGroup} onChange={(e) => { setFilterGroup(e.target.value); void load({ group: e.target.value }); }} className="rounded-xl border bg-white px-3 py-3 text-sm" aria-label={t("bloodGroup")}>
            <option value="">{t("bloodGroup")}</option>
            {BLOOD_GROUPS.map((group) => <option key={group}>{group}</option>)}
          </select>
          <select value={filterDistrict} onChange={(e) => { const next = e.target.value || place?.district || ""; districtPicked.current = Boolean(e.target.value); setFilterDistrict(next); setDirectory([]); void load({ district: next }); }} className="rounded-xl border bg-white px-3 py-3 text-sm" aria-label={t("location")}>
            <option value="">{place?.district ? t("nearMe") : "Choose a district"}</option>
            {districts.map((name) => <option key={name}>{name}</option>)}
          </select>
          <input value={filterTown} onChange={(e) => setFilterTown(e.target.value)} onBlur={() => void load()} placeholder="Town or location" className="col-span-2 rounded-xl border bg-white px-3 py-3 text-sm" />
        </div>
        {directory.length === 0 ? <p className="mt-2 text-sm text-slate-500">{t("noDonors")}</p> : (
          <div className="mt-2 space-y-2">
            {directory.map((person) => (
              <article key={person.id} className="flex items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-sm">
                <div className="min-w-0">
                  <p className="font-bold">{person.anonymous || !person.full_name ? (lang === "ml" ? t("anonymousMl") : t("anonymous")) : person.full_name}</p>
                  <p className="text-sm text-slate-600">{person.blood_group}{person.age ? ` · ${person.age}` : ""}{person.town ? ` · ${person.town}` : ""}{person.district ? ` · ${person.district}` : ""}{person.distance_km != null ? ` · ${person.distance_km} km` : ""}</p>
                </div>
                <div className="flex shrink-0 flex-col gap-2">
                  {person.call ? <a href={person.call} className="rounded-full bg-blue-600 px-4 py-2 text-center text-sm font-bold text-white">{lang === "ml" ? t("callMl") : t("call")}</a> : null}
                  {person.whatsapp ? <a href={person.whatsapp} target="_blank" rel="noreferrer" className="rounded-full bg-[#25D366] px-4 py-2 text-center text-sm font-bold text-slate-900">WhatsApp</a> : null}
                  {person.request === "needed" && profile ? <button type="button" onClick={() => void requestHelp(person.id)} className="rounded-full bg-rose-700 px-4 py-2 text-sm font-bold text-white">{t("requestBlood")}</button> : null}
                  {person.request === "needed" && !profile ? <Link href="/login?next=/blood-donors" className="rounded-full bg-rose-700 px-4 py-2 text-center text-sm font-bold text-white">{t("requestBlood")}</Link> : null}
                  {person.request === "pending" ? <span className="text-xs font-semibold text-slate-500">Request sent</span> : null}
                </div>
              </article>
            ))}
            <LoadMore show={more} onClick={() => void load(undefined, page + 1)} />
          </div>
        )}
      </section>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input readOnly value={value} className="mt-1 w-full rounded-xl border border-blue-100 bg-slate-50 px-3 py-3 text-slate-700" />
    </label>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <p><span className="text-slate-500">{label}</span> <span className="font-semibold">{value}</span></p>
  );
}
