"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type User = { name: string; phone: string; email: string; dob: string; gender: string; age?: number; points?: number };

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setUser(d.user);
        setRole(d.role);
      })
      .finally(() => setLoaded(true));
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  if (!loaded) return <p className="p-6 text-sm">Loading…</p>;
  if (!user || role !== "customer") {
    return (
      <div className="px-4 py-8 text-center">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-2 text-sm text-slate-500">Sign in to review shops and receive alerts.</p>
        <div className="mt-6 grid gap-2">
          <Link href="/login" className="rounded-2xl bg-blue-600 py-3 font-semibold text-white">Sign in</Link>
          <Link href="/register" className="rounded-2xl bg-white py-3 font-semibold">Register</Link>
          <Link href="/apply" className="text-sm text-emerald-800">List your business</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6">
      <p className="text-xs font-semibold tracking-wide text-blue-700">SETTINGS</p>
      <h1 className="text-2xl font-bold">{user.name}</h1>
      <p className="text-sm text-slate-500">{user.age} yrs · {user.gender}</p>
      <div className="mt-4 space-y-2 rounded-2xl bg-white p-4 text-sm">
        <p>Phone {user.phone}</p>
        <p>Email {user.email}</p>
        <p>DOB {user.dob}</p>
      </div>
      <div className="mt-4 grid gap-2">
        <p className="rounded-2xl bg-blue-600 px-4 py-3 font-semibold text-white">Loyalty points: {user.points ?? 0}</p>
        <Link href="/loyalty" className="rounded-2xl bg-white px-4 py-3 font-medium">Claim points</Link>
        <Link href="/notifications" className="rounded-2xl bg-white px-4 py-3 font-medium">Notifications</Link>
        <Link href="/apply" className="rounded-2xl bg-white px-4 py-3 font-medium">Apply to list a shop</Link>
        <button type="button" onClick={logout} className="rounded-2xl bg-red-50 px-4 py-3 text-left font-medium text-red-800">Sign out</button>
      </div>
    </div>
  );
}
