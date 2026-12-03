"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LanguageSwitch, useLocale } from "@/components/LocaleProvider";
import { fetchJson } from "@/lib/client-fetch";
import { LoyaltySheet } from "@/components/LoyaltySheet";

type User = { name: string; phone: string; email: string; dob: string; gender: string; age?: number; points?: number };

export default function AccountPage() {
  const router = useRouter();
  const { t } = useLocale();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loyaltyOn, setLoyaltyOn] = useState(false);
  const [loyaltyOpen, setLoyaltyOpen] = useState(false);
  const [points, setPoints] = useState(0);

  useEffect(() => {
    let stop = false;
    void fetchJson<{ user?: User | null; role?: string | null; loyaltyPointsEnabled?: boolean }>("/api/auth/me", {}).then(({ ok, data }) => {
      if (stop) return;
      setUser(ok ? data.user ?? null : null);
      setRole(ok ? data.role ?? null : null);
      setLoyaltyOn(ok && data.role === "customer" && data.loyaltyPointsEnabled !== false);
      setPoints(data.user?.points ?? 0);
      setLoaded(true);
    });
    return () => {
      stop = true;
    };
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
        <h1 className="text-2xl font-bold">{t("settings")}</h1>
        <p className="mt-2 text-sm text-slate-500">{t("signInPrompt")}</p>
        <div className="mx-auto mt-4 max-w-xs"><LanguageSwitch /></div>
        <div className="mt-6 grid gap-2">
          <Link href="/login" className="rounded-2xl bg-blue-600 py-3 font-semibold text-white">{t("signIn")}</Link>
          <Link href="/register" className="rounded-2xl bg-white py-3 font-semibold">{t("register")}</Link>
          <Link href="/apply" className="text-sm text-emerald-800">List your business</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6">
      <p className="text-xs font-semibold tracking-wide text-blue-700">{t("settings")}</p>
      <h1 className="text-2xl font-bold">{user.name}</h1>
      <p className="text-sm text-slate-500">{user.age} yrs · {user.gender}</p>
      <div className="mt-4 space-y-2 rounded-2xl bg-white p-4 text-sm">
        <p>Phone {user.phone}</p>
        <p>Email {user.email}</p>
        <p>DOB {user.dob}</p>
      </div>
      <div className="mt-4">
        <p className="mb-2 text-sm font-semibold">{t("language")}</p>
        <LanguageSwitch />
      </div>
      {loyaltyOn ? (
        <div className="mt-4 grid gap-2">
          <button type="button" onClick={() => setLoyaltyOpen(true)} className="rounded-2xl bg-blue-600 px-4 py-3 text-left font-semibold text-white">{t("loyaltyTitle")}: {points}</button>
          <Link href="/loyalty" className="rounded-2xl bg-white px-4 py-3 font-medium">{t("claimPoints")}</Link>
        </div>
      ) : null}
      {loyaltyOpen ? <LoyaltySheet onClose={() => setLoyaltyOpen(false)} onBalance={setPoints} /> : null}
      <div className="mt-4 grid gap-2">
        <Link href="/notifications" className="rounded-2xl bg-white px-4 py-3 font-medium">{t("notifications")}</Link>
        <Link href="/apply" className="rounded-2xl bg-white px-4 py-3 font-medium">Apply to list a shop</Link>
        <button type="button" onClick={logout} className="rounded-2xl bg-red-50 px-4 py-3 text-left font-medium text-red-800">{t("signOut")}</button>
      </div>
    </div>
  );
}
