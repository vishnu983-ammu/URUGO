"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { translate, type CopyKey, type Lang } from "@/lib/i18n";

const KEY = "chl_lang";

type LocaleValue = { lang: Lang; setLang: (lang: Lang) => void; t: (key: CopyKey) => string };

const LocaleContext = createContext<LocaleValue>({ lang: "en", setLang: () => undefined, t: (key) => translate("en", key) });

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "ml" || saved === "en") setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "ml" ? "ml" : "en";
  }, [lang]);

  const value = useMemo<LocaleValue>(() => ({
    lang,
    setLang: (next) => {
      setLangState(next);
      window.localStorage.setItem(KEY, next);
    },
    t: (key) => translate(lang, key),
  }), [lang]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return useContext(LocaleContext);
}

export function LanguageSwitch({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useLocale();
  return (
    <div className={`grid grid-cols-2 rounded-full bg-white p-0.5 text-[11px] font-bold shadow-sm ${compact ? "w-[92px]" : "w-full"}`}>
      <button type="button" onClick={() => setLang("en")} className={`rounded-full px-2 py-1.5 ${lang === "en" ? "bg-[#102a56] text-white" : "text-slate-600"}`}>{compact ? "EN" : t("english")}</button>
      <button type="button" onClick={() => setLang("ml")} className={`rounded-full px-2 py-1.5 ${lang === "ml" ? "bg-[#102a56] text-white" : "text-slate-600"}`}>{compact ? "മല" : t("malayalam")}</button>
    </div>
  );
}
