import type { SubscriptionPlan } from "./types";

export function defaultPlans(): SubscriptionPlan[] {
  return [
    { id: "plan-free", name: "Free", price: 0, productLimit: 5, validityDays: 365, active: true },
    { id: "plan-basic", name: "Basic", price: 499, productLimit: 25, validityDays: 365, active: true },
    { id: "plan-standard", name: "Standard", price: 999, productLimit: 50, validityDays: 365, active: true },
    { id: "plan-premium", name: "Premium", price: 1999, productLimit: 100, validityDays: 365, active: true },
  ];
}

export function planForCount(count: number, plans = defaultPlans()) {
  const sorted = [...plans].filter((p) => p.active).sort((a, b) => a.productLimit - b.productLimit);
  return sorted.find((p) => p.productLimit >= count) ?? sorted[sorted.length - 1];
}

export function productLimitFor(planId: string | undefined, plans: SubscriptionPlan[], productCount: number) {
  const plan = plans.find((p) => p.id === planId && p.active) ?? planForCount(productCount, plans);
  return plan?.productLimit ?? 5;
}
