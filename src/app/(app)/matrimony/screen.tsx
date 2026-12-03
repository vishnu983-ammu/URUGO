"use client";

import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PhotoPaywall } from "@/components/PhotoPaywall";
import { usePlace } from "@/hooks/usePlace";
import { LoadMore } from "@/components/LoadMore";
import { compressImage } from "@/lib/compress-image";
import { NAKSHATRAMS } from "@/lib/matrimony";

type Card = {
  id: string;
  name: string;
  gender: "female" | "male";
  age: number;
  dob: string;
  height: string;
  maritalStatus: string;
  star: string;
  rasi: string;
  starLocked: boolean;
  religion: string;
  caste: string;
  motherTongue: string;
  diet: string;
  education: string;
  profession: string;
  company: string;
  income: string;
  workLocation: string;
  about: string;
  fatherName: string;
  fatherOccupation: string;
  motherName: string;
  motherOccupation: string;
  siblings: string;
  familyType: string;
  houseName: string;
  address: string;
  addressLocked: boolean;
  district: string;
  state: string;
  photoLocked: boolean;
  photoUrl: string;
  phone: string;
  interest: string;
  shortlisted: boolean;
  pending: string[];
};

type ActivityItem = { id: string; kind?: string; direction: string; name: string; profileId: string; status?: string; mobileAnswered?: boolean; mobileShared?: boolean };

function readImage(file: File) {
  return compressImage(file);
}

function payload(form: FormData, photo = "") {
  return {
    name: String(form.get("name") ?? ""),
    gender: String(form.get("gender") ?? ""),
    dob: String(form.get("dob") ?? ""),
    height: String(form.get("height") ?? ""),
    marital_status: String(form.get("marital_status") ?? ""),
    star: String(form.get("star") ?? ""),
    rasi: String(form.get("rasi") ?? ""),
    religion: String(form.get("religion") ?? ""),
    caste: String(form.get("caste") ?? ""),
    mother_tongue: String(form.get("mother_tongue") ?? ""),
    diet: String(form.get("diet") ?? ""),
    education: String(form.get("education") ?? ""),
    profession: String(form.get("profession") ?? ""),
    company: String(form.get("company") ?? ""),
    income: String(form.get("income") ?? ""),
    work_location: String(form.get("work_location") ?? ""),
    about: String(form.get("about") ?? ""),
    father_name: String(form.get("father_name") ?? ""),
    father_occupation: String(form.get("father_occupation") ?? ""),
    mother_name: String(form.get("mother_name") ?? ""),
    mother_occupation: String(form.get("mother_occupation") ?? ""),
    siblings: String(form.get("siblings") ?? ""),
    family_type: String(form.get("family_type") ?? ""),
    house_name: String(form.get("house_name") ?? ""),
    address: String(form.get("address") ?? ""),
    district: String(form.get("district") ?? ""),
    state: String(form.get("state") ?? "Kerala"),
    phone: String(form.get("phone") ?? ""),
    photo_locked: form.get("photo_locked") === "on",
    star_locked: form.get("star_locked") === "on",
    address_locked: form.get("address_locked") === "on",
    photo_url: photo,
  };
}

function Fields({ districts, district, privacy, values }: { districts: string[]; district: string; privacy: { lockStar: boolean; lockAddress: boolean; lockPhoto: boolean }; values?: Record<string, string | boolean> }) {
  const value = (key: string) => String(values?.[key] ?? "");
  const checked = (key: string, fallback: boolean) => typeof values?.[key] === "boolean" ? Boolean(values[key]) : fallback;
  return (
    <>
      <h2 className="pt-2 font-bold text-[#9f1239]">Basic & Horoscope</h2>
      <input name="name" required defaultValue={value("name")} placeholder="Full name" className="rounded-xl border px-3 py-3" />
      <select name="gender" required defaultValue={value("gender")} className="rounded-xl border px-3 py-3"><option value="">Gender</option><option value="female">Female</option><option value="male">Male</option></select>
      <input name="dob" required type="date" defaultValue={value("dob")} className="rounded-xl border px-3 py-3" />
      <input name="height" required defaultValue={value("height")} placeholder="Height, for example 165 cm" className="rounded-xl border px-3 py-3" />
      <select name="marital_status" required defaultValue={value("maritalStatus")} className="rounded-xl border px-3 py-3"><option value="">Marital status</option><option>Never married</option><option>Divorced</option><option>Widowed</option></select>
      <select name="star" required defaultValue={value("star")} className="rounded-xl border px-3 py-3"><option value="">Star / nakshatram</option>{NAKSHATRAMS.map((item) => <option key={item}>{item}</option>)}</select>
      <input name="rasi" defaultValue={value("rasi")} placeholder="Rasi, optional" className="rounded-xl border px-3 py-3" />
      <input name="religion" required defaultValue={value("religion")} placeholder="Religion" className="rounded-xl border px-3 py-3" />
      <input name="caste" required defaultValue={value("caste")} placeholder="Caste / community" className="rounded-xl border px-3 py-3" />
      <input name="mother_tongue" required defaultValue={value("motherTongue")} placeholder="Mother tongue" className="rounded-xl border px-3 py-3" />
      <select name="diet" defaultValue={value("diet")} className="rounded-xl border px-3 py-3"><option value="">Diet / habits</option><option>Vegetarian</option><option>Non-vegetarian</option><option>Eggetarian</option></select>
      <textarea name="about" defaultValue={value("about")} placeholder="About me" className="rounded-xl border px-3 py-3" />
      <h2 className="pt-2 font-bold text-[#9f1239]">Education & Career</h2>
      <input name="education" required defaultValue={value("education")} placeholder="Highest education" className="rounded-xl border px-3 py-3" />
      <input name="profession" required defaultValue={value("profession")} placeholder="Occupation / job role" className="rounded-xl border px-3 py-3" />
      <input name="company" defaultValue={value("company")} placeholder="Company / sector" className="rounded-xl border px-3 py-3" />
      <input name="income" defaultValue={value("income")} placeholder="Annual income" className="rounded-xl border px-3 py-3" />
      <input name="work_location" defaultValue={value("workLocation")} placeholder="Work location" className="rounded-xl border px-3 py-3" />
      <h2 className="pt-2 font-bold text-[#9f1239]">Family Details</h2>
      <input name="father_name" required defaultValue={value("fatherName")} placeholder="Father's name" className="rounded-xl border px-3 py-3" />
      <input name="father_occupation" defaultValue={value("fatherOccupation")} placeholder="Father's occupation" className="rounded-xl border px-3 py-3" />
      <input name="mother_name" required defaultValue={value("motherName")} placeholder="Mother's name" className="rounded-xl border px-3 py-3" />
      <input name="mother_occupation" defaultValue={value("motherOccupation")} placeholder="Mother's occupation" className="rounded-xl border px-3 py-3" />
      <textarea name="siblings" defaultValue={value("siblings")} placeholder="Brothers / sisters and marital status" className="rounded-xl border px-3 py-3" />
      <input name="family_type" defaultValue={value("familyType")} placeholder="Family type / values" className="rounded-xl border px-3 py-3" />
      <input name="house_name" required defaultValue={value("houseName")} placeholder="House name" className="rounded-xl border px-3 py-3" />
      <textarea name="address" required defaultValue={value("address")} placeholder="Full address" className="rounded-xl border px-3 py-3" />
      <select name="district" required defaultValue={value("district") || district || "Alappuzha"} className="rounded-xl border px-3 py-3">{districts.map((item) => <option key={item}>{item}</option>)}</select>
      <input name="state" defaultValue={value("state") || "Kerala"} placeholder="State" className="rounded-xl border px-3 py-3" />
      <h2 className="pt-2 font-bold text-[#9f1239]">Privacy locks</h2>
      <label className="flex items-center gap-2 text-sm font-semibold"><input name="photo_locked" type="checkbox" defaultChecked={checked("photoLocked", privacy.lockPhoto)} /> Photo lock</label>
      <label className="flex items-center gap-2 text-sm font-semibold"><input name="star_locked" type="checkbox" defaultChecked={checked("starLocked", privacy.lockStar)} /> Hide star / nakshatram until I accept a request</label>
      <label className="flex items-center gap-2 text-sm font-semibold"><input name="address_locked" type="checkbox" defaultChecked={checked("addressLocked", privacy.lockAddress)} /> Hide house name and address until I accept a request</label>
      <p className="text-xs text-slate-500">Your mobile number stays hidden until you accept interest and choose Yes.</p>
    </>
  );
}

export default function MatrimonyPage() {
  const { place, status } = usePlace();
  const [data, setData] = useState<{ access: string; signedIn: boolean; districts: string[]; offer: { required: boolean; fee: number; promo: boolean }; privacy: { lockStar: boolean; lockAddress: boolean; lockPhoto: boolean }; profiles: Card[]; alerts: number; activity: { pending: ActivityItem[]; interested: ActivityItem[]; rejected: ActivityItem[]; shortlisted: Card[] }; mine: (Card & { status: string; reason?: string; photoLocked: boolean; starLocked: boolean; addressLocked: boolean }) | null; paymentQrUrl: string; paymentNote: string; paymentUpi: string } | null>(null);
  const [district, setDistrict] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [notes, setNotes] = useState(false);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [screen, setScreen] = useState<"home" | "search" | "activity" | "profile">("home");
  const [activityTab, setActivityTab] = useState<"pending" | "interested" | "shortlisted" | "rejected">("pending");
  const [results, setResults] = useState<Card[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);
  const [searchMore, setSearchMore] = useState(false);
  const [searchPage, setSearchPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");

  function load(nextDistrict = district, nextPage = 1) {
    const params = new URLSearchParams();
    if (nextDistrict) params.set("district", nextDistrict);
    params.set("page", String(nextPage));
    params.set("limit", "18");
    fetch(`/api/matrimony?${params}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((body) => {
        setMore(Boolean(body.hasMore));
        setPage(nextPage);
        setData((prev) => nextPage > 1 && prev ? { ...body, profiles: [...prev.profiles, ...(body.profiles ?? [])] } : body);
      })
      .catch(() => setMessage("Could not load Matrimony."));
  }

  const pickedDistrict = useRef(false);

  useEffect(() => {
    if (pickedDistrict.current) return;
    if (place?.district) {
      setDistrict(place.district);
      load(place.district, 1);
      return;
    }
    if (status === "detecting") return;
    setDistrict("");
    load("", 1);
  }, [place?.district, status]);

  async function submit(form: FormData, receipt = "", transactionId = "") {
    setBusy(true);
    const proof = form.get("proof");
    const selfie = form.get("selfie");
    const photo = form.get("photo");
    if (!(proof instanceof File) || proof.size === 0 || !(selfie instanceof File) || selfie.size === 0) {
      setBusy(false);
      setMessage("Upload both the ID proof and a clear selfie before submitting.");
      return;
    }
    const body = { ...payload(form, photo instanceof File && photo.size ? await readImage(photo) : ""), proof_url: await readImage(proof), selfie_url: await readImage(selfie), receipt_url: receipt, transaction_id: transactionId };
    const res = await fetch("/api/matrimony", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await res.json().catch(() => ({}));
    setBusy(false);
    setPayOpen(false);
    setMessage(res.ok ? (result.status === "pending_payment" ? "Submitted. Your profile enters verification after the payment is verified." : "Submitted. Your profile is waiting for admin verification.") : result.error || "Could not submit.");
    if (res.ok) load();
  }

  async function onRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (data?.offer.required) {
      setPayOpen(true);
      return;
    }
    await submit(form);
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const photo = form.get("photo");
    const res = await fetch("/api/matrimony", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload(form, photo instanceof File && photo.size ? await readImage(photo) : "")) });
    const result = await res.json().catch(() => ({}));
    setBusy(false);
    setMessage(res.ok ? "Biodata updated." : result.error || "Could not update.");
    if (res.ok) { setEditing(false); load(); }
  }

  async function act(kind: string, profileId: string) {
    const res = await fetch("/api/matrimony/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, profile_id: profileId }) });
    const result = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Updated." : result.error || "Could not send that.");
    load();
  }

  async function decide(kind: string, id: string, status: "accepted" | "rejected", shareMobile?: boolean) {
    const res = await fetch("/api/matrimony/requests", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id, status, shareMobile }) });
    const result = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Updated." : result.error || "Could not update that.");
    load();
  }

  if (!data) return <main className="bg-[#fff7f4] p-4 pb-8 text-sm text-slate-500">Loading Matrimony…</main>;
  const shell = (body: ReactNode, nav = false) => (
    <main className={`bg-[#fff7f4] ${nav ? "pb-24" : "pb-6"}`}>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-[#fff7f4]/95 px-4 py-3 backdrop-blur">
        <Link href="/" className="rounded-full bg-white px-3 py-2 text-xs font-bold text-[#9f1239] shadow-sm">Back to Main App</Link>
        <p className="text-sm font-bold text-[#9f1239]">Matrimony</p>
        {nav ? <button type="button" aria-label="Notifications" onClick={() => { setScreen("profile"); setNotes(true); }} className="relative grid h-10 w-10 place-items-center rounded-full bg-white shadow-sm"><Bell />{data.alerts > 0 ? <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#9f1239] px-1 text-[10px] font-bold text-white">{data.alerts}</span> : null}</button> : <span className="w-10" />}
      </header>
      <div className="px-4">{body}</div>
      {nav ? <MatrimonyNav screen={screen} alerts={data.alerts} onChange={setScreen} /> : null}
    </main>
  );
  if (!data.signedIn) {
    return shell(<div><h1 className="text-2xl font-bold text-[#4c0519]">Create your biodata</h1><p className="mt-3 rounded-3xl bg-white p-4 text-sm leading-6 text-slate-700">Sign in and complete your Matrimony biodata, including ID proof, a selfie, and any registration fee, to view profiles.</p><Link href="/login?next=/matrimony" className="mt-4 inline-block rounded-full bg-[#9f1239] px-5 py-3 text-sm font-bold text-white">Sign in</Link></div>);
  }
  if (data.access === "unregistered" || data.mine?.status === "rejected") {
    return shell(
      <div>
        <h1 className="text-2xl font-bold text-[#4c0519]">Your biodata</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Register to browse the opposite gender in your district. Proof and selfie stay private to you and the Super Admin.</p>
        {data.offer.promo ? <p className="mt-2 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900">Launch offer: registration is free right now.</p> : null}
        {data.offer.required ? <p className="mt-2 text-sm font-semibold">Registration fee ₹{data.offer.fee}.</p> : <p className="mt-2 text-sm">Registration is free.</p>}
        {message ? <p className="mt-2 text-sm font-semibold text-[#9f1239]">{message}</p> : null}
        <form onSubmit={(event) => void onRegister(event)} className="mt-4 grid gap-3 rounded-3xl bg-white p-4 shadow-sm">
          <Fields districts={data.districts} district={district} privacy={data.privacy} />
          <input name="phone" required placeholder="Mobile number (kept private)" className="rounded-xl border border-rose-100 px-3 py-3" />
          <label className="text-sm font-semibold">Profile photo<input name="photo" type="file" accept="image/*" className="mt-1 block w-full text-sm" /></label>
          <label className="text-sm font-semibold">ID / address proof<input name="proof" required type="file" accept="image/*" className="mt-1 block w-full text-sm" /></label>
          <label className="text-sm font-semibold">Selfie<input name="selfie" required type="file" accept="image/*" className="mt-1 block w-full text-sm" /></label>
          <button disabled={busy} className="rounded-full bg-[#9f1239] px-5 py-3 text-sm font-bold text-white">{data.offer.required ? "Continue to payment" : "Submit for verification"}</button>
        </form>
        <PhotoPaywall open={payOpen} note={data.paymentNote || ""} qr={data.paymentQrUrl || ""} upi={data.paymentUpi || ""} busy={busy} featureTitle="Matrimony registration" amount={data.offer.fee} requireReference onClose={() => setPayOpen(false)} onSubmit={(shot, _quota, txn) => { const form = document.querySelector("form"); if (form) void submit(new FormData(form), shot, txn); }} />
      </div>,
    );
  }
  if (data.access !== "approved") {
    const waiting = data.access === "pending_payment" ? "Payment is waiting for Super Admin verification." : data.access === "blocked" ? "This profile is blocked." : "Your biodata is in the admin verification queue.";
    return shell(<div><h1 className="text-2xl font-bold text-[#4c0519]">Membership</h1><p className="mt-3 rounded-3xl bg-white p-4 text-sm leading-6">{waiting} Other profiles stay hidden until yours is approved.</p>{data.mine?.reason ? <p className="mt-2 text-sm text-red-700">{data.mine.reason}</p> : null}</div>);
  }

  async function runSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const key of ["district", "ageMin", "ageMax", "heightMin", "heightMax", "marital", "religion", "caste", "star", "education", "profession", "q"]) {
      const value = String(form.get(key) ?? "").trim();
      if (value) params.set(key, value);
    }
    params.set("page", "1");
    params.set("limit", "18");
    setSearching(true);
    setSearchQuery(params.toString());
    const body = await fetch(`/api/matrimony?${params}`, { cache: "no-store" }).then((res) => res.json()).catch(() => null);
    setSearching(false);
    setSearchPage(1);
    setSearchMore(Boolean(body?.hasMore));
    setResults(body?.profiles ?? []);
  }

  async function moreSearch() {
    const params = new URLSearchParams(searchQuery);
    params.set("page", String(searchPage + 1));
    const body = await fetch(`/api/matrimony?${params}`, { cache: "no-store" }).then((res) => res.json()).catch(() => null);
    setSearchPage((value) => value + 1);
    setSearchMore(Boolean(body?.hasMore));
    setResults((prev) => [...(prev ?? []), ...(body?.profiles ?? [])]);
  }

  const visible = data.profiles;
  const showing = data.mine?.gender === "male" ? "women" : "men";
  const prompts = data.activity.interested.filter((item) => item.direction === "received" && item.status === "accepted" && !item.mobileAnswered);

  const received = data.activity.interested.filter((item) => item.direction === "received");
  const sent = data.activity.interested.filter((item) => item.direction === "sent");
  const openProfile = [...data.profiles, ...data.activity.shortlisted, ...(results ?? [])].find((item) => item.id === selectedId);

  return shell(
    <div>
      {message ? <p className="mb-3 text-sm font-semibold text-[#9f1239]">{message}</p> : null}
      {screen === "home" ? (
        <div>
          <h1 className="text-2xl font-bold text-[#4c0519]">Matches</h1>
          <p className="mt-1 text-sm text-slate-600">Showing {showing} in {district || "every district"}.</p>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            <button type="button" onClick={() => { pickedDistrict.current = true; setDistrict("*"); load("*", 1); }} className={`shrink-0 rounded-full px-3 py-2 text-sm font-bold ${district === "*" ? "bg-[#9f1239] text-white" : "bg-white text-[#9f1239]"}`}>All districts</button>
            {data.districts.map((item) => <button key={item} type="button" onClick={() => { pickedDistrict.current = true; setDistrict(item); load(item, 1); }} className={`shrink-0 rounded-full px-3 py-2 text-sm font-bold ${district === item ? "bg-[#9f1239] text-white" : "bg-white text-[#9f1239]"}`}>{item}</button>)}
          </div>
          <div className="mt-3 grid gap-3">
            {visible.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm text-slate-500">No profiles in this district yet.</p> : null}
            {visible.map((item) => <CardView key={item.id} item={item} onOpen={() => setSelectedId(item.id)} onAct={act} />)}
            <LoadMore show={more} onClick={() => load(district, page + 1)} />
          </div>
        </div>
      ) : null}
      {screen === "search" ? (
        <div>
          <h1 className="text-2xl font-bold text-[#4c0519]">Search</h1>
          <form onSubmit={(event) => void runSearch(event)} className="mt-3 grid gap-2 rounded-3xl bg-white p-4 shadow-sm">
            <select name="district" defaultValue={district} className="rounded-xl border border-rose-100 px-3 py-3"><option value="">Any district</option>{data.districts.map((item) => <option key={item}>{item}</option>)}</select>
            <div className="grid grid-cols-2 gap-2">
              <input name="ageMin" type="number" placeholder="Age from" className="rounded-xl border border-rose-100 px-3 py-3" />
              <input name="ageMax" type="number" placeholder="Age to" className="rounded-xl border border-rose-100 px-3 py-3" />
              <input name="heightMin" type="number" placeholder="Height from cm" className="rounded-xl border border-rose-100 px-3 py-3" />
              <input name="heightMax" type="number" placeholder="Height to cm" className="rounded-xl border border-rose-100 px-3 py-3" />
            </div>
            <select name="marital" className="rounded-xl border border-rose-100 px-3 py-3"><option value="">Any marital status</option><option>Never married</option><option>Divorced</option><option>Widowed</option></select>
            <input name="religion" placeholder="Religion" className="rounded-xl border border-rose-100 px-3 py-3" />
            <input name="caste" placeholder="Caste / community" className="rounded-xl border border-rose-100 px-3 py-3" />
            <select name="star" className="rounded-xl border border-rose-100 px-3 py-3"><option value="">Any star</option>{NAKSHATRAMS.map((item) => <option key={item}>{item}</option>)}</select>
            <input name="education" placeholder="Education" className="rounded-xl border border-rose-100 px-3 py-3" />
            <input name="profession" placeholder="Occupation" className="rounded-xl border border-rose-100 px-3 py-3" />
            <input name="q" placeholder="Keywords" className="rounded-xl border border-rose-100 px-3 py-3" />
            <button disabled={searching} className="rounded-full bg-[#9f1239] px-4 py-3 text-sm font-bold text-white">Search biodata</button>
          </form>
          <div className="mt-3 grid gap-3">
            {results === null ? <p className="text-sm text-slate-500">Choose filters to search the opposite gender.</p> : results.length === 0 ? <p className="text-sm text-slate-500">No biodata matched.</p> : results.map((item) => <CardView key={item.id} item={item} onOpen={() => setSelectedId(item.id)} onAct={act} />)}
            <LoadMore show={searchMore} onClick={() => void moreSearch()} />
          </div>
        </div>
      ) : null}
      {screen === "activity" ? (
        <div>
          <h1 className="text-2xl font-bold text-[#4c0519]">Activity</h1>
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {(["pending", "interested", "shortlisted", "rejected"] as const).map((item) => <button key={item} type="button" onClick={() => setActivityTab(item)} className={`shrink-0 rounded-full px-3 py-2 text-sm font-bold capitalize ${activityTab === item ? "bg-[#9f1239] text-white" : "bg-white text-[#9f1239]"}`}>{item}</button>)}
          </div>
          {activityTab === "pending" ? <List items={data.activity.pending} empty="Nothing is waiting." onDecide={decide} /> : null}
          {activityTab === "interested" ? (
            <div className="mt-3 grid gap-4">
              <section><h2 className="font-bold text-[#9f1239]">Interested in you</h2>{received.length === 0 ? <p className="mt-2 text-sm text-slate-500">No incoming interests.</p> : received.map((item) => <InterestCard key={item.id} item={item} onDecide={decide} />)}</section>
              <section><h2 className="font-bold text-[#9f1239]">You showed interest</h2>{sent.length === 0 ? <p className="mt-2 text-sm text-slate-500">You have not sent interest yet.</p> : sent.map((item) => <InterestCard key={item.id} item={item} onDecide={decide} />)}</section>
            </div>
          ) : null}
          {activityTab === "shortlisted" ? <div className="mt-3 grid gap-3">{data.activity.shortlisted.length === 0 ? <p className="text-sm text-slate-500">No shortlisted profiles.</p> : data.activity.shortlisted.map((item) => <CardView key={item.id} item={item} onOpen={() => setSelectedId(item.id)} onAct={act} />)}</div> : null}
          {activityTab === "rejected" ? <List items={data.activity.rejected} empty="No declined requests." /> : null}
        </div>
      ) : null}
      {screen === "profile" && data.mine ? (
        <div>
          <h1 className="text-2xl font-bold text-[#4c0519]">My Profile</h1>
          <p className="mt-2 rounded-3xl bg-white p-4 text-sm leading-6">Status: {data.mine.status === "approved" ? "Verified member" : data.mine.status.replaceAll("_", " ")}. ID proof and selfie are on file for the Super Admin only.</p>
          {!editing ? <div className="mt-3 rounded-3xl bg-white p-4 shadow-sm"><BiodataSections item={data.mine as unknown as Card} own /></div> : null}
          <button type="button" onClick={() => setEditing((value) => !value)} className="mt-3 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">{editing ? "Close editor" : "Edit biodata"}</button>
          {editing ? (
            <form onSubmit={(event) => void saveEdit(event)} className="mt-3 grid gap-3 rounded-3xl bg-white p-4 shadow-sm">
              <Fields districts={data.districts} district={district} privacy={data.privacy} values={data.mine as unknown as Record<string, string | boolean>} />
              <input name="phone" required defaultValue={String((data.mine as { phone?: string }).phone ?? "")} placeholder="Mobile number" className="rounded-xl border border-rose-100 px-3 py-3" />
              <label className="text-sm font-semibold">Replace profile photo<input name="photo" type="file" accept="image/*" className="mt-1 block w-full text-sm" /></label>
              <button disabled={busy} className="rounded-full bg-[#9f1239] px-4 py-3 text-sm font-bold text-white">Save biodata</button>
            </form>
          ) : null}
        </div>
      ) : null}
      {openProfile ? <Detail item={openProfile} onClose={() => setSelectedId("")} onAct={act} /> : null}
      {notes ? (
        <div className="fixed inset-0 z-40 grid place-items-end bg-slate-900/40 p-3">
          <section className="max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-4">
            <div className="flex items-center justify-between"><h2 className="font-bold">Notifications</h2><button type="button" onClick={() => setNotes(false)} className="text-sm font-bold">Close</button></div>
            {data.alerts === 0 ? <p className="mt-3 text-sm text-slate-500">No new requests.</p> : null}
            {data.activity.pending.filter((item) => item.direction === "received").map((item) => (
              <article key={item.id} className="mt-3 text-sm"><p className="font-semibold">{item.name} requested your {item.kind}</p><Actions id={item.id} kind={item.kind || "photo"} onDecide={decide} /></article>
            ))}
            {prompts.map((item) => <MobilePrompt key={item.id} name={item.name} id={item.id} onDecide={decide} />)}
          </section>
        </div>
      ) : null}
    </div>,
    true,
  );
}

function CardView({ item, onOpen, onAct }: { item: Card; onOpen: () => void; onAct: (kind: string, id: string) => void }) {
  const community = [item.religion, item.caste].filter(Boolean).join(" · ");
  return (
    <article className="rounded-3xl bg-white p-3 shadow-sm">
      <button type="button" onClick={onOpen} className="flex w-full gap-3 text-left">
        {item.photoUrl ? <img src={item.photoUrl} alt="" width={80} height={96} loading="lazy" decoding="async" className="h-24 w-20 rounded-2xl object-cover" /> : <div className="grid h-24 w-20 place-items-center rounded-2xl bg-[#fff1f2] px-1 text-center text-[11px] font-bold text-[#9f1239]">{item.photoLocked ? "Photo locked" : "No photo"}</div>}
        <div>
          <p className="text-lg font-bold text-[#4c0519]">{item.name}</p>
          <p className="text-sm text-slate-600">{[item.age ? `${item.age} yrs` : "", item.height].filter(Boolean).join(" · ")}</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {[item.star || (item.starLocked ? "Star locked" : ""), community, item.profession, item.district].filter(Boolean).map((chip) => <span key={chip} className="rounded-full bg-[#fff1f2] px-2 py-0.5 text-xs font-semibold text-[#9f1239]">{chip}</span>)}
          </div>
        </div>
      </button>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => void onAct("shortlist", item.id)} className="rounded-full bg-[#fff1f2] px-3 py-2 text-sm font-bold text-[#9f1239]">{item.shortlisted ? "Shortlisted" : "Shortlist"}</button>
        {item.interest === "none" || item.interest === "rejected" ? <button type="button" onClick={() => void onAct("interest", item.id)} className="rounded-full bg-[#9f1239] px-3 py-2 text-sm font-bold text-white">Send Interest</button> : <span className="rounded-full bg-slate-100 px-3 py-2 text-sm font-semibold">Interest {item.interest}</span>}
        {item.photoLocked ? <button type="button" disabled={item.pending.includes("photo")} onClick={() => void onAct("photo", item.id)} className="rounded-full bg-[#102a56] px-3 py-2 text-sm font-bold text-white">{item.pending.includes("photo") ? "Photo requested" : "Request Photo"}</button> : null}
        {item.phone ? <a href={`tel:${item.phone}`} className="rounded-full bg-emerald-700 px-3 py-2 text-sm font-bold text-white">{item.phone}</a> : null}
      </div>
    </article>
  );
}

function Detail({ item, onClose, onAct }: { item: Card; onClose: () => void; onAct: (kind: string, id: string) => void }) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-end bg-slate-900/40 p-3">
      <section className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-[#fff7f4] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>{item.photoUrl ? <img src={item.photoUrl} alt="" width={112} height={144} loading="lazy" decoding="async" className="mb-3 h-36 w-28 rounded-2xl object-cover" /> : <div className="mb-3 grid h-36 w-28 place-items-center rounded-2xl bg-white text-center text-xs font-bold text-[#9f1239]">{item.photoLocked ? "Photo locked" : "No photo"}</div>}<h2 className="text-2xl font-bold text-[#4c0519]">{item.name}</h2></div>
          <button type="button" onClick={onClose} className="text-sm font-bold">Close</button>
        </div>
        <BiodataSections item={item} />
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => void onAct("shortlist", item.id)} className="rounded-full bg-white px-3 py-2 text-sm font-bold text-[#9f1239]">{item.shortlisted ? "Shortlisted" : "Shortlist"}</button>
          {item.interest === "none" || item.interest === "rejected" ? <button type="button" onClick={() => void onAct("interest", item.id)} className="rounded-full bg-[#9f1239] px-3 py-2 text-sm font-bold text-white">Send Interest</button> : null}
          {item.photoLocked ? <button type="button" disabled={item.pending.includes("photo")} onClick={() => void onAct("photo", item.id)} className="rounded-full bg-[#102a56] px-3 py-2 text-sm font-bold text-white">{item.pending.includes("photo") ? "Photo requested" : "Request Photo"}</button> : null}
          {item.starLocked ? <button type="button" disabled={item.pending.includes("star")} onClick={() => void onAct("star", item.id)} className="rounded-full bg-[#102a56] px-3 py-2 text-sm font-bold text-white">{item.pending.includes("star") ? "Star requested" : "Request Star"}</button> : null}
          {item.addressLocked ? <button type="button" disabled={item.pending.includes("address")} onClick={() => void onAct("address", item.id)} className="rounded-full bg-[#102a56] px-3 py-2 text-sm font-bold text-white">{item.pending.includes("address") ? "Address requested" : "Request Address"}</button> : null}
        </div>
      </section>
    </div>
  );
}

function Actions({ id, kind, onDecide }: { id: string; kind: string; onDecide: (kind: string, id: string, status: "accepted" | "rejected") => void }) {
  return <div className="mt-2 flex gap-2"><button type="button" onClick={() => void onDecide(kind, id, "accepted")} className="rounded-full bg-emerald-700 px-3 py-1 text-sm font-bold text-white">Accept</button><button type="button" onClick={() => void onDecide(kind, id, "rejected")} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold">Decline</button></div>;
}

function MobilePrompt({ name, id, onDecide }: { name: string; id: string; onDecide: (kind: string, id: string, status: "accepted" | "rejected", shareMobile?: boolean) => void }) {
  return <div className="mt-2 rounded-xl bg-amber-50 p-3 text-sm"><p className="font-semibold">Show your mobile number to {name}?</p><div className="mt-2 flex gap-2"><button type="button" onClick={() => void onDecide("interest", id, "accepted", true)} className="rounded-full bg-[#102a56] px-3 py-1 font-bold text-white">Yes</button><button type="button" onClick={() => void onDecide("interest", id, "accepted", false)} className="rounded-full bg-white px-3 py-1 font-bold">No</button></div></div>;
}

function List({ items, empty, onDecide }: { items: ActivityItem[]; empty: string; onDecide?: (kind: string, id: string, status: "accepted" | "rejected") => void }) {
  if (items.length === 0) return <p className="mt-3 text-sm text-slate-500">{empty}</p>;
  return <div className="mt-3 grid gap-2">{items.map((item) => <article key={`${item.kind}-${item.id}`} className="rounded-2xl bg-white p-3 text-sm"><p className="font-bold">{item.name}</p><p className="capitalize">{item.direction} {item.kind} {item.status || "declined"}</p>{onDecide && item.direction === "received" && item.status === "pending" ? <Actions id={item.id} kind={item.kind || "photo"} onDecide={onDecide} /> : null}</article>)}</div>;
}

function InterestCard({ item, onDecide }: { item: ActivityItem; onDecide: (kind: string, id: string, status: "accepted" | "rejected", shareMobile?: boolean) => void }) {
  return (
    <article className="mt-2 rounded-2xl bg-white p-3 text-sm shadow-sm">
      <p className="font-bold">{item.name}</p>
      <p className="text-slate-600">{item.direction === "received" ? "Interested in you" : "You showed interest"} · {item.status}</p>
      {item.direction === "received" && item.status === "pending" ? <Actions id={item.id} kind="interest" onDecide={onDecide} /> : null}
      {item.direction === "received" && item.status === "accepted" && !item.mobileAnswered ? <MobilePrompt name={item.name} id={item.id} onDecide={onDecide} /> : null}
    </article>
  );
}

function BiodataSections({ item, own = false }: { item: Card; own?: boolean }) {
  const star = own || !item.starLocked ? item.star : "";
  const rasi = own || !item.starLocked ? item.rasi : "";
  const house = own || !item.addressLocked ? item.houseName : "";
  const address = own || !item.addressLocked ? item.address : "";
  const sections: [string, [string, string][]][] = [
    ["Basic & Horoscope", [["Age", item.age ? `${item.age}` : ""], ["Date of birth", item.dob], ["Height", item.height], ["Marital status", item.maritalStatus], ["Star / Nakshatram", star], ["Rasi", rasi], ["Religion", item.religion], ["Caste / Community", item.caste], ["Mother tongue", item.motherTongue], ["About me", item.about]]],
    ["Education & Career", [["Education", item.education], ["Occupation", item.profession], ["Company / sector", item.company], ["Work location", item.workLocation], ["Annual income", item.income]]],
    ["Family Details", [["Father", [item.fatherName, item.fatherOccupation].filter(Boolean).join(", ")], ["Mother", [item.motherName, item.motherOccupation].filter(Boolean).join(", ")], ["Siblings", item.siblings], ["Family type / values", item.familyType], ["House name", house], ["Address", address], ["Place", [item.district, item.state].filter(Boolean).join(", ")]]],
    ["Lifestyle & Preferences", [["Diet", item.diet]]],
  ];
  return (
    <div className="mt-3 grid gap-3">
      {sections.map(([title, rows]) => (
        <section key={title} className="rounded-2xl bg-white p-3">
          <h3 className="font-bold text-[#9f1239]">{title}</h3>
          {rows.filter(([, value]) => value).map(([label, value]) => <p key={label} className="mt-2 text-sm"><span className="text-slate-500">{label}</span><br /><span className="font-semibold text-[#102a56]">{value}</span></p>)}
          {title.startsWith("Basic") && item.starLocked && !own ? <p className="mt-2 text-sm text-slate-500">Star is locked.</p> : null}
          {title.startsWith("Family") && item.addressLocked && !own ? <p className="mt-2 text-sm text-slate-500">Address is locked.</p> : null}
        </section>
      ))}
    </div>
  );
}

function Bell() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 9a6 6 0 1 1 12 0c0 7 3 7 3 7H3s3 0 3-7" /><path d="M10 19a2 2 0 0 0 4 0" /></svg>;
}

function MatrimonyNav({ screen, alerts, onChange }: { screen: "home" | "search" | "activity" | "profile"; alerts: number; onChange: (screen: "home" | "search" | "activity" | "profile") => void }) {
  const items = [["home", "Matches"], ["search", "Search"], ["activity", "Activity"], ["profile", "Profile"]] as const;
  return (
    <nav className="absolute bottom-0 left-0 right-0 z-30 grid grid-cols-4 border-t border-rose-100 bg-white px-1 py-2">
      {items.map(([id, label]) => (
        <button key={id} type="button" onClick={() => onChange(id)} className={`relative rounded-2xl py-2 text-xs font-bold ${screen === id ? "bg-[#fff1f2] text-[#9f1239]" : "text-slate-500"}`}>
          {label}
          {id === "profile" && alerts > 0 ? <span className="ml-1 rounded-full bg-[#9f1239] px-1.5 text-[10px] text-white">{alerts}</span> : null}
        </button>
      ))}
    </nav>
  );
}
