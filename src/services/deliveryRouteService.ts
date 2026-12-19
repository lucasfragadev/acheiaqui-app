import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export type DeliveryRouteQuote = {
  distanceKm: number;
  distanceMeters: number;
  durationSeconds: number | null;
};

/** The customer requested too many calculations in the last hour (server limit) */
export class DeliveryRouteRateLimitError extends Error {
  constructor() {
    super("delivery route rate limited");
    this.name = "DeliveryRouteRateLimitError";
  }
}

export async function getDeliveryRouteQuote({
  businessId,
  destination,
}: {
  businessId: string;
  /** The origin is the store's coordinate, which the function reads from the database */
  destination: { lat: number; lng: number };
}) {
  const { data, error } = await supabase.functions.invoke(
    "calculate-delivery-route",
    {
      body: { business_id: businessId, destination },
    },
  );

  if (error) {
    if (error instanceof FunctionsHttpError && error.context?.status === 429) {
      throw new DeliveryRouteRateLimitError();
    }
    throw error;
  }

  const distanceMeters =
    data &&
    typeof data === "object" &&
    "distance_meters" in data &&
    typeof data.distance_meters === "number"
      ? data.distance_meters
      : null;

  if (distanceMeters == null) {
    throw new Error("Invalid route quote response");
  }

  const durationSeconds =
    data &&
    typeof data === "object" &&
    "duration_seconds" in data &&
    typeof data.duration_seconds === "number"
      ? data.duration_seconds
      : null;

  return {
    distanceKm: Math.round((distanceMeters / 1000) * 100) / 100,
    distanceMeters,
    durationSeconds,
  } satisfies DeliveryRouteQuote;
}
