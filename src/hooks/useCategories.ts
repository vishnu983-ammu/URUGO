"use client";

import { useCallback, useEffect, useState } from "react";
import type { Category } from "@/lib/types";

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    fetch("/api/categories")
      .then((r) => {
        if (!r.ok) throw new Error("bad");
        return r.json();
      })
      .then((d) => setCategories(d.categories ?? []))
      .catch(() => setError("Could not load categories"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { categories, loading, error, reload: load };
}
