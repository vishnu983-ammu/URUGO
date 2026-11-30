"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const links = [
  { href: "/admin", label: "Dashboard Overview" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/shops", label: "Approved Shops" },
  { href: "/admin/pending", label: "Pending Approvals" },
  { href: "/admin/features", label: "Feature Switches" },
  { href: "/admin/categories", label: "Category Tiles" },
  { href: "/admin/freelancers", label: "Freelancers" },
  { href: "/admin/media", label: "Category Limits & Pro Upgrades" },
  { href: "/admin/offers", label: "Offer Banners" },
  { href: "/admin/partners", label: "Shops & Partners" },
  { href: "/admin/approvals", label: "Shop Approvals" },
  { href: "/admin/loyalty", label: "Loyalty Approvals" },
  { href: "/admin/plans", label: "Plans" },
  { href: "/admin/districts", label: "District heroes" },
  { href: "/admin/notifications", label: "Offer Broadcast" },
];

export function AdminChrome({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [ok, setOk] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.role !== "super_admin" && d.role !== "admin") router.replace("/admin/login");
        else setOk(true);
      })
      .catch(() => router.replace("/admin/login"));
  }, [router]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
  }

  if (!ok) return <p className="p-10 text-sm text-emerald-900/50">Checking admin session…</p>;

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col md:flex-row">
      <aside className="border-b border-blue-900/10 bg-[#0b2f66] p-5 text-blue-50 md:w-56 md:border-b-0 md:border-r">
        <p className="text-xs tracking-wide text-blue-200/70">CHERTHALA HUB</p>
        <p className="mt-1 font-bold">Super Admin</p>
        <nav className="mt-6 grid gap-1 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={`rounded-xl px-3 py-2 ${path === l.href ? "bg-white/15" : "hover:bg-white/10"}`}>
              {l.label}
            </Link>
          ))}
        </nav>
        <button type="button" onClick={logout} className="mt-8 text-sm text-blue-200/70">Sign out</button>
        <Link href="/" className="mt-3 block text-sm text-blue-200/70">View app</Link>
      </aside>
      <main className="flex-1 p-5 md:p-8">{children}</main>
    </div>
  );
}
