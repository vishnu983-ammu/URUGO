"use client";

import { useLocale } from "@/components/LocaleProvider";

export function LoadError({ message, onRetry }: { message?: string; onRetry: () => void }) {
  const { t } = useLocale();
  return (
    <div className="mx-4 my-6 rounded-3xl bg-white p-5 text-center shadow-sm">
      <p className="text-sm font-semibold text-slate-800">{message || t("loadFailed")}</p>
      <button type="button" onClick={onRetry} className="mt-3 rounded-full bg-[#102a56] px-5 py-2 text-sm font-bold text-white">{t("retry")}</button>
    </div>
  );
}
