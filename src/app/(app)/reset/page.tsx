"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    const res = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "Could not reset");
    else setMessage("Password updated. You can sign in.");
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">Reset password</h1>
      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        <input name="password" type="password" minLength={6} required className="w-full rounded-xl border border-blue-100 bg-white px-3 py-3" />
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {message ? <p className="text-sm text-blue-700">{message} <Link href="/login">Sign in</Link></p> : null}
        <button className="w-full rounded-2xl bg-blue-600 py-3 font-semibold text-white">Save password</button>
      </form>
    </div>
  );
}

export default function ResetPage() {
  return <Suspense fallback={<p className="p-6">Loading…</p>}><ResetForm /></Suspense>;
}
