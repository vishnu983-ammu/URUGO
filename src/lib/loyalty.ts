export function pointsForBill(amount: number, pointsPerRupees: number) {
  const rule = pointsPerRupees > 0 ? pointsPerRupees : 100;
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.floor(amount / rule);
}
