import { z } from "../lib/zod";

export const orderStatusSchema = z.enum([
  "created",
  "received",
  "preparing",
  "ready_for_pickup",
  "out_for_delivery",
  "delivered",
  "canceled",
]);

export const fulfillmentTypeSchema = z.enum(["delivery", "pickup"]);
export const paymentMethodSchema = z.enum(["money", "card_on_delivery", "pix"]);
export const paymentStatusSchema = z.enum([
  "not_required",
  "pending",
  "receipt_sent",
  "confirmed",
  "rejected",
]);

export const submitMenuOrderResultSchema = z.object({
  order_id: z.string().optional(),
  access_token: z.string().optional(),
  order_code: z.string().optional(),
  total: z.coerce.number().optional(),
});

export type SubmitMenuOrderResult = z.infer<typeof submitMenuOrderResultSchema>;

const trackingOptionSchema = z.object({
  option_group_name: z.string(),
  option_name: z.string(),
  price_delta: z.coerce.number(),
});

const trackingItemSchema = z.object({
  id: z.string(),
  menu_item_id: z.string().nullable().default(null),
  item_name: z.string(),
  item_description: z.string().nullable(),
  quantity: z.coerce.number(),
  unit_price: z.coerce.number(),
  options_total: z.coerce.number(),
  total: z.coerce.number(),
  notes: z.string().nullable(),
  options: z.array(trackingOptionSchema).default([]),
});

const trackingOrderSchema = z.object({
  id: z.string(),
  order_code: z.string(),
  business_id: z.string(),
  business_slug: z.string().nullable(),
  business_name: z.string(),
  business_latitude: z.coerce.number().nullable(),
  business_longitude: z.coerce.number().nullable(),
  customer_id: z.string().nullable().default(null),
  customer_name: z.string(),
  customer_phone: z.string(),
  fulfillment_type: fulfillmentTypeSchema,
  delivery_address: z.string().nullable(),
  delivery_neighborhood: z.string().nullable(),
  delivery_reference: z.string().nullable(),
  delivery_latitude: z.coerce.number().nullable(),
  delivery_longitude: z.coerce.number().nullable(),
  payment_method: paymentMethodSchema,
  change_for: z.coerce.number().nullable(),
  payment_receipt_url: z.string().nullable(),
  payment_status: paymentStatusSchema,
  payment_receipt_uploaded_at: z.string().nullable(),
  payment_confirmed_at: z.string().nullable(),
  payment_rejected_at: z.string().nullable(),
  payment_rejection_reason: z.string().nullable(),
  cancellation_reason: z.string().nullable().default(null),
  business_whatsapp: z.string().nullable().default(null),
  business_phone: z.string().nullable().default(null),
  notes: z.string().nullable(),
  status: orderStatusSchema,
  subtotal: z.coerce.number(),
  delivery_fee: z.coerce.number(),
  discount: z.coerce.number(),
  total: z.coerce.number(),
  created_at: z.string(),
  updated_at: z.string(),
});

const trackingHistoryEntrySchema = z.object({
  status: orderStatusSchema,
  note: z.string().nullable(),
  created_at: z.string(),
});

export const orderTrackingPayloadSchema = z.object({
  order: trackingOrderSchema,
  items: z.array(trackingItemSchema).default([]),
  history: z.array(trackingHistoryEntrySchema).default([]),
});

export type TrackingOption = z.infer<typeof trackingOptionSchema>;
export type TrackingItem = z.infer<typeof trackingItemSchema>;
export type TrackingOrder = z.infer<typeof trackingOrderSchema>;
export type TrackingPayload = z.infer<typeof orderTrackingPayloadSchema>;

export function parseSubmitMenuOrderResult(value: unknown): SubmitMenuOrderResult {
  const parsed = submitMenuOrderResultSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}

export function parseOrderTrackingPayload(value: unknown): TrackingPayload {
  return orderTrackingPayloadSchema.parse(value);
}
