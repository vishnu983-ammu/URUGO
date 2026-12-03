import type { TravelService } from "./types";

export const TRAVEL_SERVICES: TravelService[] = ["flight", "train", "bus", "tour", "visa", "cab"];

export const TRAVEL_LABELS: Record<TravelService, string> = {
  flight: "Flight",
  train: "Train",
  bus: "Bus",
  tour: "Tour",
  visa: "Visa",
  cab: "Cab",
};

export function readServices(value: unknown): TravelService[] {
  const raw = Array.isArray(value) ? value : [];
  const picked = raw.map((item) => String(item)).filter((item): item is TravelService => TRAVEL_SERVICES.includes(item as TravelService));
  return [...new Set(picked)];
}
