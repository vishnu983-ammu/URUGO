"use client";

import { CategoryTile } from "@/components/CategoryTile";
import { LoadError } from "@/components/LoadError";
import { useLocale } from "@/components/LocaleProvider";
import { useCategories } from "@/hooks/useCategories";
import { categoryPath } from "@/lib/catalog";

export default function CategoriesPage() {
  const { categories, loading, error, reload } = useCategories();
  const { lang } = useLocale();
  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">All categories</h1>
      <p className="mt-1 text-sm text-slate-500">Every active category from the directory.</p>
      {error ? <LoadError message={error} onRetry={reload} /> : null}
      {loading ? <div className="mt-4 grid grid-cols-4 gap-3">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-white/70" />)}</div> : null}
      {!loading && categories.length === 0 ? <p className="mt-4 rounded-3xl bg-white p-5 text-sm text-slate-500">No active categories yet.</p> : null}
      <div className="mt-4 grid grid-cols-4 gap-3">
        {categories.map((cat) => (
          <CategoryTile key={cat.id} href={categoryPath(cat.slug)} label={lang === "ml" && cat.malayalam ? cat.malayalam : cat.name} slug={cat.slug} image={cat.image} icon={cat.icon} color={cat.color} />
        ))}
      </div>
    </div>
  );
}
