"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { safeNext } from "@/lib/safe-next";

function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: form.get("identifier"), password: form.get("password") }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Login failed");
      return;
    }
    router.push(next || "/account");
    router.refresh();
  }

  return (
    <div className="px-4 py-8">
      <p className="text-xs font-semibold tracking-wide text-blue-700">CHERTHALA</p>
      <h1 className="text-3xl font-bold">Welcome back</h1>
      <p className="mt-1 text-sm text-slate-500">Discover local. Live better.</p>
      <form onSubmit={onSubmit} className="mt-5 space-y-3">
        <label className="block text-sm font-medium">
          Phone or email
          <input suppressHydrationWarning name="identifier" required className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3" />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input suppressHydrationWarning name="password" type="password" required className="mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-3" />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button type="submit" suppressHydrationWarning className="w-full rounded-2xl bg-blue-600 py-3 font-semibold text-white">Continue</button>
      </form>
      <p className="mt-4 text-center text-sm">
        New here? <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-semibold text-blue-700">Create an account</Link>
      </p>
      <p className="mt-4 text-center text-sm"><Link href="/forgot" className="font-semibold text-blue-700">Forgot password</Link></p>
      <p className="mt-2 text-center text-sm"><Link href="/partner/login" className="text-slate-500">Business partner sign in</Link></p>
      <p className="mt-6 text-center text-xs text-slate-400">Demo: anjali@example.com / demo1234</p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-500">Loading…</p>}>
      <LoginForm />
    </Suspense>
  );
}
