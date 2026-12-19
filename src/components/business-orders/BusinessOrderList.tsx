import { AlertCircle, FileCheck2 } from "lucide-react";
import {
  formatMoney,
  fulfillmentTypeLabel,
  orderStatusLabel,
  paymentStatusLabel,
} from "../../lib/orderUtils";
import { getBusinessOrderPaymentStatus } from "../../hooks/useBusinessOrders";
import type { Order } from "../../types/database";
import { orderStatusTone, paymentStatusTone } from "./orderDisplay";

export function BusinessOrderList({
  title,
  orders,
  selectedId,
  highlightedIds,
  onSelect,
}: {
  title: string;
  orders: Order[];
  selectedId?: string;
  highlightedIds?: ReadonlySet<string>;
  onSelect: (order: Order) => void;
}) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-content-muted">
        {title}
      </h3>
      {orders.length === 0 ? (
        <div className="rounded-xl border border-gold-subtle/30 p-4 text-sm text-content-muted">
          Nenhum pedido.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <BusinessOrderListItem
              key={order.id}
              order={order}
              selected={selectedId === order.id}
              highlighted={highlightedIds?.has(order.id) || false}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BusinessOrderListItem({
  order,
  selected,
  highlighted,
  onSelect,
}: {
  order: Order;
  selected: boolean;
  highlighted: boolean;
  onSelect: (order: Order) => void;
}) {
  const paymentStatus = getBusinessOrderPaymentStatus(order);

  return (
    <button
      onClick={() => onSelect(order)}
      className={`w-full rounded-xl border p-4 text-left transition-colors ${
        selected
          ? "border-gold-base bg-gold-base/10"
          : highlighted
            ? "order-new-highlight border-status-open/70 bg-status-open/10"
          : "border-gold-subtle/30 bg-brand-shadow/50"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold text-content-primary">#{order.order_code}</p>
          <p className="text-sm text-content-subtitle">{order.customer_name}</p>
        </div>
        <span
          className={`rounded-full px-2 py-1 text-xs font-bold ${orderStatusTone(order.status)}`}
        >
          {orderStatusLabel[order.status]}
        </span>
      </div>
      {order.payment_method === "pix" && (
        <span
          className={`mt-3 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold ${paymentStatusTone(paymentStatus)}`}
        >
          {paymentStatus === "rejected" ? (
            <AlertCircle size={12} />
          ) : (
            <FileCheck2 size={12} />
          )}
          {paymentStatusLabel[paymentStatus]}
        </span>
      )}
      <div className="mt-3 flex items-center justify-between text-sm">
        <span className="text-content-muted">
          {fulfillmentTypeLabel[order.fulfillment_type]}
        </span>
        <span className="font-bold text-gold-base">{formatMoney(order.total)}</span>
      </div>
    </button>
  );
}
