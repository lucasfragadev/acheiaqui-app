import { useRef, useState } from "react";
import { Bell, PackageCheck, RefreshCw } from "lucide-react";
import { useBusinessOrders } from "../hooks/useBusinessOrders";
import { getDashboardErrorMessage } from "../services/businessDashboardService";
import { NotificationSoundButton } from "./NotificationSoundButton";
import { PanelActionDialog } from "./PanelActionDialog";
import { PanelErrorState } from "./PanelErrorState";
import { PanelNotice } from "./PanelNotice";
import { BusinessOrderDetail } from "./business-orders/BusinessOrderDetail";
import { BusinessOrderList } from "./business-orders/BusinessOrderList";
import type { Order } from "../types/database";

export function BusinessOrdersPanel({ businessId }: { businessId: string }) {
  const {
    activeOrders,
    completedOrders,
    selectedOrder,
    setSelectedOrder,
    unreadOrderCount,
    highlightedOrderIds,
    items,
    business,
    loading,
    error,
    detailLoading,
    updatingStatus,
    updatingPayment,
    notice,
    setNotice,
    rejectingPix,
    setRejectingPix,
    pixRejectionReason,
    setPixRejectionReason,
    fetchOrders,
    loadMoreOrders,
    hasMoreOrders,
    loadingMoreOrders,
    updateStatus,
    updatePaymentStatus,
  } = useBusinessOrders({ businessId });
  const [cancelingOrder, setCancelingOrder] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");
  const orderDetailRef = useRef<HTMLElement | null>(null);

  const handleSelectOrder = (order: Order) => {
    setSelectedOrder(order);

    if (!window.matchMedia("(max-width: 1023px)").matches) return;

    window.setTimeout(() => {
      orderDetailRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gold-base border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <PanelErrorState
        title="Não foi possível carregar os pedidos"
        message={getDashboardErrorMessage(
          error,
          "Os pedidos não foram carregados. Verifique sua conexao e tente novamente.",
        )}
        onRetry={() => void fetchOrders()}
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.35fr)]">
      <PanelNotice notice={notice} onClose={() => setNotice(null)} />
      <PanelActionDialog
        open={rejectingPix}
        title="Recusar Pix"
        description="Informe o motivo se quiser orientar o cliente. O motivo aparece no acompanhamento do pedido."
        confirmLabel="Recusar Pix"
        inputLabel="Motivo da recusa"
        inputPlaceholder="Ex: valor divergente, comprovante ilegível..."
        inputValue={pixRejectionReason}
        onInputChange={setPixRejectionReason}
        onCancel={() => {
          setRejectingPix(false);
          setPixRejectionReason("");
        }}
        onConfirm={() => updatePaymentStatus("rejected")}
        confirming={updatingPayment}
      />
      <PanelActionDialog
        open={cancelingOrder}
        title="Cancelar pedido"
        description="Informe o motivo do cancelamento. O cliente verá essa justificativa no acompanhamento do pedido."
        confirmLabel="Cancelar pedido"
        inputLabel="Motivo do cancelamento"
        inputPlaceholder="Ex: item indisponível, loja fechou, endereço fora da área..."
        inputValue={cancellationReason}
        onInputChange={setCancellationReason}
        onCancel={() => {
          setCancelingOrder(false);
          setCancellationReason("");
        }}
        onConfirm={async () => {
          const reason = cancellationReason.trim();
          if (!reason) {
            setNotice({
              type: "error",
              message: "Informe o motivo para cancelar o pedido.",
            });
            return;
          }

          await updateStatus("canceled", reason);
          setCancelingOrder(false);
          setCancellationReason("");
        }}
        confirming={updatingStatus}
      />

      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-content-primary">Pedidos</h2>
              {unreadOrderCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-status-open/40 bg-status-open/15 px-2 py-0.5 text-xs font-bold text-status-open">
                  <Bell size={12} />
                  {unreadOrderCount}
                </span>
              )}
            </div>
            <p className="text-sm text-content-subtitle">
              {activeOrders.length} em andamento
            </p>
          </div>
          <div className="flex items-center gap-2">
            <NotificationSoundButton className="hidden sm:inline-flex" />
            <button
              onClick={() => void fetchOrders()}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold-subtle text-gold-base"
              aria-label="Atualizar pedidos"
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>

        <NotificationSoundButton className="w-full sm:hidden" />

        <BusinessOrderList
          title="Agora"
          orders={activeOrders}
          selectedId={selectedOrder?.id}
          highlightedIds={highlightedOrderIds}
          onSelect={handleSelectOrder}
        />

        <BusinessOrderList
          title="Finalizados"
          orders={completedOrders}
          selectedId={selectedOrder?.id}
          highlightedIds={highlightedOrderIds}
          onSelect={handleSelectOrder}
        />

        {hasMoreOrders && (
          <button
            type="button"
            onClick={() => void loadMoreOrders()}
            disabled={loadingMoreOrders}
            className="w-full rounded-xl border border-gold-subtle px-4 py-3 text-sm font-semibold text-gold-base transition hover:border-gold-base disabled:opacity-60"
          >
            {loadingMoreOrders ? "Carregando..." : "Carregar mais pedidos"}
          </button>
        )}
      </section>

      <section
        ref={orderDetailRef}
        className="min-h-[480px] scroll-mt-20 rounded-xl border border-gold-subtle bg-brand-shadow/60 p-5 lg:scroll-mt-6"
      >
        {!selectedOrder ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <PackageCheck className="mb-4 h-14 w-14 text-gold-base/50" />
            <h3 className="font-bold text-content-primary">
              Selecione um pedido
            </h3>
            <p className="mt-2 max-w-sm text-sm text-content-subtitle">
              Novos pedidos aparecem aqui em tempo real enquanto o painel estiver
              aberto.
            </p>
          </div>
        ) : (
          <BusinessOrderDetail
            order={selectedOrder}
            items={items}
            businessLocation={
              business?.latitude != null && business.longitude != null
                ? { lat: business.latitude, lng: business.longitude }
                : null
            }
            detailLoading={detailLoading}
            updatingStatus={updatingStatus}
            updatingPayment={updatingPayment}
            onUpdateStatus={(status) => {
              if (status === "canceled") {
                setCancellationReason("");
                setCancelingOrder(true);
                return;
              }

              void updateStatus(status);
            }}
            onUpdatePaymentStatus={updatePaymentStatus}
            onRejectPayment={() => setRejectingPix(true)}
          />
        )}
      </section>
    </div>
  );
}
