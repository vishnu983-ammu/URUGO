const memory = new Map<string, { at: number; data: unknown }>();

export async function cachedGet<T>(url: string, ttlMs: number, fallback: T): Promise<T> {
  const hit = memory.get(url);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data as T;
  try {
    const res = await fetch(url);
    if (!res.ok) return hit ? (hit.data as T) : fallback;
    const data = await res.json().catch(() => fallback);
    memory.set(url, { at: Date.now(), data });
    return (data ?? fallback) as T;
  } catch {
    return hit ? (hit.data as T) : fallback;
  }
}
