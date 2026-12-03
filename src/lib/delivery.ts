export type DeliverySettings = {
  hasDelivery: boolean;
  maxDeliveryKm: number;
  freeDeliveryKm: number;
  isPaidDeliveryEnabled: boolean;
  paidDeliveryBaseFee: number;
  perKmCharge: number;
};

export type DeliveryQuote = {
  available: boolean;
  fee: number;
  distanceKm: number;
  extraKm: number;
  cartLabel: string;
  orderLabel: string;
  breakdown: string;
};

type ShopDelivery = {
  hasDelivery?: boolean;
  maxDeliveryKm?: number;
  freeDeliveryKm?: number;
  isPaidDeliveryEnabled?: boolean;
  paidDeliveryBaseFee?: number;
  perKmCharge?: number;
};

export function deliverySettingsOf(shop: ShopDelivery | null | undefined): DeliverySettings {
  const maxDeliveryKm = clamp(shop?.maxDeliveryKm, 1, 50, 5);
  return {
    hasDelivery: shop?.hasDelivery === true,
    maxDeliveryKm,
    freeDeliveryKm: clamp(shop?.freeDeliveryKm, 0, maxDeliveryKm, 0),
    isPaidDeliveryEnabled: shop?.isPaidDeliveryEnabled === true,
    paidDeliveryBaseFee: nonNegative(shop?.paidDeliveryBaseFee),
    perKmCharge: nonNegative(shop?.perKmCharge),
  };
}

export function deliveryQuote(settings: DeliverySettings, distanceKm: number): DeliveryQuote {
  const distance = Number.isFinite(distanceKm) ? Math.max(0, distanceKm) : 0;
  const extra = roundKm(Math.max(0, distance - settings.freeDeliveryKm));
  const breakdown = deliveryBreakdown(settings, distance, extra);
  if (!settings.hasDelivery || distance > settings.maxDeliveryKm) {
    return {
      available: false,
      fee: 0,
      distanceKm: distance,
      extraKm: extra,
      cartLabel: "Home delivery is not available for this distance.",
      orderLabel: "Pickup only. Delivery is not available for this distance.",
      breakdown,
    };
  }
  if (!settings.isPaidDeliveryEnabled || distance <= settings.freeDeliveryKm) {
    const label = `Free Delivery (${trimKm(settings.freeDeliveryKm)} km free)`;
    return { available: true, fee: 0, distanceKm: distance, extraKm: 0, cartLabel: label, orderLabel: label, breakdown: label };
  }
  const fee = Math.round(settings.paidDeliveryBaseFee + extra * settings.perKmCharge);
  return {
    available: true,
    fee,
    distanceKm: distance,
    extraKm: extra,
    cartLabel: `Delivery Charge: +₹${fee}`,
    orderLabel: `Delivery Charge: ₹${fee}`,
    breakdown,
  };
}

function deliveryBreakdown(settings: DeliverySettings, distance: number, extra: number) {
  const parts = [
    `${trimKm(settings.freeDeliveryKm)} km free`,
    `Total ${trimKm(distance)} km`,
    `Balance ${trimKm(extra)} km × ₹${settings.perKmCharge}/km`,
  ];
  if (settings.paidDeliveryBaseFee > 0) parts.push(`base ₹${settings.paidDeliveryBaseFee}`);
  return parts.join(" • ");
}

function roundKm(value: number) {
  return Math.round(value * 10) / 10;
}

function trimKm(value: number) {
  return Number(roundKm(value).toFixed(1)).toString();
}

function clamp(value: number | undefined, min: number, max: number, fallback: number) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function nonNegative(value: number | undefined) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}
