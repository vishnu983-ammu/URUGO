const GAP_MS = 30 * 60 * 1000;

export function recordView(entityType: string, entityId: string) {
  if (!entityId || typeof window === "undefined") return;
  const key = `chl_visit:${entityType}:${entityId}`;
  const last = Number(sessionStorage.getItem(key) || 0);
  if (Number.isFinite(last) && Date.now() - last < GAP_MS) return;
  sessionStorage.setItem(key, String(Date.now()));
  void fetch("/api/analytics/view", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ entityType, entityId }),
  }).then((res) => {
    if (!res.ok) sessionStorage.removeItem(key);
  }).catch(() => sessionStorage.removeItem(key));
}
