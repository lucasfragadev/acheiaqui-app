import { useCallback, useEffect, useMemo, useState } from "react";
import { PackageCheck, ReceiptText, ShoppingBag } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { BottomBar } from "../components/BottomBar";
import { useAuth } from "../contexts/AuthContext";
import {
  formatMoney,
  getStoredOrderLinks,
  orderStatusLabel,
  removeStoredOrderLinks,
  type StoredOrderLink,
} from "../lib/orderUtils";
import {
  getAccountOrders,
  getOrderTracking,
  orderTrackingExists,
} from "../services/clientOrderService";
import type { OrderStatus } from "../types/database";

type DisplayOrder = {
  orderId: string;
  accessToken: string | null;
  orderCode: string;
  businessName: string;
  total: number;
  status: OrderStatus;
  createdAt: string;
  source: "account" | "device";
};

const DEVICE_ORDER_SOURCE_LABEL = "Este aparelho";
const ACCOUNT_ORDER_SOURCE_LABEL = "Conta";

export function MeusPedidosPage() {
  const navigate = useNavigate();
  const { usuario, loading: authLoading, isAuthenticated } = useAuth();
  const [storedOrders, setStoredOrders] = useState<StoredOrderLink[]>(() =>
    getStoredOrderLinks(),
  );
  const [accountOrders, setAccountOrders] = useState<DisplayOrder[]>([]);
  const [isLoadingAccountOrders, setIsLoadingAccountOrders] = useState(false);
  const [reorderingOrderId, setReorderingOrderId] = useState<string | null>(
    null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAccountOrders = useCallback(async () => {
    if (!usuario?.id) {
      setAccountOrders([]);
      setLoadError(null);
      return;
    }

    setIsLoadingAccountOrders(true);
    setLoadError(null);

    let orderRows;
    try {
      orderRows = await getAccountOrders(usuario.id);
    } catch {
      setAccountOrders([]);
      setLoadError("Não foi possível carregar seus pedidos da conta.");
      setIsLoadingAccountOrders(false);
      return;
    }

    setAccountOrders(
      orderRows.map((order) => ({
        orderId: order.id,
        accessToken: order.access_token,
        orderCode: order.order_code,
        businessName: order.businessName,
        total: Number(order.total) || 0,
        status: order.status,
        createdAt: order.created_at,
        source: "account",
      })),
    );
    setIsLoadingAccountOrders(false);
  }, [usuario?.id]);

  useEffect(() => {
    setStoredOrders(getStoredOrderLinks());
  }, [isAuthenticated]);

  useEffect(() => {
    if (storedOrders.length === 0) return;

    let shouldUpdateState = true;

    async function syncStoredOrders() {
      const checkedOrders = await Promise.all(
        storedOrders.map(async (order) => ({
          orderId: order.orderId,
          exists: await orderTrackingExists(order.orderId, order.accessToken),
        })),
      );

      if (!shouldUpdateState) return;

      const missingOrderIds = checkedOrders
        .filter((order) => !order.exists)
        .map((order) => order.orderId);

      if (missingOrderIds.length === 0) return;

      removeStoredOrderLinks(missingOrderIds);
      setStoredOrders(getStoredOrderLinks());
    }

    void syncStoredOrders();

    return () => {
      shouldUpdateState = false;
    };
  }, [storedOrders]);

  useEffect(() => {
    if (authLoading) return;

    if (isAuthenticated) {
      void loadAccountOrders();
      return;
    }

    setAccountOrders([]);
    setLoadError(null);
    setIsLoadingAccountOrders(false);
  }, [authLoading, isAuthenticated, loadAccountOrders]);

  const sortedOrders = useMemo(
    () => {
      const localOrders: DisplayOrder[] = storedOrders.map((order) => ({
        ...order,
        accessToken: order.accessToken,
        source: "device",
      }));
      const ordersById = new Map<string, DisplayOrder>();

      accountOrders.forEach((order) => {
        ordersById.set(order.orderId, order);
      });

      localOrders.forEach((order) => {
        if (!ordersById.has(order.orderId)) {
          ordersById.set(order.orderId, order);
        }
      });

      return [...ordersById.values()].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    },
    [accountOrders, storedOrders],
  );

  const isLoading = authLoading || isLoadingAccountOrders;

  const handleReorder = useCallback(
    async (order: DisplayOrder) => {
      if (!order.accessToken) {
        setLoadError("Não foi possível recuperar os itens deste pedido.");
        return;
      }

      setReorderingOrderId(order.orderId);
      setLoadError(null);

      try {
        const payload = await getOrderTracking(
          order.orderId,
          order.accessToken,
        );

        if (!payload) {
          setLoadError("Não foi possível recuperar os itens deste pedido.");
          return;
        }

        if (!payload.order.business_slug || payload.items.length === 0) {
          setLoadError("Este pedido não pode ser refeito pelo cardápio.");
          return;
        }

        navigate(
          `/cardapio/${encodeURIComponent(payload.order.business_slug)}`,
          {
            state: {
              reorder: {
                orderId: payload.order.id,
                items: payload.items.map((item) => ({
                  menuItemId: item.menu_item_id,
                  itemName: item.item_name,
                  quantity: item.quantity,
                  notes: item.notes,
                  options: item.options.map((option) => ({
                    optionGroupName: option.option_group_name,
                    optionName: option.option_name,
                  })),
                })),
              },
            },
          },
        );
      } catch (error) {
        console.error("Erro ao refazer pedido:", error);
        setLoadError("Não foi possível refazer este pedido.");
      } finally {
        setReorderingOrderId(null);
      }
    },
    [navigate],
  );

  return (
    <div className="min-h-screen bg-brand-gradient pb-24 text-content-primary">
      <div
        className="sticky top-0 z-40 px-4 h-20 flex flex-col justify-center"
        style={{
          background: "linear-gradient(to bottom, #011C40 90%, transparent)",
        }}
      >
        <h1 className="text-xl font-bold text-content-primary flex items-center gap-2">
          <ReceiptText className="w-5 h-5 text-gold-base" />
          Meus pedidos
        </h1>
      </div>

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-2">
        {loadError && (
          <div className="rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-100">
            {loadError}
          </div>
        )}

        {isLoading ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center text-center">
            <ReceiptText className="mb-4 h-14 w-14 animate-pulse text-gold-base/60" />
            <h2 className="text-lg font-bold">Carregando pedidos</h2>
            <p className="mt-2 max-w-sm text-sm text-content-subtitle">
              Buscando seus pedidos salvos com seguranca.
            </p>
          </div>
        ) : sortedOrders.length === 0 ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center text-center">
            <ReceiptText className="mb-4 h-14 w-14 text-gold-base/60" />
            <h2 className="text-lg font-bold">
              {isAuthenticated
                ? "Nenhum pedido na sua conta"
                : "Nenhum pedido neste aparelho"}
            </h2>
            <p className="mt-2 max-w-sm text-sm text-content-subtitle">
              {isAuthenticated
                ? "Pedidos feitos com esta conta aparecem aqui em qualquer aparelho."
                : "Quando você fizer um pedido, ele aparece aqui para acompanhar mesmo depois de fechar o app."}
            </p>
          </div>
        ) : (
          sortedOrders.map((order) => (
            <article
              key={order.orderId}
              className="rounded-2xl border border-gold-subtle bg-brand-shadow/60 p-4 shadow-brand transition-all hover:border-gold-base hover:bg-brand-shadow"
            >
              <button
                type="button"
                onClick={() => {
                  const tokenSearch = order.accessToken
                    ? `?token=${encodeURIComponent(order.accessToken)}`
                    : "";
                  navigate(`/pedido/${order.orderId}${tokenSearch}`);
                }}
                className="w-full text-left active:scale-[0.98] transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-content-muted">
                      <span>Pedido #{order.orderCode}</span>
                      <span className="rounded-full border border-gold-subtle px-2 py-0.5 text-[11px] font-semibold text-content-subtitle">
                        {order.source === "account"
                          ? ACCOUNT_ORDER_SOURCE_LABEL
                          : DEVICE_ORDER_SOURCE_LABEL}
                      </span>
                    </div>
                    <h2 className="truncate font-bold text-content-primary">
                      {order.businessName}
                    </h2>
                  </div>
                  <PackageCheck className="h-5 w-5 shrink-0 text-gold-base" />
                </div>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="rounded-full bg-brand-base px-3 py-1 font-semibold text-content-subtitle">
                    {orderStatusLabel[order.status]}
                  </span>
                  <span className="font-bold text-gold-base">
                    {formatMoney(order.total)}
                  </span>
                </div>
              </button>
              <div className="mt-4 border-t border-gold-subtle/40 pt-3">
                <button
                  type="button"
                  onClick={() => void handleReorder(order)}
                  disabled={reorderingOrderId === order.orderId}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gold-gradient px-4 text-sm font-bold text-brand-shadow disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <ShoppingBag className="h-4 w-4" />
                  {reorderingOrderId === order.orderId
                    ? "Carregando..."
                    : "Pedir novamente"}
                </button>
              </div>
            </article>
          ))
        )}
      </main>

      <BottomBar />
    </div>
  );
}
