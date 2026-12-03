"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { safeNext } from "@/lib/safe-next";
import { useCategories } from "@/hooks/useCategories";
import { KERALA_DISTRICTS } from "@/lib/districts";
import { SIGNUP_SEGMENTS } from "@/lib/signup-options";

function RegisterForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { categories } = useCategories();
  const [error, setError] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [pendingId, setPendingId] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [devCode, setDevCode] = useState("");
  const [channel, setChannel] = useState("");
  const [expiresAt, setExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);

  const segments = useMemo(() => {
    const seen = new Set<string>();
    const rows: { id: string; name: string }[] = [];
    for (const category of categories) {
      if (seen.has(category.slug)) continue;
      seen.add(category.slug);
      rows.push({ id: category.slug, name: category.name });
    }
    for (const segment of SIGNUP_SEGMENTS) {
      if (seen.has(segment.id)) continue;
      seen.add(segment.id);
      rows.push(segment);
    }
    return rows;
  }, [categories]);

  useEffect(() => {
    if (!pendingId) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pendingId]);

  function toggle(slug: string) {
    setInterests((current) => (current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug]));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        phone: form.get("phone"),
        email: form.get("email"),
        dob: form.get("dob"),
        gender: form.get("gender"),
        district: form.get("district"),
        password: form.get("password"),
        interests,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not register");
      return;
    }
    setPendingId(data.pendingId);
    setEmail(String(form.get("email") ?? ""));
    setExpiresAt(Date.parse(data.expiresAt) || Date.now() + 600000);
    setResendAt(Date.parse(data.resendAt) || Date.now() + 45000);
    setDevCode(data.devCode ? String(data.devCode) : "");
    setChannel(data.channel || (data.devCode ? "dev" : ""));
    setOtp("");
  }

  async function verify() {
    setError("");
    setBusy(true);
    const res = await fetch("/api/auth/register/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pendingId, otp }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not verify that code");
      if (data.devCode) setDevCode(String(data.devCode));
      if (data.channel) setChannel(data.channel);
      if (data.expiresAt) setExpiresAt(Date.parse(data.expiresAt));
      if (data.resendAt) setResendAt(Date.parse(data.resendAt));
      return;
    }
    router.push(next || "/account");
    router.refresh();
  }

  async function resend() {
    setError("");
    setBusy(true);
    const res = await fetch("/api/auth/register/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pendingId, resend: true }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not send another code");
      if (data.resendAt) setResendAt(Date.parse(data.resendAt));
      return;
    }
    setExpiresAt(Date.parse(data.expiresAt) || Date.now() + 600000);
    setResendAt(Date.parse(data.resendAt) || Date.now() + 45000);
    setDevCode(data.devCode ? String(data.devCode) : "");
    setChannel(data.channel || (data.devCode ? "dev" : ""));
    setOtp("");
  }

  const secondsLeft = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const resendLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const clock = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;

  if (pendingId) {
    return (
      <div className="px-4 py-6">
        <h1 className="text-2xl font-bold">Verify your email</h1>
        <p className="mt-1 text-sm text-slate-500">Enter the 6-digit code sent to {email}. The account stays inactive until this code matches.</p>
        <p className="mt-3 text-sm font-semibold text-blue-800">{secondsLeft > 0 ? `Code expires in ${clock}` : "This code has expired."}</p>
        {devCode ? <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-950">Email delivery is unavailable, so your code is {devCode}.</p> : channel === "supabase" ? <p className="mt-2 text-sm text-slate-600">Check {email} for the 6-digit code. It can take a minute to arrive.</p> : null}
        <label className="mt-4 block text-sm font-medium">Email OTP
          <input value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3 tracking-[0.4em]" />
        </label>
        {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
        <button type="button" disabled={busy || otp.length !== 6 || secondsLeft === 0} onClick={() => void verify()} className="mt-4 w-full rounded-2xl bg-blue-600 py-3 font-semibold text-white disabled:bg-slate-300">Verify OTP</button>
        <button type="button" disabled={busy || resendLeft > 0} onClick={() => void resend()} className="mt-2 w-full rounded-2xl bg-white py-3 font-semibold text-blue-800 disabled:text-slate-400">{resendLeft > 0 ? `Resend OTP in ${resendLeft}s` : "Resend OTP"}</button>
      </div>
    );
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">Create account</h1>
      <p className="mt-1 text-sm text-emerald-900/60">Name, mobile, email, date of birth, gender, and password are required. We email a code before the account can sign in.</p>
      <form onSubmit={onSubmit} className="mt-5 space-y-3">
        <Field label="Full name" name="name" required autoComplete="name" />
        <Field label="Mobile number" name="phone" type="tel" required placeholder="10-digit mobile" autoComplete="tel" />
        <Field label="Email ID" name="email" type="email" required autoComplete="email" />
        <Field label="Date of birth" name="dob" type="date" required />
        <label className="block text-sm font-medium">
          Gender
          <select name="gender" required defaultValue="" className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3">
            <option value="" disabled>Select</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
            <option value="unspecified">Prefer not to say</option>
          </select>
        </label>
        <label className="block text-sm font-medium">
          District <span className="font-normal text-slate-500">(optional)</span>
          <select name="district" defaultValue="" className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3">
            <option value="">Not now</option>
            {KERALA_DISTRICTS.map((district) => <option key={district.name} value={district.name}>{district.name}</option>)}
          </select>
        </label>
        <Field label="Password" name="password" type="password" required minLength={8} autoComplete="new-password" />
        <p className="text-xs text-slate-500">At least 8 characters, with an uppercase letter, a lowercase letter, and a number.</p>
        <div>
          <p className="text-sm font-medium">Interested segments <span className="font-normal text-slate-500">(optional)</span></p>
          <p className="text-xs text-slate-500">Saved with your profile for understanding what people use. You can skip this.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {segments.map((segment) => (
              <button key={segment.id} type="button" onClick={() => toggle(segment.id)} className={`rounded-full px-3 py-1 text-xs font-semibold ${interests.includes(segment.id) ? "bg-blue-600 text-white" : "bg-white"}`}>
                {segment.name}
              </button>
            ))}
          </div>
        </div>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button type="submit" disabled={busy} className="w-full rounded-2xl bg-blue-600 py-3 font-semibold text-white disabled:bg-slate-300">{busy ? "Sending code…" : "Register"}</button>
      </form>
      <p className="mt-4 text-center text-sm">
        Already have an account? <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-blue-700">Sign in</Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-500">Loading…</p>}>
      <RegisterForm />
    </Suspense>
  );
}

function Field(props: React.ComponentProps<"input"> & { label: string }) {
  const { label, className, ...rest } = props;
  return (
    <label className="block text-sm font-medium">
      {label}
      <input suppressHydrationWarning {...rest} className={`mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3 outline-none ${className ?? ""}`} />
    </label>
  );
}
