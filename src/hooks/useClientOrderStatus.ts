import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  getSoundForOrderStatus,
  playSound,
} from "../lib/notificationSounds";
import { orderStatusLabel, paymentStatusLabel } from "../lib/orderUtils";
import type { Order, OrderStatus, PaymentStatus } from "../types/database";

export type ClientOrderStatusNotice = {
  message: string;
  type?: "success" | "error" | "info";
};

function getOrderStatusText(status: string) {
  return status in orderStatusLabel
    ? orderStatusLabel[status as OrderStatus]
    : "Status atualizado";
}

export function useClientOrderStatus(
  orderId: string | null | undefined,
  options: {
    currentStatus?: OrderStatus;
    currentPaymentStatus?: PaymentStatus;
    /** Any change to the order (status, Pix confirmed or refused...) */
    onOrderUpdate?: () => void;
  } = {},
) {
  const [notice, setNotice] = useState<ClientOrderStatusNotice | null>(null);
  /** The order channel is connected to realtime */
  const [isLive, setIsLive] = useState(false);
  const latestStatusRef = useRef<OrderStatus | undefined>(
    options.currentStatus,
  );
  const latestPaymentStatusRef = useRef<PaymentStatus | undefined>(
    options.currentPaymentStatus,
  );
  const onOrderUpdateRef = useRef(options.onOrderUpdate);

  useEffect(() => {
    latestStatusRef.current = options.currentStatus;
  }, [options.currentStatus]);

  useEffect(() => {
    latestPaymentStatusRef.current = options.currentPaymentStatus;
  }, [options.currentPaymentStatus]);

  useEffect(() => {
    onOrderUpdateRef.current = options.onOrderUpdate;
  }, [options.onOrderUpdate]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!orderId) return;

    const channel = supabase
      .channel(`order_${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        (payload) => {
          onOrderUpdateRef.current?.();
          const nextOrder = payload.new as Partial<Order>;
          const previousOrder = payload.old as Partial<Order>;
          const nextStatus = nextOrder.status;
          const previousStatus =
            previousOrder.status || latestStatusRef.current;
          const nextPaymentStatus = nextOrder.payment_status;
          const previousPaymentStatus =
            previousOrder.payment_status || latestPaymentStatusRef.current;

          if (
            nextPaymentStatus === "rejected" &&
            previousPaymentStatus !== "rejected"
          ) {
            latestPaymentStatusRef.current = "rejected";
            if (nextStatus) {
              latestStatusRef.current = nextStatus;
            }
            void playSound("status_cancel", { volume: 1 });
            setNotice({
              type: "error",
              message: `Pagamento Pix: ${paymentStatusLabel.rejected}.`,
            });
            return;
          }

          if (nextPaymentStatus) {
            latestPaymentStatusRef.current = nextPaymentStatus;
          }

          if (!nextStatus) return;

          latestStatusRef.current = nextStatus;
          if (previousStatus && nextStatus === previousStatus) return;
          void playSound(getSoundForOrderStatus(nextStatus), { volume: 1 });
          setNotice({
            type: nextStatus === "canceled" ? "error" : "info",
            message: `Pedido atualizado: ${getOrderStatusText(nextStatus)}.`,
          });
        },
      )
      .subscribe((status) => setIsLive(status === "SUBSCRIBED"));

    return () => {
      setIsLive(false);
      supabase.removeChannel(channel);
    };
  }, [orderId]);

  return { notice, setNotice, isLive };
}
