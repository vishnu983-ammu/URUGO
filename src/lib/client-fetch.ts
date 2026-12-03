export async function fetchJson<T>(url: string, fallback: T, ms = 12000, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) return { ok: false, status: res.status, data: fallback };
    const data = await res.json().catch(() => fallback);
    return { ok: true, status: res.status, data: (data ?? fallback) as T };
  } catch {
    return { ok: false, status: 0, data: fallback };
  } finally {
    window.clearTimeout(timer);
  }
}
