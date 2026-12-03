"use client";

import { useCallback, useEffect, useState } from "react";
import { cachedGet } from "@/lib/client-cache";
import type { Category } from "@/lib/types";

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    setLoading(true);
    void cachedGet<{ categories?: Category[] }>("/api/categories", 600_000, { categories: [] }).then((data) => {
      setCategories(data.categories ?? []);
      if (!data.categories?.length) setError("Could not load categories");
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { categories, loading, error, reload: load };
}
