"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function PartnerLoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/partner/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Login failed");
        return;
      }
      router.push("/partner");
    } catch {
      setError("The app server is not reachable. Keep it running, then try again.");
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-[#f5f8fc] px-4">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-3xl bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold tracking-wide text-blue-700">CHERTHALA · PARTNER</p>
        <h1 className="mt-1 text-2xl font-bold">Business sign in</h1>
        <p className="mt-1 text-sm text-slate-500">Accounts are created by admin after an inquiry is approved.</p>
        <label className="mt-5 block text-sm font-medium">Email<input suppressHydrationWarning name="email" type="email" required className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" /></label>
        <label className="mt-3 block text-sm font-medium">Password<input suppressHydrationWarning name="password" type="password" required className="mt-1 w-full rounded-xl border border-blue-100 px-3 py-3" /></label>
        {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
        <button suppressHydrationWarning className="mt-5 w-full rounded-2xl bg-blue-600 py-3 font-semibold text-white">Sign in</button>
        <p className="mt-4 text-sm"><Link href="/apply" className="font-semibold text-blue-700">Request a partner account</Link></p>
        <p className="mt-2 text-xs text-slate-400">Demo shop login: partner@cherthala.hub / Partner@2026</p>
      </form>
    </div>
  );
}
