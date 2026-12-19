import { useEffect, useMemo, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import {
  businessDashboardQueryKeys,
  getBusinessOrderItems,
  getBusinessOrderLocation,
  getBusinessOrdersPage,
  updateBusinessOrderPayment,
  updateBusinessOrderStatus,
} from "../services/businessDashboardService";
import type { OrderItemWithOptions } from "../services/businessDashboardService";
import type { Order, OrderStatus, PaymentStatus } from "../types/database";
import {
  getSoundForOrderStatus,
  playSound,
} from "../lib/notificationSounds";
import { orderStatusLabel, paymentStatusLabel } from "../lib/orderUtils";
import {
  flattenOrderPages,
  isCompleteOrderRow,
  patchOrderInPages,
  upsertOrderInPages,
  type BusinessOrdersData,
} from "../lib/businessOrdersCache";

export type { OrderItemWithOptions } from "../services/businessDashboardService";

export type BusinessOrdersNotice = {
  message: string;
  type?: "success" | "error" | "info";
};

export const nextBusinessOrderStatuses: Record<OrderStatus, OrderStatus[]> = {
  created: ["received", "canceled"],
  received: ["preparing", "canceled"],
  preparing: ["ready_for_pickup", "out_for_delivery", "canceled"],
  ready_for_pickup: ["delivered", "canceled"],
  out_for_delivery: ["delivered", "canceled"],
  delivered: [],
  canceled: [],
};

export function getBusinessOrderPaymentStatus(order: Order): PaymentStatus {
  if (order.payment_method !== "pix") return "not_required";
  return order.payment_status || (order.payment_receipt_url ? "receipt_sent" : "pending");
}

export function businessOrderNeedsPixConfirmation(order: Order) {
  return (
    order.payment_method === "pix" &&
    getBusinessOrderPaymentStatus(order) !== "confirmed"
  );
}

export function useBusinessOrders({ businessId }: { businessId: string }) {
  const { usuario } = useAuth();
  const queryClient = useQueryClient();
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [notice, setNotice] = useState<BusinessOrdersNotice | null>(null);
  const [rejectingPix, setRejectingPix] = useState(false);
  const [pixRejectionReason, setPixRejectionReason] = useState("");
  const [unreadOrderIds, setUnreadOrderIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [highlightedOrderIds, setHighlightedOrderIds] = useState<Set<string>>(
    () => new Set(),
  );
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const knownOrderStatusesRef = useRef<Map<string, OrderStatus>>(new Map());
  const knownOrderPaymentStatusesRef = useRef<Map<string, PaymentStatus>>(
    new Map(),
  );
  const knownOrdersSeededRef = useRef(false);
  const highlightTimersRef = useRef<Map<string, number>>(new Map());
  const defaultTitleRef = useRef(
    typeof document === "undefined" ? "AcheiAqui" : document.title || "AcheiAqui",
  );

  const ordersQuery = useInfiniteQuery({
    queryKey: businessDashboardQueryKeys.orders(businessId),
    queryFn: ({ pageParam }) =>
      getBusinessOrdersPage({ businessId, pageParam }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
  const businessQuery = useQuery({
    queryKey: businessDashboardQueryKeys.businessLocation(businessId),
    queryFn: () => getBusinessOrderLocation(businessId),
  });

  const orders = useMemo(() => flattenOrderPages(ordersQuery.data), [ordersQuery.data]);
  const selectedOrder =
    orders.find((order) => order.id === selectedOrderId) || null;
  const selectedOrderItemsQuery = useQuery({
    queryKey: selectedOrderId
      ? businessDashboardQueryKeys.orderItems(selectedOrderId)
      : businessDashboardQueryKeys.orderItems("none"),
    queryFn: () =>
      selectedOrderId ? getBusinessOrderItems(selectedOrderId) : Promise.resolve([]),
    enabled: Boolean(selectedOrderId),
  });

  useEffect(() => {
    if (!ordersQuery.isSuccess || knownOrdersSeededRef.current) return;
    orders.forEach((order) => {
      knownOrderIdsRef.current.add(order.id);
      knownOrderStatusesRef.current.set(order.id, order.status);
      knownOrderPaymentStatusesRef.current.set(order.id, order.payment_status);
    });
    knownOrdersSeededRef.current = true;
  }, [orders, ordersQuery.isSuccess]);

  useEffect(() => {
    if (!selectedOrderId) return;
    if (!ordersQuery.isSuccess) return;
    if (orders.some((order) => order.id === selectedOrderId)) return;
    setSelectedOrderId(null);
  }, [orders, ordersQuery.isSuccess, selectedOrderId]);

  useEffect(() => {
    const defaultTitle = defaultTitleRef.current;
    const unreadCount = unreadOrderIds.size;
    document.title =
      unreadCount > 0
        ? `(${unreadCount}) Novo pedido — AcheiAqui`
        : defaultTitle;

    return () => {
      document.title = defaultTitle;
    };
  }, [unreadOrderIds.size]);

  useEffect(() => {
    const timers = highlightTimersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    const markOrderAsNew = (order: Partial<Order>) => {
      const newOrderId = order.id;
      if (!newOrderId) return;

      knownOrderIdsRef.current.add(newOrderId);
      if (order.status) {
        knownOrderStatusesRef.current.set(newOrderId, order.status);
      }
      if (order.payment_status) {
        knownOrderPaymentStatusesRef.current.set(
          newOrderId,
          order.payment_status,
        );
      }
      setUnreadOrderIds((current) => {
        const next = new Set(current);
        next.add(newOrderId);
        return next;
      });
      setHighlightedOrderIds((current) => {
        const next = new Set(current);
        next.add(newOrderId);
        return next;
      });

      const existingTimer = highlightTimersRef.current.get(newOrderId);
      if (existingTimer) window.clearTimeout(existingTimer);

      const timer = window.setTimeout(() => {
        setHighlightedOrderIds((current) => {
          if (!current.has(newOrderId)) return current;
          const next = new Set(current);
          next.delete(newOrderId);
          return next;
        });
        highlightTimersRef.current.delete(newOrderId);
      }, 5000);
      highlightTimersRef.current.set(newOrderId, timer);

      void playSound("new_order");
      setNotice({
        type: "info",
        message: order.order_code
          ? `Novo pedido #${order.order_code}.`
          : "Novo pedido recebido.",
      });
    };

    let connectedBefore = false;
    const channel = supabase
      .channel(`business-orders-${businessId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `business_id=eq.${businessId}`,
        },
        (payload) => {
          const nextOrder = payload.new as Partial<Order>;
          const previousOrder = payload.old as Partial<Order>;
          const orderId = nextOrder.id || previousOrder.id;
          const previousStatus =
            previousOrder.status ||
            (orderId ? knownOrderStatusesRef.current.get(orderId) : undefined);
          const previousPaymentStatus =
            previousOrder.payment_status ||
            (orderId
              ? knownOrderPaymentStatusesRef.current.get(orderId)
              : undefined);

          if (payload.eventType === "INSERT" && orderId) {
            if (!knownOrderIdsRef.current.has(orderId)) {
              markOrderAsNew({ ...nextOrder, id: orderId });
            } else if (nextOrder.status) {
              knownOrderStatusesRef.current.set(orderId, nextOrder.status);
            }
            if (nextOrder.payment_status) {
              knownOrderPaymentStatusesRef.current.set(
                orderId,
                nextOrder.payment_status,
              );
            }
          } else if (orderId && !knownOrderIdsRef.current.has(orderId)) {
            markOrderAsNew({ ...nextOrder, id: orderId });
          } else if (
            orderId &&
            payload.eventType === "UPDATE" &&
            nextOrder.status &&
            previousStatus &&
            nextOrder.status !== previousStatus
          ) {
            knownOrderIdsRef.current.add(orderId);
            knownOrderStatusesRef.current.set(orderId, nextOrder.status);
            void playSound(getSoundForOrderStatus(nextOrder.status));
            setNotice({
              type: nextOrder.status === "canceled" ? "error" : "info",
              message: `Pedido #${nextOrder.order_code || orderId} atualizado: ${
                orderStatusLabel[nextOrder.status]
              }.`,
            });
          } else if (
            orderId &&
            payload.eventType === "UPDATE" &&
            nextOrder.payment_status === "rejected" &&
            previousPaymentStatus !== "rejected"
          ) {
            knownOrderPaymentStatusesRef.current.set(orderId, "rejected");
            void playSound("status_cancel");
            setNotice({
              type: "error",
              message: `Pedido #${nextOrder.order_code || orderId}: ${
                paymentStatusLabel.rejected
              }.`,
            });
          } else if (orderId && nextOrder.status) {
            knownOrderStatusesRef.current.set(orderId, nextOrder.status);
          }
          if (orderId && nextOrder.payment_status) {
            knownOrderPaymentStatusesRef.current.set(
              orderId,
              nextOrder.payment_status,
            );
          }

          // The event already carries the order: apply it to the list instead of downloading everything again
          const ordersKey = businessDashboardQueryKeys.orders(businessId);
          // (deletes do not arrive: realtime does not deliver DELETE on a filtered channel)
          if (!payload.errors?.length && isCompleteOrderRow(nextOrder)) {
            queryClient.setQueryData<BusinessOrdersData>(ordersKey, (data) =>
              upsertOrderInPages(data, nextOrder),
            );
          } else {
            // Event without the whole row (too large for realtime): download the list
            queryClient.invalidateQueries({ queryKey: ordersKey });
          }
          queryClient.invalidateQueries({
            queryKey: businessDashboardQueryKeys.summary(businessId),
          });
        },
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        // Reconnected: events may have been lost while offline, so download the list once
        if (connectedBefore) {
          queryClient.invalidateQueries({
            queryKey: businessDashboardQueryKeys.orders(businessId),
          });
        }
        connectedBefore = true;
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [businessId, queryClient]);

  const activeOrders = useMemo(
    () =>
      orders.filter(
        (order) => order.status !== "delivered" && order.status !== "canceled",
      ),
    [orders],
  );

  const completedOrders = useMemo(
    () =>
      orders.filter(
        (order) => order.status === "delivered" || order.status === "canceled",
      ),
    [orders],
  );

  // The merchant's action already knows what changed: apply it to the list right away (the
  // realtime event arrives next with the full row). The items do not change.
  const applyOrderChanges = (orderId: string, changes: Partial<Order>) => {
    queryClient.setQueryData<BusinessOrdersData>(
      businessDashboardQueryKeys.orders(businessId),
      (data) => patchOrderInPages(data, orderId, changes),
    );
    queryClient.invalidateQueries({
      queryKey: businessDashboardQueryKeys.summary(businessId),
    });
  };

  const statusMutation = useMutation({
    mutationFn: ({
      orderId,
      status,
      cancellationReason,
    }: {
      orderId: string;
      status: OrderStatus;
      cancellationReason?: string | null;
    }) => updateBusinessOrderStatus({ orderId, status, cancellationReason }),
    onSuccess: (updates, variables) => {
      applyOrderChanges(variables.orderId, updates);
    },
  });

  const paymentMutation = useMutation({
    mutationFn: ({
      order,
      paymentStatus,
      rejectionReason,
    }: {
      order: Order;
      paymentStatus: "confirmed" | "rejected";
      rejectionReason: string | null;
    }) =>
      updateBusinessOrderPayment({
        order,
        paymentStatus,
        reviewedBy: usuario?.id || null,
        rejectionReason,
      }),
    onSuccess: (updates, variables) => {
      applyOrderChanges(variables.order.id, updates);
    },
  });

  const updateStatus = async (
    status: OrderStatus,
    cancellationReason?: string | null,
  ) => {
    if (!selectedOrder) return;
    if (businessOrderNeedsPixConfirmation(selectedOrder) && status !== "canceled") {
      setNotice({
        type: "info",
        message: "Confirme ou recuse o pagamento Pix antes de avancar o pedido.",
      });
      return;
    }

    try {
      await statusMutation.mutateAsync({
        orderId: selectedOrder.id,
        status,
        cancellationReason,
      });
      setNotice({ type: "success", message: "Status do pedido atualizado." });
    } catch (error) {
      console.error("Erro ao atualizar pedido:", error);
      setNotice({ type: "error", message: "Não foi possível atualizar o pedido." });
    }
  };

  const updatePaymentStatus = async (paymentStatus: "confirmed" | "rejected") => {
    if (!selectedOrder) return;

    const rejectionReason =
      paymentStatus === "rejected" ? pixRejectionReason.trim() || null : null;

    try {
      await paymentMutation.mutateAsync({
        order: selectedOrder,
        paymentStatus,
        rejectionReason,
      });
      setNotice({
        type: "success",
        message:
          paymentStatus === "confirmed"
            ? "Pagamento Pix confirmado."
            : "Pagamento Pix recusado.",
      });
      setRejectingPix(false);
      setPixRejectionReason("");
    } catch (error) {
      console.error("Erro ao atualizar pagamento:", error);
      setNotice({
        type: "error",
        message: "Não foi possível atualizar o pagamento.",
      });
    }
  };

  const setSelectedOrder = (order: Order) => {
    setSelectedOrderId(order.id);
    setUnreadOrderIds((current) => {
      if (!current.has(order.id)) return current;
      const next = new Set(current);
      next.delete(order.id);
      return next;
    });
    setHighlightedOrderIds((current) => {
      if (!current.has(order.id)) return current;
      const next = new Set(current);
      next.delete(order.id);
      return next;
    });
  };

  return {
    orders,
    activeOrders,
    completedOrders,
    selectedOrder,
    setSelectedOrder,
    unreadOrderCount: unreadOrderIds.size,
    unreadOrderIds,
    highlightedOrderIds,
    items: selectedOrderItemsQuery.data || ([] as OrderItemWithOptions[]),
    business: businessQuery.data || null,
    loading: ordersQuery.isLoading || businessQuery.isLoading,
    detailLoading: selectedOrderItemsQuery.isFetching,
    updatingStatus: statusMutation.isPending,
    updatingPayment: paymentMutation.isPending,
    error: ordersQuery.error || businessQuery.error || selectedOrderItemsQuery.error,
    notice,
    setNotice,
    rejectingPix,
    setRejectingPix,
    pixRejectionReason,
    setPixRejectionReason,
    fetchOrders: ordersQuery.refetch,
    loadMoreOrders: ordersQuery.fetchNextPage,
    hasMoreOrders: ordersQuery.hasNextPage,
    loadingMoreOrders: ordersQuery.isFetchingNextPage,
    updateStatus,
    updatePaymentStatus,
  };
}
