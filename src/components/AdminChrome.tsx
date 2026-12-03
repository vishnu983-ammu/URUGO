"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const links: { href: string; label: string; superOnly?: boolean }[] = [
  { href: "/admin", label: "Dashboard Overview" },
  { href: "/admin/analytics", label: "Analytics / Usage Graphs" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/shops", label: "Shops & Verified Tick" },
  { href: "/admin/pending", label: "Pending Approvals" },
  { href: "/admin/features", label: "App Settings" },
  { href: "/admin/android-builds", label: "Android Builds (APK & AAB)", superOnly: true },
  { href: "/admin/categories", label: "Category Tiles" },
  { href: "/admin/freelancers", label: "Freelancers" },
  { href: "/admin/media", label: "Category Limits & Pro Upgrades" },
  { href: "/admin/offers", label: "Special Offers" },
  { href: "/admin/partners", label: "Shops & Partners" },
  { href: "/admin/approvals", label: "Shop Approvals" },
  { href: "/admin/loyalty", label: "Loyalty Points" },
  { href: "/admin/festival", label: "Festival Theme" },
  { href: "/admin/marketing", label: "Marketing" },
  { href: "/admin/plans", label: "Plans" },
  { href: "/admin/monetization", label: "Trial/Pro & QR Payments" },
  { href: "/admin/real-estate", label: "Real Estate Ad Settings" },
  { href: "/admin/buy-sell", label: "Buy & Sell Settings" },
  { href: "/admin/travel", label: "Travel Agencies" },
  { href: "/admin/vehicles", label: "Taxi & Auto" },
  { href: "/admin/blood-donors", label: "Blood Donors" },
  { href: "/admin/matrimony", label: "Matrimony" },
  { href: "/admin/jobs", label: "Job Vacancies" },
  { href: "/admin/payments", label: "Payment Received" },
  { href: "/admin/districts", label: "District heroes" },
  { href: "/admin/notifications", label: "Offer Broadcast" },
  { href: "/admin/chats", label: "Partner Chats" },
];

export function AdminChrome({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const [ok, setOk] = useState(false);
  const [role, setRole] = useState("");
  const [chatUnread, setChatUnread] = useState(0);

  useEffect(() => {
    let stop = false;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (stop) return;
        if (d.role !== "super_admin" && d.role !== "admin") routerRef.current.replace("/admin/login");
        else {
          setRole(d.role);
          setOk(true);
        }
      })
      .catch(() => {
        if (!stop) routerRef.current.replace("/admin/login");
      });
    return () => {
      stop = true;
    };
  }, []);

  useEffect(() => {
    if (!ok) return;
    let stop = false;
    function load() {
      fetch("/api/admin/support", { cache: "no-store" })
        .then((res) => res.json())
        .then((data) => { if (!stop) setChatUnread(Number(data.unread) || 0); })
        .catch(() => undefined);
    }
    load();
    const timer = window.setInterval(load, 8000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [ok]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
  }

  if (!ok) return <p className="p-10 text-sm text-emerald-900/50">Checking admin session…</p>;

  const onDashboard = path === "/admin";

  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-4 py-5 md:px-8">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs tracking-wide text-blue-800/60">CHERTHALA HUB</p>
          <p className="font-bold text-[#0b2f66]">Super Admin</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {onDashboard ? null : <Link href="/admin" className="rounded-full bg-[#0b2f66] px-4 py-2 font-semibold text-white">Back to Tiles</Link>}
          <Link href="/" className="text-blue-800">View app</Link>
          <button type="button" onClick={logout} className="text-slate-500">Sign out</button>
        </div>
      </header>
      <main className="mt-5">{children}</main>
      {onDashboard ? (
        <nav className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {links.filter((item) => item.href !== "/admin" && (!item.superOnly || role === "super_admin")).map((item) => (
            <Link key={item.href} href={item.href} className="flex min-h-28 flex-col justify-between rounded-3xl bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="text-base font-extrabold leading-tight text-[#0b2f66]">{item.label}</span>
              <span className="mt-3 flex items-center justify-between text-xs font-semibold text-blue-700">
                Open
                {item.href === "/admin/chats" && chatUnread > 0 ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{chatUnread > 9 ? "9+" : chatUnread}</span> : null}
              </span>
            </Link>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
