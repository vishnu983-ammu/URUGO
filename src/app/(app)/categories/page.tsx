"use client";

import Link from "next/link";
import { CategoryGlyph } from "@/components/Icons";
import { useCategories } from "@/hooks/useCategories";

export default function CategoriesPage() {
  const { categories, loading, error } = useCategories();
  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold">All categories</h1>
      <p className="mt-1 text-sm text-slate-500">Every active category from the directory.</p>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {loading ? <div className="mt-4 grid grid-cols-3 gap-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-3xl bg-white" />)}</div> : null}
      {!loading && categories.length === 0 ? <p className="mt-4 rounded-3xl bg-white p-5 text-sm text-slate-500">No active categories yet.</p> : null}
      <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
        {categories.map((cat) => (
          <Link key={cat.id} href={cat.slug === "freelancer" ? "/freelancers" : `/category/${cat.slug}`} className="flex flex-col items-center gap-2 rounded-3xl bg-white px-2 py-4 text-center shadow-sm">
            <CategoryGlyph icon={cat.icon} image={cat.image} color={cat.color} />
            <span className="text-xs font-semibold">{cat.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
