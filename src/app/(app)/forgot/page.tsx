"use client";

import Link from "next/link";
import { useState } from "react";

export default function ForgotPage() {
  const [resetPath, setResetPath] = useState("");
  const [note, setNote] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/auth/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email") }),
    });
    const data = await res.json();
    setResetPath(data.resetPath ?? "");
    setNote(data.resetPath ? data.note : "If that email is registered, a reset link is issued. No match was found.");
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">Forgot password</h1>
      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        <input name="email" type="email" required placeholder="Email" className="w-full rounded-xl border border-blue-100 bg-white px-3 py-3" />
        <button className="w-full rounded-2xl bg-blue-600 py-3 font-semibold text-white">Create reset link</button>
      </form>
      {note ? <p className="mt-3 text-sm text-slate-600">{note}</p> : null}
      {resetPath ? <Link href={resetPath} className="mt-2 inline-block font-semibold text-blue-700">Open reset page</Link> : null}
    </div>
  );
}
