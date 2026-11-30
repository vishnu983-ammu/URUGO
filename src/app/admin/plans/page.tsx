"use client";

import { useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { SubscriptionPlan } from "@/lib/types";

export default function PlansPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  useEffect(() => {
    fetch("/api/admin/plans").then((r) => r.json()).then((d) => setPlans(d.plans ?? []));
  }, []);

  async function save(plan: SubscriptionPlan, productLimit: number, price: number) {
    await fetch("/api/admin/plans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: plan.id, productLimit, price }),
    });
    const data = await fetch("/api/admin/plans").then((r) => r.json());
    setPlans(data.plans ?? []);
  }

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Subscription plans</h1>
      <p className="text-sm text-slate-500">Product limits are enforced when a partner adds a product.</p>
      <div className="mt-4 space-y-3">
        {plans.map((plan) => (
          <form key={plan.id} className="grid gap-2 rounded-2xl bg-white p-4 md:grid-cols-4" onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            save(plan, Number(form.get("productLimit")), Number(form.get("price")));
          }}>
            <p className="font-semibold">{plan.name}</p>
            <input name="price" type="number" defaultValue={plan.price} className="rounded-xl border px-3 py-2" />
            <input name="productLimit" type="number" defaultValue={plan.productLimit} className="rounded-xl border px-3 py-2" />
            <button className="rounded-xl bg-emerald-800 px-3 py-2 text-sm text-white">Save</button>
          </form>
        ))}
      </div>
    </AdminChrome>
  );
}