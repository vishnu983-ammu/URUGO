import type { OpeningHours, Vendor } from "./types";

const KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export function isOpenNow(vendor: Pick<Vendor, "hours" | "manuallyClosed">, now = new Date()) {
  if (!vendor.hours) return null;
  if (vendor.manuallyClosed) return false;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value?.toLowerCase().slice(0, 3);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  const key = KEYS.find((k) => weekday?.startsWith(k.slice(0, 2)) || weekday === k) ?? mapWeekday(weekday);
  const span = key ? vendor.hours[key] : null;
  if (!span) return false;
  const current = `${hour}:${minute}`;
  return current >= span.open && current < span.close;
}

function mapWeekday(value?: string): keyof OpeningHours | null {
  if (!value) return null;
  if (value.startsWith("su")) return "sun";
  if (value.startsWith("mo")) return "mon";
  if (value.startsWith("tu")) return "tue";
  if (value.startsWith("we")) return "wed";
  if (value.startsWith("th")) return "thu";
  if (value.startsWith("fr")) return "fri";
  if (value.startsWith("sa")) return "sat";
  return null;
}

export function emptyHours(): OpeningHours {
  return { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };
}
