"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCategories } from "@/hooks/useCategories";
import { KERALA_DISTRICTS } from "@/lib/districts";

export default function RegisterPage() {
  const router = useRouter();
  const { categories } = useCategories();
  const [error, setError] = useState("");
  const [interests, setInterests] = useState<string[]>([]);

  function toggle(slug: string) {
    setInterests((cur) => (cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug]));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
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
        address: form.get("address"),
        password: form.get("password"),
        interests,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not register");
      return;
    }
    router.push("/account");
    router.refresh();
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">Create account</h1>
      <p className="mt-1 text-sm text-emerald-900/60">Name, phone, date of birth, gender and email.</p>
      <form onSubmit={onSubmit} className="mt-5 space-y-3">
        <Field label="Full name" name="name" required />
        <Field label="Phone" name="phone" type="tel" required placeholder="10-digit mobile" />
        <Field label="Email" name="email" type="email" required />
        <Field label="Date of birth" name="dob" type="date" required />
        <label className="block text-sm font-medium">
          District
          <select name="district" className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3">
            <option value="">Select district</option>
            {KERALA_DISTRICTS.map((district) => <option key={district.name} value={district.name}>{district.name}</option>)}
          </select>
        </label>
        <Field label="Address" name="address" placeholder="House, street, landmark" />
        <label className="block text-sm font-medium">
          Gender
          <select name="gender" required className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3">
            <option value="">Select</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
            <option value="unspecified">Prefer not to say</option>
          </select>
        </label>
        <Field label="Password" name="password" type="password" required minLength={6} />
        <div>
          <p className="text-sm font-medium">Interests</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {categories.map((c) => (
              <button key={c.id} type="button" onClick={() => toggle(c.slug)} className={`rounded-full px-3 py-1 text-xs font-semibold ${interests.includes(c.slug) ? "bg-blue-600 text-white" : "bg-white"}`}>
                {c.name}
              </button>
            ))}
          </div>
        </div>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button type="submit" className="w-full rounded-2xl bg-blue-600 py-3 font-semibold text-white">Register</button>
      </form>
      <p className="mt-4 text-center text-sm">
        Already have an account? <Link href="/login" className="font-semibold text-blue-700">Sign in</Link>
      </p>
    </div>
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
