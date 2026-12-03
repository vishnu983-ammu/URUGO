import type { AppSettings, NearbyVehicle, VehicleType } from "./types";

export const VEHICLE_TYPES: VehicleType[] = ["auto", "car", "taxi"];

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  auto: "Auto",
  car: "Car",
  taxi: "Taxi",
};

export function vehicleChannels(settings: AppSettings | undefined) {
  return {
    callEnabled: settings?.vehicles?.callEnabled !== false,
    whatsappEnabled: settings?.vehicles?.whatsappEnabled !== false,
  };
}

export function effectiveChannels(vehicle: Pick<NearbyVehicle, "callEnabled" | "whatsappEnabled">, settings: AppSettings | undefined) {
  const global = vehicleChannels(settings);
  return {
    call: global.callEnabled && vehicle.callEnabled !== false,
    whatsapp: global.whatsappEnabled && vehicle.whatsappEnabled !== false,
  };
}
