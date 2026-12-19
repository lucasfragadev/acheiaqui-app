import type { OrderStatus, PaymentStatus } from "../../types/database";

export function orderStatusTone(status: OrderStatus) {
  if (status === "canceled") return "bg-red-50 text-red-600";
  if (status === "delivered") return "bg-green-50 text-green-700";
  if (status === "created") return "bg-orange-50 text-orange-600";
  return "bg-blue-50 text-blue-700";
}

export function paymentStatusTone(status: PaymentStatus) {
  if (status === "confirmed") return "bg-green-50 text-green-700";
  if (status === "rejected") return "bg-red-50 text-red-600";
  if (status === "receipt_sent") return "bg-gold-base/15 text-gold-base";
  if (status === "pending") return "bg-orange-50 text-orange-600";
  return "bg-gray-100 text-gray-500";
}

export function buildGoogleMapsRouteUrl(
  origin: { lat: number; lng: number } | null,
  destination: { lat: number; lng: number },
) {
  const destinationText = `${destination.lat},${destination.lng}`;

  if (!origin) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destinationText)}`;
  }

  const originText = `${origin.lat},${origin.lng}`;
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originText)}&destination=${encodeURIComponent(destinationText)}&travelmode=driving`;
}
