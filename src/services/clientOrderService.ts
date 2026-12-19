import { readPublic } from "../lib/publicApi";
import { supabase } from "../lib/supabase";
import { uploadPaymentReceipt } from "../lib/paymentReceipt";
import type {
  MenuItemWithOptions,
  MenuOptionGroupWithOptions,
} from "../lib/menuCart";
import {
  parseOrderTrackingPayload,
  parseSubmitMenuOrderResult,
  type TrackingPayload,
} from "./rpcContracts";
import type {
  BusinessOrderSettings,
  Comercio,
  Json,
  MenuCategory,
  MenuItem,
  MenuItemOptionGroup,
  MenuOption,
  MenuOptionGroup,
  Order,
} from "../types/database";

export type MenuData = {
  business: Comercio;
  categories: MenuCategory[];
  items: MenuItemWithOptions[];
  settings: BusinessOrderSettings | null;
};

export type AccountOrder = Pick<
  Order,
  "id" | "access_token" | "order_code" | "total" | "status" | "created_at"
> & {
  businessName: string;
};

/** The menu rows as they come from the database or from /api/publico/cardapio */
type MenuRows = {
  business: Comercio;
  categories: MenuCategory[];
  items: MenuItem[];
  settings: BusinessOrderSettings | null;
  groups: MenuOptionGroup[];
  links: MenuItemOptionGroup[];
  options: MenuOption[];
};

/** The store's public menu; null if it does not exist, is inactive or has no menu */
export async function getMenuBySlug(slug: string): Promise<MenuData | null> {
  // Through the Cloudflare cache and, if it fails, straight from the database: both ways
  // use get_public_menu (the whole menu in a single query)
  const cacheado = await readPublic<MenuRows | null>(
    `cardapio/${encodeURIComponent(slug)}`,
  );
  if (cacheado !== undefined) return cacheado && assembleMenu(cacheado);

  const { data, error } = await supabase.rpc("get_public_menu", { slug_param: slug });
  if (error) throw error;
  return data ? assembleMenu(data as unknown as MenuRows) : null;
}

/** Joins to each item its option groups, already with the options */
function assembleMenu({
  business,
  categories,
  items: itemRows,
  settings,
  groups,
  links,
  options,
}: MenuRows): MenuData {
  const optionsByGroup = new Map<string, MenuOption[]>();
  options.forEach((option) => {
    const current = optionsByGroup.get(option.option_group_id) || [];
    current.push(option);
    optionsByGroup.set(option.option_group_id, current);
  });

  const groupsById = new Map<string, MenuOptionGroupWithOptions>();
  groups.forEach((group) => {
    groupsById.set(group.id, {
      ...group,
      options: optionsByGroup.get(group.id) || [],
    });
  });

  const linksByItem = new Map<string, string[]>();
  links.forEach((link) => {
    const current = linksByItem.get(link.item_id) || [];
    current.push(link.option_group_id);
    linksByItem.set(link.item_id, current);
  });

  const items: MenuItemWithOptions[] = itemRows.map((item) => ({
    ...item,
    optionGroups: (linksByItem.get(item.id) || [])
      .map((groupId) => groupsById.get(groupId))
      .filter((group): group is MenuOptionGroupWithOptions => Boolean(group)),
  }));

  return { business, categories, items, settings };
}

export async function submitMenuOrder(orderPayload: Json, itemsPayload: Json) {
  const { data, error } = await supabase.rpc("submit_menu_order", {
    order_payload: orderPayload,
    items_payload: itemsPayload,
  });

  if (error) throw error;
  return parseSubmitMenuOrderResult(data);
}

function callOrderTracking(orderId: string, accessToken: string) {
  return supabase.rpc("get_order_tracking", {
    order_id_param: orderId,
    access_token_param: accessToken,
  });
}

/** null if the order does not exist or the token does not match. Throws if the format is unexpected */
export async function getOrderTracking(
  orderId: string,
  accessToken: string,
): Promise<TrackingPayload | null> {
  const { data, error } = await callOrderTracking(orderId, accessToken);
  if (error || !data) return null;
  return parseOrderTrackingPayload(data);
}

/** A network failure counts as "exists", so the order link is not forgotten for nothing */
export async function orderTrackingExists(orderId: string, accessToken: string) {
  const { data, error } = await callOrderTracking(orderId, accessToken);
  return error ? true : Boolean(data);
}

/** Uploads the Pix receipt to the private bucket and attaches it to the order */
export async function attachPaymentReceipt({
  file,
  userId,
  orderId,
  accessToken,
}: {
  file: File;
  userId: string;
  orderId: string;
  accessToken: string;
}) {
  const receiptPath = await uploadPaymentReceipt({ file, userId, orderId });

  const { error } = await supabase.rpc("attach_payment_receipt", {
    order_id_param: orderId,
    access_token_param: accessToken,
    receipt_url_param: receiptPath,
  });

  // No DELETE on the private bucket: if the attachment fails, the orphan object is only readable by the customer and the order's merchant.
  if (error) throw error;
}

/** The account's 50 most recent orders, with the store name */
export async function getAccountOrders(userId: string): Promise<AccountOrder[]> {
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, access_token, order_code, business_id, total, status, created_at")
    .eq("customer_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw error;

  const orderRows = orders ?? [];
  const businessIds = Array.from(
    new Set(orderRows.map((order) => order.business_id)),
  );
  const businessNames = new Map<string, string>();

  // Without the names, the list still appears, with "Comercio"
  if (businessIds.length > 0) {
    const { data: businesses } = await supabase
      .from("comercios")
      .select("id, nome")
      .in("id", businessIds);

    (businesses ?? []).forEach((business) => {
      businessNames.set(business.id, business.nome);
    });
  }

  return orderRows.map(({ business_id, ...order }) => ({
    ...order,
    businessName: businessNames.get(business_id) ?? "Comercio",
  }));
}
