"use client";

import { useLocale } from "@/components/LocaleProvider";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useLocale();
  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-[430px] items-center px-4">
      <div className="w-full rounded-3xl bg-white p-6 text-center shadow-sm">
        <p className="text-sm font-semibold text-slate-800">{t("loadFailed")}</p>
        <button type="button" onClick={() => reset()} className="mt-3 rounded-full bg-[#102a56] px-5 py-2 text-sm font-bold text-white">{t("retry")}</button>
      </div>
    </div>
  );
}
