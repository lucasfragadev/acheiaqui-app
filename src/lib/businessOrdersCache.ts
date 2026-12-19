// Order list of the merchant panel, updated by the realtime event
// itself instead of downloading the whole list again on every event.
//
// Stress test of 2026-11-09 (step 19): every event made all of
// the store's devices download again every loaded page (select * of
// 51 orders), and every merchant action downloaded twice again (the action's own and
// the one from its event).
import type { InfiniteData } from "@tanstack/react-query";
import type { BusinessOrdersPage } from "../services/businessDashboardService";
import type { Order } from "../types/database";

export type BusinessOrdersData = InfiniteData<BusinessOrdersPage>;

/** Does the event's order carry the whole row? (if not, the caller downloads the list again) */
export function isCompleteOrderRow(row: Partial<Order> | null | undefined): row is Order {
  return Boolean(row?.id && row.business_id && row.created_at && row.status);
}

/**
 * Merges changes into an order that is already in the list. An order that is not in the
 * list is left out (returns the same data).
 */
export function patchOrderInPages(
  data: BusinessOrdersData | undefined,
  orderId: string,
  changes: Partial<Order>,
): BusinessOrdersData | undefined {
  if (!data) return data;
  let found = false;
  const pages = data.pages.map((page) => {
    const index = page.orders.findIndex((order) => order.id === orderId);
    if (index < 0) return page;
    found = true;
    const orders = [...page.orders];
    orders[index] = { ...orders[index], ...changes };
    return { ...page, orders };
  });
  return found ? { ...data, pages } : data;
}

/**
 * Puts the order in the list: updates it if it is already there; if it is not, it enters at the position
 * by date (newest first), as long as it falls within what has already been
 * loaded. Older than everything with pages still to load: it is left
 * out, and appears when the merchant loads more.
 */
export function upsertOrderInPages(
  data: BusinessOrdersData | undefined,
  order: Order,
): BusinessOrdersData | undefined {
  if (!data) return data;
  const patched = patchOrderInPages(data, order.id, order);
  if (patched !== data) return patched;

  // As a date, not as text: the event and the API may format the time differently
  const createdAt = Date.parse(order.created_at);
  const pages = data.pages.map((page) => ({ ...page, orders: [...page.orders] }));
  for (const page of pages) {
    const index = page.orders.findIndex((current) => Date.parse(current.created_at) < createdAt);
    if (index >= 0) {
      page.orders.splice(index, 0, order);
      return { ...data, pages };
    }
  }

  const last = pages[pages.length - 1];
  if (!last || last.nextPage !== null) return data;
  last.orders.push(order);
  return { ...data, pages };
}

/** The pages flattened into one list, without repeating orders (the next page may repeat the last one of a page that grew) */
export function flattenOrderPages(data: BusinessOrdersData | undefined): Order[] {
  const seen = new Set<string>();
  const orders: Order[] = [];
  data?.pages.forEach((page) =>
    page.orders.forEach((order) => {
      if (seen.has(order.id)) return;
      seen.add(order.id);
      orders.push(order);
    }),
  );
  return orders;
}
