import { z } from "../lib/zod";
import { supabase } from "../lib/supabase";
import { orderStatusSchema, paymentMethodSchema } from "./rpcContracts";
import type {
  BusinessOrderSettings,
  Comercio,
  MenuCategory,
  MenuItemOptionGroup,
  MenuItem,
  MenuOption,
  MenuOptionGroup,
  Order,
  OrderItem,
  OrderItemOption,
  OrderStatus,
  PaymentMethod,
  Review,
} from "../types/database";

export type BusinessInfo = {
  nome: string;
  horario: string;
};

export type OrderItemWithOptions = OrderItem & {
  options: OrderItemOption[];
};

export type BusinessDashboardSummaryData = {
  businessInfo: BusinessInfo;
  settings: BusinessOrderSettingsForm;
  summary: BusinessSummary;
};

export type BusinessSummaryPeriodPreset =
  | "today"
  | "yesterday"
  | "last7days"
  | "currentMonth"
  | "previousMonth";

export type BusinessSummaryPeriod = {
  key: BusinessSummaryPeriodPreset | "month";
  label: string;
  startAt: string;
  endAt: string;
};

export type BusinessMenuAdminData = {
  business: Comercio | null;
  categories: MenuCategory[];
  items: MenuItem[];
  optionGroups: MenuOptionGroup[];
  itemOptionGroups: MenuItemOptionGroup[];
  options: MenuOption[];
  settings: BusinessOrderSettingsForm;
};

export type BusinessOrdersPage = {
  orders: Order[];
  nextPage: number | null;
};

export type BusinessOrderSettingsForm = Omit<
  BusinessOrderSettings,
  "business_id" | "created_at" | "updated_at"
>;

export const defaultBusinessOrderSettings: BusinessOrderSettingsForm = {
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

export const BUSINESS_ORDERS_PAGE_SIZE = 50;

const recentOrderSchema = z.object({
  id: z.string(),
  order_code: z.string(),
  customer_name: z.string(),
  total: z.coerce.number(),
  payment_method: paymentMethodSchema,
  status: orderStatusSchema,
  created_at: z.string(),
  created_time: z.string(),
});

const businessSummarySchema = z.object({
  total_orders: z.coerce.number().default(0),
  gross_sales: z.coerce.number().default(0),
  active_orders: z.coerce.number().default(0),
  completed_orders: z.coerce.number().default(0),
  canceled_orders: z.coerce.number().default(0),
  average_ticket: z.coerce.number().default(0),
  payment_totals: z
    .object({
      money: z.coerce.number().default(0),
      card_on_delivery: z.coerce.number().default(0),
      pix: z.coerce.number().default(0),
    })
    .catch({ money: 0, card_on_delivery: 0, pix: 0 })
    .default({ money: 0, card_on_delivery: 0, pix: 0 }),
  daily_sales: z
    .array(
      z.object({
        date: z.string(),
        label: z.string(),
        total: z.coerce.number(),
        orders: z.coerce.number(),
      }),
    )
    .catch([])
    .default([]),
  recent_orders: z.array(recentOrderSchema).catch([]).default([]),
  period_orders: z.array(recentOrderSchema).catch([]).default([]),
});

export type RecentOrder = z.infer<typeof recentOrderSchema>;
export type BusinessSummary = z.infer<typeof businessSummarySchema>;

const defaultSummary: BusinessSummary = {
  total_orders: 0,
  gross_sales: 0,
  active_orders: 0,
  completed_orders: 0,
  canceled_orders: 0,
  average_ticket: 0,
  payment_totals: { money: 0, card_on_delivery: 0, pix: 0 },
  daily_sales: [],
  recent_orders: [],
  period_orders: [],
};

export const businessDashboardQueryKeys = {
  root: ["business-dashboard"] as const,
  summary: (businessId: string, period?: BusinessSummaryPeriod) =>
    period
      ? ([
          ...businessDashboardQueryKeys.root,
          businessId,
          "summary",
          period.startAt,
          period.endAt,
        ] as const)
      : ([...businessDashboardQueryKeys.root, businessId, "summary"] as const),
  orders: (businessId: string) =>
    [...businessDashboardQueryKeys.root, businessId, "orders"] as const,
  menuAdmin: (businessId: string) =>
    [...businessDashboardQueryKeys.root, businessId, "menu-admin"] as const,
  reviews: (businessId: string) =>
    [...businessDashboardQueryKeys.root, businessId, "reviews"] as const,
  businessLocation: (businessId: string) =>
    [...businessDashboardQueryKeys.root, businessId, "business-location"] as const,
  orderItems: (orderId: string) =>
    [...businessDashboardQueryKeys.root, "order-items", orderId] as const,
};

function parseBusinessSummary(data: unknown): BusinessSummary {
  const parsedSummary = businessSummarySchema.safeParse(data);
  if (!parsedSummary.success) {
    return defaultSummary;
  }

  return parsedSummary.data;
}

export function getDashboardErrorMessage(
  error: unknown,
  fallback = "Não foi possível carregar os dados. Tente novamente.",
) {
  if (error instanceof Error && error.message) return error.message;
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return fallback;
}

export async function getBusinessDashboardSummary({
  businessId,
  businessName,
  period,
}: {
  businessId: string;
  businessName: string;
  period: BusinessSummaryPeriod;
}): Promise<BusinessDashboardSummaryData> {
  const [businessResponse, settingsResponse, summaryResponse] =
    await Promise.all([
      supabase
        .from("comercios")
        .select("nome, horario")
        .eq("id", businessId)
        .maybeSingle(),
      supabase
        .from("business_order_settings")
        .select("*")
        .eq("business_id", businessId)
        .maybeSingle(),
      supabase.rpc("get_business_sales_summary", {
        business_id_param: businessId,
        start_at_param: period.startAt,
        end_at_param: period.endAt,
        timezone_param: "America/Bahia",
      }),
    ]);

  if (businessResponse.error) throw businessResponse.error;
  if (settingsResponse.error) throw settingsResponse.error;
  if (summaryResponse.error) throw summaryResponse.error;

  return {
    businessInfo: {
      nome: businessResponse.data?.nome || businessName,
      horario: businessResponse.data?.horario || "",
    },
    settings: {
      ...defaultBusinessOrderSettings,
      ...(settingsResponse.data || {}),
    },
    summary: parseBusinessSummary(summaryResponse.data),
  };
}

export async function toggleBusinessOrders({
  businessId,
  settings,
}: {
  businessId: string;
  settings: BusinessOrderSettingsForm;
}) {
  const nextOpen = !settings.is_open_for_orders;

  const { data, error } = await supabase
    .from("business_order_settings")
    .upsert(
      {
        business_id: businessId,
        accepts_delivery: settings.accepts_delivery,
        accepts_pickup: settings.accepts_pickup,
        delivery_fee: settings.delivery_fee,
        delivery_fee_second_range_km: settings.delivery_fee_second_range_km,
        delivery_fee_second_range_fee: settings.delivery_fee_second_range_fee,
        delivery_fee_third_range_fee: settings.delivery_fee_third_range_fee,
        delivery_max_distance_km: settings.delivery_max_distance_km,
        minimum_order: settings.minimum_order,
        average_delivery_minutes: settings.average_delivery_minutes,
        payment_methods: settings.payment_methods,
        pix_key: settings.pix_key,
        pix_key_type: settings.pix_key_type,
        pickup_address: settings.pickup_address,
        is_open_for_orders: nextOpen,
      },
      { onConflict: "business_id" },
    )
    .select("*")
    .single();

  if (error) throw error;
  return {
    settings: { ...defaultBusinessOrderSettings, ...data },
    message: nextOpen ? "Pedidos abertos." : "Pedidos pausados.",
  };
}

export async function getBusinessOrders(businessId: string) {
  return getBusinessOrdersPage({ businessId, pageParam: 0 }).then(
    (page) => page.orders,
  );
}

export async function getBusinessOrdersPage({
  businessId,
  pageParam,
}: {
  businessId: string;
  pageParam: number;
}): Promise<BusinessOrdersPage> {
  const from = pageParam * BUSINESS_ORDERS_PAGE_SIZE;
  const to = from + BUSINESS_ORDERS_PAGE_SIZE;

  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throw error;
  const rows = data || [];

  return {
    orders: rows.slice(0, BUSINESS_ORDERS_PAGE_SIZE),
    nextPage:
      rows.length > BUSINESS_ORDERS_PAGE_SIZE ? pageParam + 1 : null,
  };
}

export async function getBusinessOrderLocation(businessId: string) {
  const { data, error } = await supabase
    .from("comercios")
    .select("latitude, longitude")
    .eq("id", businessId)
    .maybeSingle();

  if (error) throw error;
  return data as Pick<Comercio, "latitude" | "longitude"> | null;
}

export async function getBusinessOrderItems(orderId: string) {
  const { data: orderItems, error } = await supabase
    .from("order_items")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at");

  if (error) throw error;

  const itemIds = (orderItems || []).map((item) => item.id);
  const { data: options, error: optionsError } = itemIds.length
    ? await supabase
        .from("order_item_options")
        .select("*")
        .in("order_item_id", itemIds)
        .order("created_at")
    : { data: [], error: null };

  if (optionsError) throw optionsError;

  const optionsByItem = new Map<string, OrderItemOption[]>();
  (options || []).forEach((option) => {
    const current = optionsByItem.get(option.order_item_id) || [];
    current.push(option);
    optionsByItem.set(option.order_item_id, current);
  });

  return (orderItems || []).map((item) => ({
    ...item,
    options: optionsByItem.get(item.id) || [],
  }));
}

export async function updateBusinessOrderStatus({
  orderId,
  status,
  cancellationReason,
}: {
  orderId: string;
  status: OrderStatus;
  cancellationReason?: string | null;
}) {
  const updates: Partial<Order> = { status };

  if (status === "canceled") {
    updates.cancellation_reason = cancellationReason?.trim() || null;
  }

  const { error } = await supabase
    .from("orders")
    .update(updates)
    .eq("id", orderId);

  if (error) throw error;
  return updates;
}

export async function updateBusinessOrderPayment({
  order,
  paymentStatus,
  reviewedBy,
  rejectionReason,
}: {
  order: Order;
  paymentStatus: "confirmed" | "rejected";
  reviewedBy: string | null;
  rejectionReason: string | null;
}) {
  const now = new Date().toISOString();
  const updates: Partial<Order> = {
    payment_status: paymentStatus,
    payment_reviewed_by: reviewedBy,
    payment_confirmed_at:
      paymentStatus === "confirmed" ? now : order.payment_confirmed_at,
    payment_rejected_at:
      paymentStatus === "rejected" ? now : order.payment_rejected_at,
    payment_rejection_reason:
      paymentStatus === "rejected" ? rejectionReason : null,
  };

  if (paymentStatus === "confirmed") {
    updates.payment_rejected_at = null;
    updates.status = order.status === "created" ? "received" : order.status;
  }

  const { error } = await supabase
    .from("orders")
    .update(updates)
    .eq("id", order.id);

  if (error) throw error;
  return updates;
}

export async function getBusinessMenuAdmin(
  businessId: string,
): Promise<BusinessMenuAdminData> {
  const [businessResponse, categoriesResponse, itemsResponse, settingsResponse] =
    await Promise.all([
      supabase.from("comercios").select("*").eq("id", businessId).single(),
      supabase
        .from("menu_categories")
        .select("*")
        .eq("business_id", businessId)
        .order("display_order"),
      supabase
        .from("menu_items")
        .select("*")
        .eq("business_id", businessId)
        .order("display_order"),
      supabase
        .from("business_order_settings")
        .select("*")
        .eq("business_id", businessId)
        .maybeSingle(),
    ]);

  const firstError =
    businessResponse.error ||
    categoriesResponse.error ||
    itemsResponse.error ||
    settingsResponse.error;

  if (firstError) throw firstError;

  const itemIds = (itemsResponse.data || []).map((item) => item.id);
  const optionGroupsResponse = await supabase
    .from("menu_option_groups")
    .select("*")
    .eq("business_id", businessId)
    .order("display_order");
  const itemOptionGroupsResponse = itemIds.length
    ? await supabase
        .from("menu_item_option_groups")
        .select("*")
        .in("item_id", itemIds)
        .order("display_order")
    : { data: [] as MenuItemOptionGroup[], error: null };

  if (optionGroupsResponse.error) throw optionGroupsResponse.error;
  if (itemOptionGroupsResponse.error) throw itemOptionGroupsResponse.error;

  const optionGroupIds = (optionGroupsResponse.data || []).map(
    (group) => group.id,
  );
  const optionsResponse = optionGroupIds.length
    ? await supabase
        .from("menu_options")
        .select("*")
        .in("option_group_id", optionGroupIds)
        .order("display_order")
    : { data: [], error: null };

  if (optionsResponse.error) throw optionsResponse.error;

  return {
    business: businessResponse.data,
    categories: categoriesResponse.data || [],
    items: itemsResponse.data || [],
    optionGroups: optionGroupsResponse.data || [],
    itemOptionGroups: itemOptionGroupsResponse.data || [],
    options: optionsResponse.data || [],
    settings: {
      ...defaultBusinessOrderSettings,
      ...(settingsResponse.data || {}),
    },
  };
}

export async function toggleBusinessHasMenu(business: Comercio) {
  if (!business.menu_enabled) {
    throw new Error("menu access is not enabled for this business");
  }

  const nextValue = !business.has_menu;
  const { error } = await supabase
    .from("comercios")
    .update({ has_menu: nextValue })
    .eq("id", business.id);

  if (error) throw error;
  return nextValue;
}

export async function saveBusinessOrderSettings({
  businessId,
  settings,
}: {
  businessId: string;
  settings: BusinessOrderSettingsForm;
}) {
  const { error } = await supabase.from("business_order_settings").upsert({
    business_id: businessId,
    accepts_delivery: settings.accepts_delivery,
    accepts_pickup: settings.accepts_pickup,
    delivery_fee: settings.delivery_fee,
    delivery_fee_second_range_km: settings.delivery_fee_second_range_km,
    delivery_fee_second_range_fee: settings.delivery_fee_second_range_fee,
    delivery_fee_third_range_fee: settings.delivery_fee_third_range_fee,
    delivery_max_distance_km: settings.delivery_max_distance_km,
    minimum_order: settings.minimum_order,
    average_delivery_minutes: settings.average_delivery_minutes,
    payment_methods: settings.payment_methods,
    pix_key: settings.pix_key,
    pix_key_type: settings.pix_key_type,
    pickup_address: settings.pickup_address,
    is_open_for_orders: settings.is_open_for_orders,
  });

  if (error) throw error;
}

export async function createBusinessMenuCategory({
  businessId,
  name,
  displayOrder,
}: {
  businessId: string;
  name: string;
  displayOrder: number;
}) {
  const { error } = await supabase.from("menu_categories").insert({
    business_id: businessId,
    name,
    display_order: displayOrder,
    is_active: true,
  });

  if (error) throw error;
}

export async function deleteBusinessMenuCategory(categoryId: string) {
  const { error } = await supabase
    .from("menu_categories")
    .delete()
    .eq("id", categoryId);

  if (error) throw error;
}

export async function createBusinessMenuItem({
  businessId,
  itemId,
  input,
  displayOrder,
  imageUrl = null,
}: {
  businessId: string;
  itemId: string;
  input: {
    category_id: string | null;
    name: string;
    description: string | null;
    price: number;
  };
  displayOrder: number;
  imageUrl?: string | null;
}) {
  const { error } = await supabase.from("menu_items").insert({
    id: itemId,
    business_id: businessId,
    category_id: input.category_id,
    name: input.name,
    description: input.description,
    price: input.price,
    image_url: imageUrl,
    is_available: true,
    display_order: displayOrder,
  });

  if (error) throw error;
}

export async function uploadBusinessMenuItemImage({
  businessId,
  itemId,
  file,
}: {
  businessId: string;
  itemId: string;
  file: File;
}) {
  const filePath = `menu-items/${businessId}/${itemId}.avif`;

  const { error: uploadError } = await supabase.storage
    .from("acheiaqui-db")
    .upload(filePath, file, {
      contentType: "image/avif",
      upsert: true,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage
    .from("acheiaqui-db")
    .getPublicUrl(filePath);

  return { filePath, publicUrl: data.publicUrl };
}

export async function removeBusinessMenuItemImage(filePath: string) {
  const { error } = await supabase.storage
    .from("acheiaqui-db")
    .remove([filePath]);

  if (error) throw error;
}

export async function updateBusinessMenuItem({
  itemId,
  input,
  imageUrl,
}: {
  itemId: string;
  input: {
    category_id: string | null;
    name: string;
    description: string | null;
    price: number;
  };
  imageUrl?: string | null;
}) {
  const updates: Partial<MenuItem> = {
    category_id: input.category_id,
    name: input.name,
    description: input.description,
    price: input.price,
  };

  if (imageUrl !== undefined) {
    updates.image_url = imageUrl;
  }

  const { error } = await supabase
    .from("menu_items")
    .update(updates)
    .eq("id", itemId);

  if (error) throw error;
}

export async function toggleBusinessMenuItemAvailability(item: MenuItem) {
  const { error } = await supabase
    .from("menu_items")
    .update({ is_available: !item.is_available })
    .eq("id", item.id);

  if (error) throw error;
}

export async function deleteBusinessMenuItem(itemId: string) {
  const { error } = await supabase
    .from("menu_items")
    .delete()
    .eq("id", itemId);

  if (error) throw error;
}

export async function createBusinessMenuOptionGroup({
  businessId,
  itemId,
  input,
  displayOrder,
}: {
  businessId: string;
  itemId: string;
  input: {
    name: string;
    min_select: number;
    max_select: number;
  };
  displayOrder: number;
}) {
  const { data, error } = await supabase
    .from("menu_option_groups")
    .insert({
      business_id: businessId,
      name: input.name,
      description: null,
      min_select: input.min_select,
      max_select: input.max_select,
      is_required: input.min_select > 0,
      display_order: displayOrder,
      is_active: true,
    })
    .select("*")
    .single();

  if (error) throw error;

  const { error: linkError } = await supabase
    .from("menu_item_option_groups")
    .insert({
      item_id: itemId,
      option_group_id: data.id,
      display_order: displayOrder,
    });

  if (linkError) {
    await supabase.from("menu_option_groups").delete().eq("id", data.id);
    throw linkError;
  }

  return data;
}

export async function updateBusinessMenuOptionGroup({
  groupId,
  input,
}: {
  groupId: string;
  input: {
    name: string;
    min_select: number;
    max_select: number;
  };
}) {
  const updates: Partial<MenuOptionGroup> = {
    name: input.name,
    min_select: input.min_select,
    max_select: input.max_select,
    is_required: input.min_select > 0,
  };

  const { error } = await supabase
    .from("menu_option_groups")
    .update(updates)
    .eq("id", groupId);

  if (error) throw error;
}

export async function deleteBusinessMenuOptionGroup(groupId: string) {
  const { error } = await supabase
    .from("menu_option_groups")
    .delete()
    .eq("id", groupId);

  if (error) throw error;
}

export async function createBusinessMenuOption({
  groupId,
  input,
  displayOrder,
}: {
  groupId: string;
  input: {
    name: string;
    price_delta: number;
  };
  displayOrder: number;
}) {
  const { error } = await supabase.from("menu_options").insert({
    option_group_id: groupId,
    name: input.name,
    description: null,
    price_delta: input.price_delta,
    is_available: true,
    display_order: displayOrder,
  });

  if (error) throw error;
}

export async function updateBusinessMenuOption({
  optionId,
  input,
}: {
  optionId: string;
  input: {
    name: string;
    price_delta: number;
  };
}) {
  const updates: Partial<MenuOption> = {
    name: input.name,
    price_delta: input.price_delta,
  };

  const { error } = await supabase
    .from("menu_options")
    .update(updates)
    .eq("id", optionId);

  if (error) throw error;
}

export async function toggleBusinessMenuOptionAvailability(option: MenuOption) {
  const { error } = await supabase
    .from("menu_options")
    .update({ is_available: !option.is_available })
    .eq("id", option.id);

  if (error) throw error;
}

export async function deleteBusinessMenuOption(optionId: string) {
  const { error } = await supabase
    .from("menu_options")
    .delete()
    .eq("id", optionId);

  if (error) throw error;
}

export async function getBusinessReviews(businessId: string) {
  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("comercio_id", businessId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function replyToBusinessReview({
  reviewId,
  replyText,
  userId,
}: {
  reviewId: string;
  replyText: string;
  userId: string;
}) {
  const now = new Date().toISOString();
  const updates: Partial<Review> = {
    reply_text: replyText,
    replied_by: userId,
    replied_at: now,
    is_business_reply: true,
  };

  const { error } = await supabase
    .from("reviews")
    .update(updates)
    .eq("id", reviewId);

  if (error) throw error;
  return updates;
}

export async function deleteBusinessReviewReply(reviewId: string) {
  const updates: Partial<Review> = {
    reply_text: null,
    replied_by: null,
    replied_at: null,
    is_business_reply: false,
  };

  const { error } = await supabase
    .from("reviews")
    .update(updates)
    .eq("id", reviewId);

  if (error) throw error;
  return updates;
}

export function settingsFormFromBusinessSettings(
  settings: BusinessOrderSettingsForm,
) {
  return {
    accepts_delivery: settings.accepts_delivery,
    accepts_pickup: settings.accepts_pickup,
    delivery_fee: String(settings.delivery_fee || 0),
    delivery_fee_second_range_km: settings.delivery_fee_second_range_km
      ? String(settings.delivery_fee_second_range_km)
      : "",
    delivery_fee_second_range_fee: settings.delivery_fee_second_range_fee
      ? String(settings.delivery_fee_second_range_fee)
      : "",
    delivery_fee_third_range_fee: settings.delivery_fee_third_range_fee
      ? String(settings.delivery_fee_third_range_fee)
      : "",
    delivery_max_distance_km: settings.delivery_max_distance_km
      ? String(settings.delivery_max_distance_km)
      : "",
    minimum_order: String(settings.minimum_order || 0),
    average_delivery_minutes: settings.average_delivery_minutes
      ? String(settings.average_delivery_minutes)
      : "",
    payment_methods: settings.payment_methods as PaymentMethod[],
    pix_key: settings.pix_key || "",
    pix_key_type: settings.pix_key_type ?? ("" as const),
    pickup_address: settings.pickup_address || "",
    is_open_for_orders: settings.is_open_for_orders,
  };
}
