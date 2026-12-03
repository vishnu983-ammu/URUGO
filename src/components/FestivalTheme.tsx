"use client";

import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { cachedGet } from "@/lib/client-cache";
import type { FestivalAnimation } from "@/lib/festival";
import type { FestivalThemeId } from "@/lib/types";

type FestivalState = {
  theme: FestivalThemeId;
  heroImage: string;
  animation: FestivalAnimation;
  greeting: string;
};

const EMPTY: FestivalState = { theme: "default", heroImage: "", animation: "none", greeting: "" };
const FestivalContext = createContext<FestivalState>(EMPTY);

export function useFestivalTheme() {
  return useContext(FestivalContext);
}

const THEMES = new Set<FestivalThemeId>(["default", "onam", "vishu", "christmas", "eid", "new_year"]);
const MOTIONS = new Set<FestivalAnimation>(["none", "petals", "sparkle", "snow", "crescent", "confetti"]);

export function FestivalTheme({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FestivalState>(EMPTY);

  useEffect(() => {
    let stop = false;
    async function load() {
      if (document.visibilityState === "hidden") return;
      try {
        const data = await cachedGet<Record<string, unknown> | null>("/api/theme", 30_000, null);
        if (stop || !data) return;
        const themeId = data.activeFestivalTheme;
        const motion = data.animation;
        const theme = typeof themeId === "string" && THEMES.has(themeId as FestivalThemeId) ? themeId as FestivalThemeId : "default";
        const animation = typeof motion === "string" && MOTIONS.has(motion as FestivalAnimation) ? motion as FestivalAnimation : "none";
        setState({
          theme,
          heroImage: typeof data.heroImage === "string" ? data.heroImage : "",
          animation: data.festivalThemeEnabled === true ? animation : "none",
          greeting: typeof data.greeting === "string" ? data.greeting : "",
        });
      } catch {
        if (!stop) setState(EMPTY);
      }
    }
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60_000);
    return () => {
      stop = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, []);

  return (
    <FestivalContext.Provider value={state}>
      <div className="phone-shell relative mx-auto flex min-h-screen w-full max-w-[430px] flex-col overflow-x-hidden" data-festival={state.theme}>
        {state.greeting ? (
          <div className="festival-banner shrink-0" role="status">
            <span>{state.greeting}</span>
            <FestivalMotif theme={state.theme} />
          </div>
        ) : null}
        {children}
        {state.animation !== "none" ? <Falling kind={state.animation} /> : null}
      </div>
    </FestivalContext.Provider>
  );
}

function Falling({ kind }: { kind: Exclude<FestivalAnimation, "none"> }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    setCount(reduce ? 0 : coarse ? 6 : kind === "snow" ? 10 : 8);
  }, [kind]);
  const bits = useMemo(() => Array.from({ length: count }, (_, index) => ({
    left: `${(index * 37) % 100}%`,
    delay: `${-(index * 0.65)}s`,
    duration: `${7 + (index % 5)}s`,
    drift: `${(index % 2 === 0 ? -1 : 1) * (10 + (index % 4) * 8)}px`,
    spin: `${index % 2 === 0 ? 180 : -160}deg`,
    color: ["#f2b42d", "#e23b3b", "#fff4d4", "#f6c431"][index % 4],
  })), [count]);
  if (count === 0) return null;
  return (
    <div className={`festival-fall festival-fall-${kind}`} aria-hidden="true">
      {bits.map((bit, index) => (
        <i key={index} className={`fall-bit fall-${kind}`} style={{ left: bit.left, animationDelay: bit.delay, animationDuration: bit.duration, ["--drift" as string]: bit.drift, ["--spin" as string]: bit.spin, ["--c" as string]: bit.color }} />
      ))}
    </div>
  );
}

function FestivalMotif({ theme }: { theme: FestivalThemeId }) {
  if (theme === "onam") {
    return (
      <svg viewBox="0 0 72 28" className="h-6 w-16" aria-hidden="true">
        <circle cx="14" cy="14" r="10" fill="#f6d36b" />
        <circle cx="14" cy="14" r="6" fill="#fff4d2" />
        <circle cx="14" cy="14" r="2.5" fill="#c47a16" />
        <path d="M40 22c2-8 4-12 8-16 2 6 3 10 2 16" fill="#f3c15a" />
        <path d="M48 22c0-7 2-11 6-14 1 5 1 9 0 14" fill="#e7a62a" />
        <rect x="46" y="21" width="6" height="3" rx="1" fill="#8a5a12" />
      </svg>
    );
  }
  if (theme === "vishu") {
    return (
      <svg viewBox="0 0 72 28" className="h-6 w-16" aria-hidden="true">
        <circle cx="10" cy="16" r="4" fill="#ffe56a" />
        <circle cx="20" cy="10" r="4" fill="#ffe56a" />
        <circle cx="22" cy="19" r="3.5" fill="#f6c431" />
        <path d="M44 23c1-9 4-14 8-17 2 6 3 11 2 17" fill="#f6c431" />
        <rect x="49" y="22" width="6" height="3" rx="1" fill="#1f4d24" />
      </svg>
    );
  }
  if (theme === "christmas") {
    return (
      <svg viewBox="0 0 72 28" className="h-6 w-16" aria-hidden="true">
        <path d="M14 4l1.4 4.2H20l-3.6 2.6 1.4 4.2L14 12.4 9.2 15l1.4-4.2L7 8.2h4.6z" fill="#fff" />
        <path d="M54 22l4-12 4 12h-3l-1 3-1-3z" fill="#fff" />
      </svg>
    );
  }
  if (theme === "eid") {
    return (
      <svg viewBox="0 0 72 28" className="h-6 w-16" aria-hidden="true">
        <path d="M18 6a8 8 0 1 0 0 16 6.5 6.5 0 1 1 0-16z" fill="#f6e1a8" />
        <path d="M46 6h6l2 6h3v3h-3l-1 8h-5l-1-8h-3V12h3z" fill="#f6e1a8" />
      </svg>
    );
  }
  if (theme === "new_year") {
    return (
      <svg viewBox="0 0 72 28" className="h-6 w-16" aria-hidden="true">
        <path d="M16 14l2-6 2 6 6 2-6 2-2 6-2-6-6-2z" fill="#f8e7a0" />
        <path d="M48 12l1.4-4 1.4 4 4 1.4-4 1.4-1.4 4-1.4-4-4-1.4z" fill="#fff" />
      </svg>
    );
  }
  return null;
}
