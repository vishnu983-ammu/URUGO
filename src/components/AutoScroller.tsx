"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";

export function AutoScroller({ children, className }: { children: ReactNode; className?: string }) {
  const row = useRef<HTMLDivElement>(null);
  const touching = useRef(false);
  const paused = useRef(false);
  const driver = useRef<"auto" | "user">("auto");
  const resume = useRef<number | null>(null);
  const [index, setIndex] = useState(0);
  const count = Children.count(children);

  useEffect(() => {
    if (count < 2) return;
    const timer = window.setInterval(() => {
      if (paused.current) return;
      driver.current = "auto";
      setIndex((n) => (n + 1) % count);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [count]);

  useEffect(() => {
    const el = row.current;
    const card = el?.children[index] as HTMLElement | undefined;
    if (!el || !card) return;
    if (driver.current === "user") {
      driver.current = "auto";
      return;
    }
    el.scrollTo({ left: Math.max(0, card.offsetLeft - 12), behavior: "smooth" });
  }, [index, count]);

  function hold() {
    touching.current = true;
    paused.current = true;
    if (resume.current) window.clearTimeout(resume.current);
  }

  function release() {
    touching.current = false;
    if (resume.current) window.clearTimeout(resume.current);
    resume.current = window.setTimeout(() => {
      paused.current = false;
    }, 2500);
  }

  return (
    <div
      ref={row}
      className={className}
      onPointerDown={hold}
      onPointerUp={release}
      onPointerCancel={release}
      onScroll={(event) => {
        if (!touching.current) return;
        driver.current = "user";
        const width = event.currentTarget.clientWidth * 0.86;
        const next = Math.min(count - 1, Math.max(0, Math.round(event.currentTarget.scrollLeft / Math.max(width, 1))));
        setIndex((current) => current === next ? current : next);
      }}
    >
      {children}
    </div>
  );
}
