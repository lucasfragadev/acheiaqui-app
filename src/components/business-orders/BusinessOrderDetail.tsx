import {
  Bike,
  Box,
  CheckCircle2,
  Clock,
  ExternalLink,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  formatMoney,
  fulfillmentTypeLabel,
  orderStatusLabel,
  paymentMethodLabel,
  paymentStatusLabel,
} from "../../lib/orderUtils";
import { usePaymentReceiptUrl } from "../../hooks/usePaymentReceiptUrl";
import {
  businessOrderNeedsPixConfirmation,
  getBusinessOrderPaymentStatus,
  nextBusinessOrderStatuses,
} from "../../hooks/useBusinessOrders";
import type { OrderItemWithOptions } from "../../hooks/useBusinessOrders";
import type { Order, OrderStatus, PaymentMethod } from "../../types/database";
import {
  buildGoogleMapsRouteUrl,
  orderStatusTone,
  paymentStatusTone,
} from "./orderDisplay";

export function BusinessOrderDetail({
  order,
  items,
  businessLocation,
  detailLoading,
  updatingStatus,
  updatingPayment,
  onUpdateStatus,
  onUpdatePaymentStatus,
  onRejectPayment,
}: {
  order: Order;
  items: OrderItemWithOptions[];
  businessLocation: { lat: number; lng: number } | null;
  detailLoading: boolean;
  updatingStatus: boolean;
  updatingPayment: boolean;
  onUpdateStatus: (status: OrderStatus) => void;
  onUpdatePaymentStatus: (status: "confirmed" | "rejected") => void;
  onRejectPayment: () => void;
}) {
  const paymentNeedsConfirmation = businessOrderNeedsPixConfirmation(order);
  const allowedStatuses = nextBusinessOrderStatuses[order.status].filter(
    (status) => {
      if (paymentNeedsConfirmation && status !== "canceled") return false;
      if (status === "ready_for_pickup") return order.fulfillment_type === "pickup";
      if (status === "out_for_delivery") return order.fulfillment_type === "delivery";
      return true;
    },
  );

  return (
    <div className="space-y-6">
      <BusinessOrderHeader order={order} />

      <div className="grid gap-3 sm:grid-cols-2">
        <InfoPill
          icon={order.fulfillment_type === "delivery" ? Bike : Box}
          label="Modalidade"
          value={fulfillmentTypeLabel[order.fulfillment_type]}
        />
        <InfoPill
          icon={Clock}
          label="Pagamento"
          value={paymentMethodLabel[order.payment_method as PaymentMethod]}
        />
      </div>

      {order.payment_method === "pix" && (
        <BusinessOrderPixPanel
          order={order}
          updatingPayment={updatingPayment}
          onUpdatePaymentStatus={onUpdatePaymentStatus}
          onRejectPayment={onRejectPayment}
        />
      )}

      {order.fulfillment_type === "delivery" && (
        <BusinessOrderAddress
          order={order}
          businessLocation={businessLocation}
        />
      )}

      <BusinessOrderItems items={items} detailLoading={detailLoading} />
      <BusinessOrderTotals order={order} />
      <BusinessOrderStatusActions
        allowedStatuses={allowedStatuses}
        updatingStatus={updatingStatus}
        onUpdateStatus={onUpdateStatus}
      />
    </div>
  );
}

function BusinessOrderHeader({ order }: { order: Order }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="text-sm text-content-muted">Pedido #{order.order_code}</p>
        <h2 className="text-2xl font-bold text-content-primary">
          {order.customer_name}
        </h2>
        <p className="text-content-subtitle">{order.customer_phone}</p>
      </div>
      <span
        className={`rounded-full px-3 py-1 text-sm font-bold ${orderStatusTone(order.status)}`}
      >
        {orderStatusLabel[order.status]}
      </span>
    </div>
  );
}

function BusinessOrderPixPanel({
  order,
  updatingPayment,
  onUpdatePaymentStatus,
  onRejectPayment,
}: {
  order: Order;
  updatingPayment: boolean;
  onUpdatePaymentStatus: (status: "confirmed" | "rejected") => void;
  onRejectPayment: () => void;
}) {
  const paymentStatus = getBusinessOrderPaymentStatus(order);
  const safePaymentReceiptUrl = usePaymentReceiptUrl(order.payment_receipt_url);

  return (
    <div className="rounded-xl border border-gold-subtle/30 bg-brand-base/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-content-primary">
              Comprovante Pix
            </p>
            <span
              className={`rounded-full px-2 py-1 text-xs font-bold ${paymentStatusTone(paymentStatus)}`}
            >
              {paymentStatusLabel[paymentStatus]}
            </span>
          </div>
          <p className="mt-1 text-sm text-content-muted">
            {paymentStatus === "confirmed"
              ? "Pagamento confirmado. O pedido pode seguir o fluxo normal."
              : paymentStatus === "rejected"
                ? "Pagamento recusado. O cliente precisa ser orientado antes do preparo."
                : order.payment_receipt_url
                  ? "Cliente anexou um comprovante para conferência manual."
                  : "Cliente ainda não anexou comprovante neste pedido."}
          </p>
          {order.payment_rejection_reason && (
            <p className="mt-2 text-sm font-semibold text-red-500">
              Motivo: {order.payment_rejection_reason}
            </p>
          )}
        </div>
        {safePaymentReceiptUrl && (
          <a
            href={safePaymentReceiptUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-gold-gradient px-3 py-2 text-sm font-bold text-brand-shadow"
          >
            <ExternalLink size={16} />
            Abrir comprovante
          </a>
        )}
      </div>
      {safePaymentReceiptUrl && (
        <img
          src={safePaymentReceiptUrl}
          alt="Comprovante Pix enviado pelo cliente"
          className="mt-3 max-h-72 w-full rounded-xl border border-gold-subtle/30 object-contain bg-brand-shadow/50"
        />
      )}
      {order.payment_receipt_url && paymentStatus !== "confirmed" && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onUpdatePaymentStatus("confirmed")}
            disabled={updatingPayment}
            className="flex items-center justify-center gap-2 rounded-xl bg-green-500 px-4 py-3 font-bold text-white disabled:opacity-60"
          >
            <CheckCircle2 size={18} />
            Confirmar Pix
          </button>
          {paymentStatus !== "rejected" && (
            <button
              type="button"
              onClick={onRejectPayment}
              disabled={updatingPayment}
              className="flex items-center justify-center gap-2 rounded-xl bg-red-500 px-4 py-3 font-bold text-white disabled:opacity-60"
            >
              <XCircle size={18} />
              Recusar Pix
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function BusinessOrderAddress({
  order,
  businessLocation,
}: {
  order: Order;
  businessLocation: { lat: number; lng: number } | null;
}) {
  return (
    <div className="rounded-xl border border-gold-subtle/30 bg-brand-base/40 p-4">
      <p className="text-sm font-semibold text-content-primary">
        Endereço de entrega
      </p>
      <p className="mt-1 text-content-subtitle">{order.delivery_address}</p>
      {order.delivery_neighborhood && (
        <p className="text-sm text-content-muted">
          {order.delivery_neighborhood}
        </p>
      )}
      {order.delivery_reference && (
        <p className="mt-1 text-sm text-content-muted">
          Ref: {order.delivery_reference}
        </p>
      )}
      {order.delivery_latitude != null && order.delivery_longitude != null ? (
        <a
          href={buildGoogleMapsRouteUrl(businessLocation, {
            lat: order.delivery_latitude,
            lng: order.delivery_longitude,
          })}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex rounded-xl bg-gold-gradient px-3 py-2 text-sm font-bold text-brand-shadow"
        >
          Abrir ponto no mapa
        </a>
      ) : null}
    </div>
  );
}

function BusinessOrderItems({
  items,
  detailLoading,
}: {
  items: OrderItemWithOptions[];
  detailLoading: boolean;
}) {
  return (
    <div>
      <h3 className="mb-3 font-bold text-content-primary">Itens</h3>
      {detailLoading ? (
        <div className="py-8 text-center text-content-muted">Carregando...</div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-gold-subtle/30 bg-brand-base/40 p-4"
            >
              <div className="flex justify-between gap-3">
                <p className="font-bold text-content-primary">
                  {item.quantity}x {item.item_name}
                </p>
                <p className="font-bold text-gold-base">
                  {formatMoney(item.total)}
                </p>
              </div>
              {item.options.map((option) => (
                <p
                  key={`${option.id}-${option.option_name}`}
                  className="text-sm text-content-subtitle"
                >
                  {option.option_group_name}: {option.option_name}
                </p>
              ))}
              {item.notes && (
                <p className="mt-2 text-sm text-content-muted">Obs: {item.notes}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BusinessOrderTotals({ order }: { order: Order }) {
  return (
    <div className="rounded-xl border border-gold-subtle/30 bg-brand-base/40 p-4">
      <div className="flex justify-between text-sm text-content-subtitle">
        <span>Subtotal</span>
        <span>{formatMoney(order.subtotal)}</span>
      </div>
      <div className="mt-2 flex justify-between text-sm text-content-subtitle">
        <span>Entrega</span>
        <span>{formatMoney(order.delivery_fee)}</span>
      </div>
      <div className="mt-4 flex justify-between border-t border-gold-subtle/30 pt-4 text-xl font-bold text-content-primary">
        <span>Total</span>
        <span>{formatMoney(order.total)}</span>
      </div>
    </div>
  );
}

function BusinessOrderStatusActions({
  allowedStatuses,
  updatingStatus,
  onUpdateStatus,
}: {
  allowedStatuses: OrderStatus[];
  updatingStatus: boolean;
  onUpdateStatus: (status: OrderStatus) => void;
}) {
  if (allowedStatuses.length === 0) return null;

  return (
    <div>
      <h3 className="mb-3 font-bold text-content-primary">Atualizar status</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        {allowedStatuses.map((status) => (
          <button
            key={status}
            onClick={() => onUpdateStatus(status)}
            disabled={updatingStatus}
            className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-bold disabled:opacity-60 ${
              status === "canceled"
                ? "bg-red-500 text-white"
                : "bg-gold-gradient text-brand-shadow"
            }`}
          >
            {status === "canceled" ? (
              <XCircle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            {orderStatusLabel[status]}
          </button>
        ))}
      </div>
    </div>
  );
}

function InfoPill({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-gold-subtle/30 bg-brand-base/40 p-4">
      <Icon size={18} className="mb-2 text-gold-base" />
      <p className="text-xs text-content-muted">{label}</p>
      <p className="font-bold text-content-primary">{value}</p>
    </div>
  );
}
