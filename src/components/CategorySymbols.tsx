export type CategorySymbol = { id: string; label: string; tint: string };

export const CATEGORY_SYMBOLS: CategorySymbol[] = [
  { id: "cart", label: "Supermarket / grocery cart", tint: "#e8f4ff" },
  { id: "worker", label: "Freelancer / worker", tint: "#e6fbff" },
  { id: "notebook", label: "Stationery / notebook", tint: "#efe8ff" },
  { id: "solar", label: "Solar / sun and panel", tint: "#fff6d8" },
  { id: "hospital", label: "Hospital", tint: "#ffe8ea" },
  { id: "drop", label: "Blood donors", tint: "#ffe4e8" },
  { id: "meal", label: "Restaurant", tint: "#fff4dc" },
  { id: "pill", label: "Pharmacy", tint: "#e7fff3" },
  { id: "bed", label: "Hotel", tint: "#e8f0ff" },
  { id: "car", label: "Automobile", tint: "#e7eeff" },
  { id: "wrench", label: "Toolkit / services", tint: "#e6fbff" },
  { id: "leaf", label: "Wellness", tint: "#ffe6f4" },
  { id: "chip", label: "Electronics", tint: "#e8f0ff" },
  { id: "hammer", label: "Hardware", tint: "#eef2f6" },
  { id: "calendar", label: "Events", tint: "#fff0dc" },
  { id: "bag", label: "Shops", tint: "#ffe8ee" },
  { id: "bolt", label: "Electrician", tint: "#fff4dc" },
  { id: "heart", label: "Care / beauty", tint: "#ffe6f4" },
  { id: "tag", label: "Offers", tint: "#fff0dc" },
  { id: "plane", label: "Travel agencies", tint: "#e6fbff" },
  { id: "briefcase", label: "Job vacancies", tint: "#e6fffb" },
];

const LEGACY_MARK: Record<string, string> = {
  pen: "notebook",
  sun: "solar",
  utensils: "meal",
  heart: "heart",
  star: "tag",
};

export function symbolMark(icon?: string) {
  if (!icon) return "";
  if (CATEGORY_SYMBOLS.some((item) => item.id === icon)) return icon;
  return LEGACY_MARK[icon] ?? "";
}

export function symbolTint(id: string) {
  return CATEGORY_SYMBOLS.find((item) => item.id === id)?.tint ?? "#eef4ff";
}

export function DimensionalIcon({ name }: { name: string }) {
  const common = "relative h-[30px] w-[30px] drop-shadow-[0_2px_2px_rgba(20,40,80,0.28)]";
  const gid = `cat-${name}`;
  if (name === "cart") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7ecbff" /><stop offset="1" stopColor="#1565ff" /></linearGradient></defs><path d="M7 9h3.2l1.8 11h11.4l2.2-7.4H13" fill="none" stroke={`url(#${gid})`} strokeWidth="2.6" strokeLinecap="round" /><circle cx="14.5" cy="24" r="2" fill="#0b4fd4" /><circle cx="22.5" cy="24" r="2" fill="#38bdf8" /><path d="M11 9 9.2 5" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" /></svg>;
  if (name === "hospital") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dbeafe" /></linearGradient></defs><rect x="6" y="5" width="20" height="22" rx="4" fill={`url(#${gid})`} stroke="#3b82f6" strokeWidth="1.4" /><rect x="14" y="9" width="4" height="14" rx="1" fill="#ef233c" /><rect x="9" y="14" width="14" height="4" rx="1" fill="#ef233c" /></svg>;
  if (name === "drop") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff8fa3" /><stop offset="0.45" stopColor="#e11d48" /><stop offset="1" stopColor="#9f1239" /></linearGradient></defs><path d="M16 4s9 9 9 14.2A9 9 0 1 1 7 18.2C7 13 16 4 16 4z" fill={`url(#${gid})`} /><ellipse cx="12.5" cy="14" rx="2.2" ry="3.2" fill="#fff" opacity="0.85" /></svg>;
  if (name === "meal") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe566" /><stop offset="1" stopColor="#f59e0b" /></linearGradient></defs><path d="M9 14.5h14a6.5 6.5 0 0 1-6.5 6.5h-1A6.5 6.5 0 0 1 9 14.5z" fill={`url(#${gid})`} /><path d="M10 14.5c.4-5 2.2-8 6-8s5.6 3 6 8" fill="none" stroke="#fbbf24" strokeWidth="2" /></svg>;
  if (name === "bag") return <svg className={common} viewBox="0 0 32 32"><path d="M8 13h16v11a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V13z" fill="#1d4ed8" /><path d="M8 13h5v11H10a2 2 0 0 1-2-2V13z" fill="#fb7185" /><path d="M13 13h5v11h-5z" fill="#2563eb" /><path d="M18 13h6v9a2 2 0 0 1-2 2h-4V13z" fill="#fb7185" /><path d="M12 13a4 4 0 0 1 8 0" fill="none" stroke="#fbbf24" strokeWidth="2" /></svg>;
  if (name === "tag") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd60a" /><stop offset="1" stopColor="#ff7a00" /></linearGradient></defs><path d="M5 15.2 15.2 5H27v11.8L15.2 28.6 5 18.4v-3.2z" fill={`url(#${gid})`} /><circle cx="21.5" cy="11" r="2" fill="#fff" /></svg>;
  if (name === "plane") return <svg className={common} viewBox="0 0 32 32"><path d="M4 18.5 14 16l6-8 2.2 1.2-3.2 7.2 7.2 2.2-1.4 2.4-7.4-1.6-2.2 5.2-2.2-.8 1.4-4.8L6 21.2z" fill="#0284c7" /><path d="M14 16 8 18" stroke="#7dd3fc" strokeWidth="1.4" strokeLinecap="round" /></svg>;
  if (name === "briefcase") return <svg className={common} viewBox="0 0 32 32"><rect x="5" y="12" width="22" height="14" rx="3" fill="#0f766e" /><path d="M12 12V9.5A2.5 2.5 0 0 1 14.5 7h3A2.5 2.5 0 0 1 20 9.5V12" fill="none" stroke="#99f6e4" strokeWidth="2" /><rect x="5" y="17" width="22" height="3" fill="#14b8a6" /></svg>;
  if (name === "pill") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5dffb1" /><stop offset="1" stopColor="#059669" /></linearGradient></defs><rect x="13" y="4" width="6" height="24" rx="3" fill={`url(#${gid})`} /><rect x="4" y="13" width="24" height="6" rx="3" fill={`url(#${gid})`} /></svg>;
  if (name === "bed") return <svg className={common} viewBox="0 0 32 32"><path d="M5 20V12h8.5A5.5 5.5 0 0 1 19 17.5V20H5z" fill="#2563eb" /><path d="M5 20h22v4H5z" fill="#f5c542" /><path d="M19 15h8v5h-8z" fill="#60a5fa" /></svg>;
  if (name === "car") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#93c5fd" /><stop offset="1" stopColor="#1e3a8a" /></linearGradient></defs><path d="M6 19 9.2 12h13.6L26 19v5H6v-5z" fill={`url(#${gid})`} /><path d="M11 12.5 12.4 16h7.2l1.4-3.5H11z" fill="#e0f2fe" /><circle cx="11" cy="24" r="2.2" fill="#0f172a" /><circle cx="21" cy="24" r="2.2" fill="#0f172a" /></svg>;
  if (name === "wrench") return <svg className={common} viewBox="0 0 32 32"><path d="M20.5 6.5a5 5 0 0 0-6.4 6.4L8 19l4.2 4.2 6.1-6.1a5 5 0 0 0 6.4-6.4l-3.2 3.2-3.2-3.2 2.2-4.2z" fill="#0284c7" /></svg>;
  if (name === "leaf") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff8ad4" /><stop offset="1" stopColor="#e11d8a" /></linearGradient></defs><path d="M16 26c-1-7 1-12 6-16-1 6-1 10 0 14-5 1-6 2-6 2z" fill={`url(#${gid})`} /><path d="M16 26c1-7-1-12-6-16 1 6 1 10 0 14 5 1 6 2 6 2z" fill="#ff4fa3" /></svg>;
  if (name === "worker") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#67e8f9" /><stop offset="1" stopColor="#0284c7" /></linearGradient></defs><circle cx="13" cy="8" r="3.2" fill={`url(#${gid})`} /><path d="M7.5 18.5c.8-3.2 3-4.8 5.5-4.8s4.7 1.6 5.5 4.8" fill="#0369a1" /><path d="M18 14.5 22 11l2.2 2.2-2.4 2.4 2.6 2.6-1.8 1.8-2.6-2.6-1.6 1.6" fill="#14b8a6" /></svg>;
  if (name === "notebook") return <svg className={common} viewBox="0 0 32 32"><rect x="7" y="6" width="14" height="20" rx="2" fill="#7c3aed" /><rect x="10" y="6" width="11" height="20" rx="1.5" fill="#ddd6fe" /><path d="M13 11h6M13 15h6M13 19h4" stroke="#6d28d9" strokeWidth="1.3" strokeLinecap="round" /><path d="M21 8l5 2-2 8-5-2z" fill="#f59e0b" /></svg>;
  if (name === "solar") return <svg className={common} viewBox="0 0 32 32"><circle cx="11" cy="10" r="4" fill="#fbbf24" /><path d="M11 3v2M11 15v2M4 10h2M16 10h2M6 5.2l1.4 1.4M14.6 13.4 16 14.8M6 14.8l1.4-1.4M14.6 6.6 16 5.2" stroke="#fde68a" strokeWidth="1.2" strokeLinecap="round" /><rect x="8" y="18" width="16" height="8" rx="1.5" fill="#1d4ed8" /><path d="M8 22h16M12 18v8M16 18v8M20 18v8" stroke="#93c5fd" strokeWidth="1" /></svg>;
  if (name === "chip") return <svg className={common} viewBox="0 0 32 32"><rect x="9" y="9" width="14" height="14" rx="2" fill="#2563eb" /><rect x="13" y="13" width="6" height="6" rx="1" fill="#bfdbfe" /><path d="M12 9V5M16 9V5M20 9V5M12 27v-4M16 27v-4M20 27v-4M9 12H5M9 16H5M9 20H5M27 12h-4M27 16h-4M27 20h-4" stroke="#38bdf8" strokeWidth="1.4" strokeLinecap="round" /></svg>;
  if (name === "hammer") return <svg className={common} viewBox="0 0 32 32"><rect x="6" y="8" width="14" height="6" rx="1.5" fill="#64748b" transform="rotate(-30 13 11)" /><rect x="14" y="12" width="4" height="14" rx="1" fill="#b45309" /></svg>;
  if (name === "calendar") return <svg className={common} viewBox="0 0 32 32"><rect x="6" y="8" width="20" height="18" rx="3" fill="#fb923c" /><rect x="6" y="8" width="20" height="6" rx="2" fill="#ea580c" /><path d="M11 6v4M21 6v4" stroke="#7c2d12" strokeWidth="1.6" strokeLinecap="round" /><circle cx="16" cy="19" r="2.2" fill="#fff7ed" /></svg>;
  if (name === "bolt") return <svg className={common} viewBox="0 0 32 32"><path d="M18 4 8 18h7l-1 10 11-16h-7l0-8z" fill="#f59e0b" /><path d="M17 6 12 15h4" stroke="#fff7d6" strokeWidth="1.2" strokeLinecap="round" /></svg>;
  if (name === "heart") return <svg className={common} viewBox="0 0 32 32"><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fda4af" /><stop offset="1" stopColor="#e11d48" /></linearGradient></defs><path d="M16 26s-8-5-10-9.5C4.2 12.6 6.4 8 10.4 8c2.2 0 3.8 1.2 4.6 2.8C16 9.2 17.6 8 19.8 8 23.8 8 26 12.6 24.2 16.5 22 21 16 26 16 26z" fill={`url(#${gid})`} /></svg>;
  return <svg className={common} viewBox="0 0 32 32"><circle cx="11" cy="11" r="3.2" fill="#2563eb" /><circle cx="21" cy="11" r="3.2" fill="#38bdf8" /><circle cx="11" cy="21" r="3.2" fill="#38bdf8" /><circle cx="21" cy="21" r="3.2" fill="#1d4ed8" /></svg>;
}
