import type {
  FulfillmentType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "../types/database";

export const moneyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export const orderStatusLabel: Record<OrderStatus, string> = {
  created: "Pedido realizado",
  received: "Pedido recebido",
  preparing: "Em preparacao",
  ready_for_pickup: "Pronto para retirada",
  out_for_delivery: "Saiu para entrega",
  delivered: "Entregue",
  canceled: "Cancelado",
};

export const orderStatusSteps: OrderStatus[] = [
  "created",
  "received",
  "preparing",
  "out_for_delivery",
  "delivered",
];

export const pickupStatusSteps: OrderStatus[] = [
  "created",
  "received",
  "preparing",
  "ready_for_pickup",
  "delivered",
];

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  money: "Dinheiro",
  card_on_delivery: "Cartao na entrega",
  pix: "Chave Pix",
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  not_required: "Não precisa confirmar",
  pending: "Aguardando comprovante",
  receipt_sent: "Comprovante enviado",
  confirmed: "Pagamento confirmado",
  rejected: "Pagamento recusado",
};

export const fulfillmentTypeLabel: Record<FulfillmentType, string> = {
  delivery: "Entrega",
  pickup: "Retirada",
};

export type OrderAttempt = { id: string; signature: string };

/**
 * The order id for this submission attempt. The same content reuses the id of the
 * previous attempt: if it reached the database and only the response was lost,
 * submit_menu_order returns the already stored order instead of creating another.
 * Different content is another order, with a new id.
 */
export function nextOrderAttempt(
  previous: OrderAttempt | null,
  signature: string,
  newId: () => string = () => crypto.randomUUID(),
): OrderAttempt {
  if (previous && previous.signature === signature) return previous;
  return { id: newId(), signature };
}

/**
 * The database rejected the id for a duplicate key (23505: the order code, the first 8
 * characters of the id, already exists). Resending the same id would always fail,
 * so the next attempt draws another. An order already stored does not land here:
 * its resend comes back as a success.
 */
export function isOrderIdConflict(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export function formatMoney(value: number | null | undefined) {
  return moneyFormatter.format(Number(value || 0));
}

function emvField(id: string, value: string) {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

function normalizePixText(value: string, maxLength: number) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 .,/&-]/g, "")
    .trim()
    .slice(0, maxLength);
}

export function crc16Ccitt(payload: string) {
  let crc = 0xffff;

  for (let index = 0; index < payload.length; index += 1) {
    crc ^= payload.charCodeAt(index) << 8;

    for (let bit = 0; bit < 8; bit += 1) {
      crc =
        crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function createPixPayload({
  pixKey,
  amount,
  merchantName,
  merchantCity = "ARACAS",
  txid = "ACHEIAQUI",
}: {
  pixKey: string;
  amount: number;
  merchantName: string;
  merchantCity?: string;
  txid?: string;
}) {
  const merchantAccount = emvField(
    "26",
    emvField("00", "br.gov.bcb.pix") + emvField("01", pixKey),
  );
  const amountField = amount > 0 ? emvField("54", amount.toFixed(2)) : "";
  const additionalData = emvField(
    "62",
    emvField("05", normalizePixText(txid, 25) || "***"),
  );

  const payloadWithoutCrc =
    emvField("00", "01") +
    emvField("01", "12") +
    merchantAccount +
    emvField("52", "0000") +
    emvField("53", "986") +
    amountField +
    emvField("58", "BR") +
    emvField("59", normalizePixText(merchantName, 25) || "ACHEIAQUI") +
    emvField("60", normalizePixText(merchantCity, 15) || "ARACAS") +
    additionalData +
    "6304";

  return `${payloadWithoutCrc}${crc16Ccitt(payloadWithoutCrc)}`;
}

export function createOrderCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export function cleanPhone(phone: string) {
  return phone.replace(/\D/g, "");
}

export type StoredOrderLink = {
  orderId: string;
  accessToken: string;
  orderCode: string;
  businessName: string;
  total: number;
  status: OrderStatus;
  createdAt: string;
  lastStatusAt?: string;
};

const STORED_ORDERS_KEY = "acheiaqui:order-links";
const MAX_STORED_ORDER_LINKS = 10;
const ACTIVE_ORDER_LINK_RETENTION_MS = 1000 * 60 * 60 * 24 * 7;
const TERMINAL_ORDER_LINK_RETENTION_MS = 1000 * 60 * 60 * 24;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TERMINAL_ORDER_STATUSES = new Set<OrderStatus>([
  "delivered",
  "canceled",
]);

/**
 * How often the order screen checks the order with the server; null
 * when it has already finished. With realtime arriving, the query is only a fallback
 * (it used to run every 5 s, forever: 12 queries per minute per open screen).
 */
export function trackingRefreshMs(
  status: OrderStatus | undefined,
  receivesRealtime: boolean,
): number | null {
  if (status && TERMINAL_ORDER_STATUSES.has(status)) return null;
  return receivesRealtime ? 60_000 : 10_000;
}

function isStoredOrderLink(value: unknown): value is StoredOrderLink {
  if (!value || typeof value !== "object") return false;

  const order = value as Partial<StoredOrderLink>;
  return (
    typeof order.orderId === "string" &&
    UUID_PATTERN.test(order.orderId) &&
    typeof order.accessToken === "string" &&
    UUID_PATTERN.test(order.accessToken) &&
    typeof order.orderCode === "string" &&
    /^[A-Z0-9]{6,20}$/.test(order.orderCode) &&
    typeof order.businessName === "string" &&
    order.businessName.length > 0 &&
    order.businessName.length <= 120 &&
    typeof order.total === "number" &&
    Number.isFinite(order.total) &&
    typeof order.status === "string" &&
    order.status in orderStatusLabel &&
    typeof order.createdAt === "string" &&
    Number.isFinite(Date.parse(order.createdAt)) &&
    (order.lastStatusAt === undefined ||
      Number.isFinite(Date.parse(order.lastStatusAt)))
  );
}

function isOrderLinkFresh(order: StoredOrderLink, now = Date.now()) {
  const createdAt = Date.parse(order.createdAt);
  if (TERMINAL_ORDER_STATUSES.has(order.status)) {
    const lastStatusAt = Date.parse(order.lastStatusAt || order.createdAt);
    return now - lastStatusAt <= TERMINAL_ORDER_LINK_RETENTION_MS;
  }

  return now - createdAt <= ACTIVE_ORDER_LINK_RETENTION_MS;
}

function persistStoredOrderLinks(orders: StoredOrderLink[]) {
  if (orders.length === 0) {
    localStorage.removeItem(STORED_ORDERS_KEY);
    return;
  }

  localStorage.setItem(STORED_ORDERS_KEY, JSON.stringify(orders));
}

export function getStoredOrderLinks(): StoredOrderLink[] {
  try {
    const raw = localStorage.getItem(STORED_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.removeItem(STORED_ORDERS_KEY);
      return [];
    }

    const storedOrders = parsed
      .filter(isStoredOrderLink)
      .filter((order) => isOrderLinkFresh(order))
      .slice(0, MAX_STORED_ORDER_LINKS);

    if (storedOrders.length !== parsed.length) {
      persistStoredOrderLinks(storedOrders);
    }

    return storedOrders;
  } catch {
    localStorage.removeItem(STORED_ORDERS_KEY);
    return [];
  }
}

export function saveStoredOrderLink(order: StoredOrderLink) {
  const current = getStoredOrderLinks();
  const createdAt = Number.isFinite(Date.parse(order.createdAt))
    ? order.createdAt
    : new Date().toISOString();
  const next = [
    {
      ...order,
      createdAt,
      lastStatusAt: order.lastStatusAt || createdAt,
    },
    ...current.filter((item) => item.orderId !== order.orderId),
  ].slice(0, MAX_STORED_ORDER_LINKS);

  persistStoredOrderLinks(next);
}

export function updateStoredOrderStatus(orderId: string, status: OrderStatus) {
  const current = getStoredOrderLinks();
  const now = new Date().toISOString();
  const next = current
    .map((item) =>
      item.orderId === orderId ? { ...item, status, lastStatusAt: now } : item,
    )
    .filter((order) => isOrderLinkFresh(order));

  persistStoredOrderLinks(next);
}

export function removeStoredOrderLinks(orderIds: string[]) {
  if (orderIds.length === 0) return;

  const removedOrderIds = new Set(orderIds);
  const next = getStoredOrderLinks().filter(
    (item) => !removedOrderIds.has(item.orderId),
  );

  persistStoredOrderLinks(next);
}

export function clearStoredOrderLinks() {
  localStorage.removeItem(STORED_ORDERS_KEY);
}
