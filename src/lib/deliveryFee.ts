import { calculateDistance } from "./location";
import type { BusinessOrderSettings, Comercio } from "../types/database";

type DeliveryFeeSettings = Pick<
  BusinessOrderSettings,
  | "delivery_fee"
  | "delivery_fee_second_range_km"
  | "delivery_fee_second_range_fee"
  | "delivery_fee_third_range_fee"
  | "delivery_max_distance_km"
>;

export function calculateDeliveryFeeResult({
  comercio,
  settings,
  deliveryLatitude,
  deliveryLongitude,
}: {
  comercio: Pick<Comercio, "latitude" | "longitude"> | null;
  settings: DeliveryFeeSettings;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
}) {
  if (
    !comercio ||
    comercio.latitude == null ||
    comercio.longitude == null ||
    deliveryLatitude == null ||
    deliveryLongitude == null
  ) {
    return {
      fee: Number(settings.delivery_fee || 0),
      isAvailable: true,
    };
  }

  const distanceKm = calculateDistance(
    Number(comercio.latitude),
    Number(comercio.longitude),
    deliveryLatitude,
    deliveryLongitude,
  );

  return calculateDeliveryFeeForDistance({ settings, distanceKm });
}

export function calculateDeliveryFeeForDistance({
  settings,
  distanceKm,
}: {
  settings: DeliveryFeeSettings;
  distanceKm: number;
}) {
  const baseFee = Number(settings.delivery_fee || 0);
  const secondRangeKm = settings.delivery_fee_second_range_km;
  const secondRangeFee = settings.delivery_fee_second_range_fee;
  const thirdRangeFee = settings.delivery_fee_third_range_fee;
  const maxDistanceKm = settings.delivery_max_distance_km;

  if (maxDistanceKm != null && distanceKm > Number(maxDistanceKm)) {
    return { fee: baseFee, isAvailable: false };
  }

  if (
    secondRangeKm == null ||
    secondRangeFee == null ||
    thirdRangeFee == null
  ) {
    return { fee: baseFee, isAvailable: true };
  }

  if (distanceKm <= 3) return { fee: baseFee, isAvailable: true };
  if (distanceKm <= Number(secondRangeKm)) {
    return { fee: Number(secondRangeFee), isAvailable: true };
  }
  return { fee: Number(thirdRangeFee), isAvailable: true };
}
