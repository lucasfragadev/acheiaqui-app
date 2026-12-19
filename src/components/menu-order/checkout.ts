import type {
  BusinessOrderSettings,
  FulfillmentType,
  PaymentMethod,
} from "../../types/database";
import { pixKeyForPayment } from "../../lib/pixKey";

export type CheckoutData = {
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress: string;
  deliveryNeighborhood: string;
  deliveryReference: string;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
  paymentMethod: PaymentMethod;
  paymentReceiptFile: File | null;
  changeFor: string;
  notes: string;
};

export type MenuOrderSettings = Omit<
  BusinessOrderSettings,
  "business_id" | "created_at" | "updated_at"
>;

export const defaultMenuOrderSettings: MenuOrderSettings = {
  accepts_delivery: true,
  accepts_pickup: true,
  delivery_fee: 0,
  delivery_fee_second_range_km: null,
  delivery_fee_second_range_fee: null,
  delivery_fee_third_range_fee: null,
  delivery_max_distance_km: null,
  minimum_order: 0,
  average_delivery_minutes: null,
  payment_methods: ["money", "card_on_delivery", "pix"],
  pix_key: null,
  pix_key_type: null,
  pickup_address: null,
  is_open_for_orders: true,
};

/** Payment methods the customer can choose: Pix only appears with a valid key. */
export function availablePaymentMethods(
  settings: MenuOrderSettings,
): PaymentMethod[] {
  const methods = settings.payment_methods as PaymentMethod[];
  return pixKeyForPayment(settings)
    ? methods
    : methods.filter((method) => method !== "pix");
}
