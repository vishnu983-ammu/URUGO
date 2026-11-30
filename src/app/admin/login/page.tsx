"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Login failed");
      return;
    }
    router.push("/admin");
  }

  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-3xl bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold tracking-wide text-emerald-700">CHERTHALA HUB</p>
        <h1 className="mt-1 text-2xl font-bold">Super Admin sign in</h1>
        <p className="mt-1 text-sm text-slate-500">Only the Super Admin account can change app settings, tiles, and banners.</p>
        <label className="mt-6 block text-sm font-medium">
          Email
          <input suppressHydrationWarning name="email" type="email" defaultValue="admin@cherthala.hub" className="mt-1 w-full rounded-xl border border-emerald-900/10 px-3 py-3" />
        </label>
        <label className="mt-3 block text-sm font-medium">
          Password
          <input suppressHydrationWarning name="password" type="password" className="mt-1 w-full rounded-xl border border-emerald-900/10 px-3 py-3" />
        </label>
        {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
        <button type="submit" className="mt-5 w-full rounded-2xl bg-emerald-800 py-3 font-semibold text-white">Sign in</button>
        <p className="mt-4 text-xs text-emerald-900/40">Seed password: Cherthala@2026</p>
      </form>
    </div>
  );
}
