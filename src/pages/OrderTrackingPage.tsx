import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  PackageCheck,
  Star,
  Upload,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { NotificationSoundButton } from "../components/NotificationSoundButton";
import { PanelNotice } from "../components/PanelNotice";
import { useClientOrderStatus } from "../hooks/useClientOrderStatus";
import { usePaymentReceiptUrl } from "../hooks/usePaymentReceiptUrl";
import { validateReceiptFile } from "../lib/paymentReceipt";
import {
  attachPaymentReceipt,
  getOrderTracking,
} from "../services/clientOrderService";
import {
  formatMoney,
  fulfillmentTypeLabel,
  updateStoredOrderStatus,
  orderStatusLabel,
  orderStatusSteps,
  paymentStatusLabel,
  paymentMethodLabel,
  pickupStatusSteps,
  trackingRefreshMs,
} from "../lib/orderUtils";
import { buildWhatsappPhoneUrl } from "../lib/safeUrls";
import type { TrackingOrder, TrackingPayload } from "../services/rpcContracts";
import type { PaymentStatus } from "../types/database";

type TrackingStep = {
  key: string;
  title: string;
  subtitle: string;
  done: boolean;
  active?: boolean;
  danger?: boolean;
};

function getPaymentStatus(order: TrackingOrder): PaymentStatus {
  if (order.payment_method !== "pix") return "not_required";
  return order.payment_status || (order.payment_receipt_url ? "receipt_sent" : "pending");
}

function getCurrentStatusTitle(order: TrackingOrder) {
  if (order.status === "canceled") return orderStatusLabel.canceled;
  if (order.payment_method === "pix" && getPaymentStatus(order) !== "confirmed") {
    return paymentStatusLabel[getPaymentStatus(order)];
  }
  return orderStatusLabel[order.status];
}

function getCurrentStatusDescription(order: TrackingOrder) {
  if (order.status === "canceled") {
    return order.cancellation_reason
      ? `Pedido cancelado pelo comércio: ${order.cancellation_reason}`
      : "Pedido cancelado pelo comércio.";
  }

  if (order.payment_method !== "pix") {
    return "Atualiza automaticamente enquanto esta tela estiver aberta.";
  }

  const paymentStatus = getPaymentStatus(order);
  if (paymentStatus === "pending") {
    return "Pague pelo Pix e envie o comprovante para o comércio conferir.";
  }
  if (paymentStatus === "receipt_sent") {
    return "Comprovante recebido. O comércio ainda precisa confirmar o pagamento.";
  }
  if (paymentStatus === "rejected") {
    return order.payment_rejection_reason
      ? `Pagamento recusado: ${order.payment_rejection_reason}`
      : "Pagamento recusado. Fale com o comércio para corrigir o pagamento.";
  }
  return "Pagamento confirmado. O pedido segue o fluxo normal.";
}

function buildTrackingSteps(order: TrackingOrder): TrackingStep[] {
  if (order.status === "canceled") {
    return [
      {
        key: "created",
        title: orderStatusLabel.created,
        subtitle: "Etapa registrada",
        done: true,
      },
      {
        key: "canceled",
        title: orderStatusLabel.canceled,
        subtitle: "Pedido cancelado",
        done: true,
        danger: true,
      },
    ];
  }

  const orderSteps =
    order.fulfillment_type === "pickup" ? pickupStatusSteps : orderStatusSteps;
  const currentIndex = orderSteps.indexOf(order.status);

  if (order.payment_method !== "pix") {
    return orderSteps.map((status, index) => ({
      key: status,
      title: orderStatusLabel[status],
      subtitle: index <= currentIndex ? "Etapa registrada" : "Aguardando",
      done: index <= currentIndex,
      active: index === currentIndex,
    }));
  }

  const paymentStatus = getPaymentStatus(order);
  const paymentConfirmed = paymentStatus === "confirmed";
  const paymentDone = paymentStatus === "receipt_sent" || paymentConfirmed;
  const receiptStepTitle =
    paymentStatus === "pending"
      ? paymentStatusLabel.pending
      : paymentStatus === "rejected"
        ? paymentStatusLabel.rejected
        : paymentStatusLabel.receipt_sent;

  return [
    {
      key: "created",
      title: orderStatusLabel.created,
      subtitle: "Etapa registrada",
      done: true,
    },
    {
      key: "payment",
      title: receiptStepTitle,
      subtitle:
        paymentStatus === "pending"
          ? "Aguardando envio do comprovante"
          : paymentStatus === "rejected"
            ? "Conferencia recusada"
            : paymentConfirmed
              ? "Conferencia aprovada"
              : "Aguardando conferência",
      done: paymentDone,
      active: !paymentConfirmed,
      danger: paymentStatus === "rejected",
    },
    {
      key: "payment-confirmed",
      title: paymentStatusLabel.confirmed,
      subtitle: paymentConfirmed ? "Etapa registrada" : "Aguardando",
      done: paymentConfirmed,
    },
    ...orderSteps.slice(1).map((status, index) => {
      const realIndex = index + 1;
      const done = paymentConfirmed && realIndex <= currentIndex;
      return {
        key: status,
        title: orderStatusLabel[status],
        subtitle: done ? "Etapa registrada" : "Aguardando",
        done,
        active: paymentConfirmed && realIndex === currentIndex,
      };
    }),
  ];
}

export function OrderTrackingPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { usuario, isAuthenticated, loading: authLoading } = useAuth();
  const token = searchParams.get("token") || "";
  const locationState = location.state as
    | { receiptAttachFailed?: boolean }
    | null;

  const [payload, setPayload] = useState<TrackingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptNotice, setReceiptNotice] = useState<string | null>(
    locationState?.receiptAttachFailed
      ? "Pedido enviado, mas não conseguimos anexar o comprovante automaticamente. Envie o comprovante novamente por aqui."
      : null,
  );
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  const fetchOrder = useCallback(async () => {
    if (!orderId || !token) {
      setError("Link do pedido inválido.");
      setLoading(false);
      return;
    }

    try {
      const trackingPayload = await getOrderTracking(orderId, token);
      if (!trackingPayload) {
        setError("Pedido não encontrado.");
        return;
      }

      setPayload(trackingPayload);
      updateStoredOrderStatus(
        trackingPayload.order.id,
        trackingPayload.order.status,
      );
      setError(null);
    } catch (parseError) {
      console.error("Erro ao validar acompanhamento do pedido:", parseError);
      setError("Não foi possível carregar os dados deste pedido.");
    } finally {
      setLoading(false);
    }
  }, [orderId, token]);

  const {
    notice: statusNotice,
    setNotice: setStatusNotice,
    isLive,
  } = useClientOrderStatus(orderId, {
    currentStatus: payload?.order.status,
    currentPaymentStatus: payload ? getPaymentStatus(payload.order) : undefined,
    onOrderUpdate: () => {
      void fetchOrder();
    },
  });

  // Realtime only delivers the order to the logged-in owner (access rule of orders)
  const receivesRealtime =
    isLive && Boolean(usuario?.id) && payload?.order.customer_id === usuario?.id;
  const refreshMs = trackingRefreshMs(payload?.order.status, receivesRealtime);

  // Loads on open and when returning to the tab (the phone may have lost events)
  useEffect(() => {
    void fetchOrder();
    const onVisible = () => {
      if (document.visibilityState === "visible") void fetchOrder();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [fetchOrder]);

  // Periodic check: a fallback for realtime, stopped on a finished order and on a hidden tab
  useEffect(() => {
    if (refreshMs === null) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void fetchOrder();
    }, refreshMs);
    return () => window.clearInterval(timer);
  }, [fetchOrder, refreshMs]);

  const steps = useMemo(
    () => (payload ? buildTrackingSteps(payload.order) : []),
    [payload],
  );

  const canAttachReceipt =
    payload?.order.payment_method === "pix" &&
    payload.order.status !== "canceled" &&
    (getPaymentStatus(payload.order) === "pending" ||
      getPaymentStatus(payload.order) === "rejected");
  const safePaymentReceiptUrl = usePaymentReceiptUrl(
    payload?.order.payment_receipt_url,
  );
  const canceledAfterConfirmedPix =
    payload?.order.status === "canceled" &&
    payload.order.payment_method === "pix" &&
    getPaymentStatus(payload.order) === "confirmed";
  const businessWhatsappUrl =
    canceledAfterConfirmedPix && payload
      ? buildWhatsappPhoneUrl(
          payload.order.business_whatsapp || payload.order.business_phone,
          `Olá, ${payload.order.business_name}. Meu pedido #${payload.order.order_code} foi cancelado após pagamento via Pix. Pode me ajudar com o reembolso ou ajuste?`,
        )
      : null;

  const handleReceiptUpload = async () => {
    if (!payload || !receiptFile || !orderId || !token) return;

    const validation = validateReceiptFile(receiptFile);
    if (validation) {
      setReceiptNotice(validation);
      return;
    }

    if (authLoading) {
      setReceiptNotice("Aguarde a validação do login.");
      return;
    }

    if (!isAuthenticated) {
      setReceiptNotice("Entre na mesma conta usada no pedido para anexar o comprovante.");
      return;
    }

    if (!usuario?.id) {
      setReceiptNotice("Entre na mesma conta usada no pedido para anexar o comprovante.");
      return;
    }

    try {
      setUploadingReceipt(true);
      setReceiptNotice(null);

      await attachPaymentReceipt({
        file: receiptFile,
        userId: usuario.id,
        orderId: payload.order.id,
        accessToken: token,
      });

      setReceiptFile(null);
      setReceiptNotice("Comprovante enviado. Aguarde a conferência do comércio.");
      await fetchOrder();
    } catch (uploadError) {
      console.error("Erro ao anexar comprovante:", uploadError);
      setReceiptNotice("Não foi possível anexar o comprovante. Tente novamente.");
    } finally {
      setUploadingReceipt(false);
    }
  };

  const goToLoginForReceipt = () => {
    const redirect = `${window.location.pathname}${window.location.search}`;
    navigate(`/login?redirect=${encodeURIComponent(redirect)}`);
  };

  const goToBusinessReview = () => {
    if (!payload?.order.business_slug) return;
    navigate(`/comercio/${payload.order.business_slug}?avaliar=1`);
  };

  if (loading) {
    return (
      <div className="menu-flow min-h-screen bg-brand-gradient flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="menu-flow min-h-screen bg-brand-gradient px-5 py-10 text-center">
        <p className="font-semibold text-gray-900">{error}</p>
        <button
          onClick={() => navigate("/")}
          className="mt-5 rounded-full bg-green-500 px-5 py-3 font-semibold text-white"
        >
          Voltar
        </button>
      </div>
    );
  }

  return (
    <div className="menu-flow min-h-screen bg-brand-gradient pb-10 text-content-primary">
      <PanelNotice notice={statusNotice} onClose={() => setStatusNotice(null)} />
      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-gray-100 bg-white px-4">
        <button
          onClick={() => navigate("/meus-pedidos")}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="font-extrabold">Pedido #{payload.order.order_code}</h1>
          <p className="text-xs text-gray-500">{payload.order.business_name}</p>
        </div>
      </header>

      <main className="space-y-5 p-4">
        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-600">
              <PackageCheck size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-500">Status atual</p>
              <h2 className="text-xl font-extrabold">
                {getCurrentStatusTitle(payload.order)}
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                {getCurrentStatusDescription(payload.order)}
              </p>
              <NotificationSoundButton className="mt-4" activationVolume={1} />
            </div>
          </div>
        </section>

        {payload.order.status === "canceled" && (
          <section className="order-cancel-card rounded-3xl p-5">
            <div className="flex items-start gap-3">
              <div className="order-cancel-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                <AlertCircle size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-extrabold">
                  Pedido cancelado
                </h2>
                <p className="mt-1 text-sm leading-relaxed">
                  {payload.order.cancellation_reason ||
                    "O comércio cancelou este pedido."}
                </p>
                {businessWhatsappUrl && (
                  <a
                    href={businessWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="order-cancel-whatsapp mt-4 inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-bold transition-colors"
                  >
                    Falar com o comércio no WhatsApp
                  </a>
                )}
              </div>
            </div>
          </section>
        )}

        {payload.order.status === "delivered" && payload.order.business_slug && (
          <section className="rounded-3xl border border-gold-subtle bg-brand-shadow/70 p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold-base/20 text-gold-base">
                <Star size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-extrabold text-content-primary">
                  Como foi sua experiência?
                </h2>
                <p className="mt-1 text-sm text-content-subtitle">
                  Sua avaliação ajuda outras pessoas e melhora o atendimento.
                </p>
                <button
                  type="button"
                  onClick={goToBusinessReview}
                  className="mt-4 w-full rounded-2xl bg-gold-gradient px-4 py-3 font-bold text-brand-shadow"
                >
                  Avaliar comércio
                </button>
              </div>
            </div>
          </section>
        )}

        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-extrabold">Acompanhamento</h2>
          <div className="space-y-4">
            {steps.map((step) => {
              return (
                <div key={step.key} className="flex gap-3">
                  <div
                    className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-full ${
                      step.danger
                        ? "bg-red-500 text-white"
                        : step.done
                          ? "bg-green-500 text-white"
                          : step.active
                            ? "bg-gold-base text-brand-shadow"
                            : "bg-gray-100 text-gray-400"
                    }`}
                  >
                    {step.danger ? (
                      <AlertCircle size={18} />
                    ) : step.done ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <Clock size={16} />
                    )}
                  </div>
                  <div>
                    <p className="font-bold">{step.title}</p>
                    <p className="text-xs text-gray-500">{step.subtitle}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-extrabold">Resumo</h2>
          <div className="space-y-4">
            {payload.items.map((item) => (
              <div key={item.id} className="border-b border-gray-100 pb-3 last:border-0">
                <div className="flex justify-between gap-3">
                  <p className="font-bold">
                    {item.quantity}x {item.item_name}
                  </p>
                  <p className="font-bold">{formatMoney(item.total)}</p>
                </div>
                {item.options.map((option) => (
                  <p
                    key={`${item.id}-${option.option_group_name}-${option.option_name}`}
                    className="text-xs text-gray-500"
                  >
                    {option.option_group_name}: {option.option_name}
                  </p>
                ))}
                {item.notes && (
                  <p className="mt-1 text-xs text-gray-500">Obs: {item.notes}</p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-2 border-t border-gray-100 pt-4 text-sm">
            <div className="flex justify-between text-gray-500">
              <span>Subtotal</span>
              <span>{formatMoney(payload.order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-500">
              <span>Taxa de entrega</span>
              <span>
                {payload.order.fulfillment_type === "pickup"
                  ? "Retirada no local"
                  : formatMoney(payload.order.delivery_fee)}
              </span>
            </div>
            <div className="flex justify-between text-xl font-extrabold">
              <span>Total</span>
              <span>{formatMoney(payload.order.total)}</span>
            </div>
          </div>
        </section>

        <section className="rounded-3xl bg-white p-5 text-sm shadow-sm">
          <h2 className="mb-3 font-extrabold">Dados do pedido</h2>
          <p>{payload.order.customer_name}</p>
          <p>{payload.order.customer_phone}</p>
          <p className="mt-3">
            {fulfillmentTypeLabel[payload.order.fulfillment_type]} -{" "}
            {paymentMethodLabel[payload.order.payment_method]}
          </p>
          {payload.order.payment_method === "pix" && (
            <div className="mt-3 rounded-2xl border border-gray-100 p-3">
              <p className="font-bold">
                Pix - {paymentStatusLabel[getPaymentStatus(payload.order)]}
              </p>
              <p className="mt-1 text-gray-600">
                {getCurrentStatusDescription(payload.order)}
              </p>
              {canAttachReceipt && (
                <div className="mt-4 space-y-3">
                  {authLoading ? (
                    <div className="rounded-2xl border border-gold-subtle bg-brand-shadow/40 p-4 text-content-subtitle">
                      Verificando login...
                    </div>
                  ) : !isAuthenticated ? (
                    <div className="rounded-2xl border border-gold-subtle bg-brand-shadow/50 p-4">
                      <p className="font-bold text-content-primary">
                        Entre para enviar o comprovante
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-content-subtitle">
                        Use a mesma conta usada para fazer o pedido. O
                        acompanhamento continua disponível por este link.
                      </p>
                      <button
                        type="button"
                        onClick={goToLoginForReceipt}
                        className="mt-3 w-full rounded-2xl bg-gold-gradient px-4 py-3 font-bold text-brand-shadow"
                      >
                        Entrar e enviar comprovante
                      </button>
                    </div>
                  ) : (
                    <>
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-gold-base/70 bg-gold-base/10 px-4 py-3 font-bold text-gold-base">
                        <Upload size={18} />
                        {receiptFile ? "Trocar comprovante" : "Anexar comprovante"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (!file) return;

                            const validation = validateReceiptFile(file);
                            if (validation) {
                              setReceiptNotice(validation);
                              return;
                            }

                            setReceiptFile(file);
                            setReceiptNotice(null);
                          }}
                        />
                      </label>

                      {receiptFile && (
                        <div className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 px-3 py-2 text-xs text-slate-800">
                          <span className="truncate font-medium">
                            {receiptFile.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setReceiptFile(null)}
                            className="shrink-0 rounded-full p-1 text-slate-500"
                            aria-label="Remover comprovante selecionado"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      )}

                      {receiptNotice && (
                        <p className="rounded-xl bg-gray-50 px-3 py-2 text-xs font-semibold text-slate-800">
                          {receiptNotice}
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={handleReceiptUpload}
                        disabled={!receiptFile || uploadingReceipt}
                        className="w-full rounded-2xl bg-gold-gradient px-4 py-3 font-bold text-brand-shadow disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {uploadingReceipt ? "Enviando..." : "Enviar comprovante"}
                      </button>
                    </>
                  )}
                </div>
              )}
              {safePaymentReceiptUrl &&
                getPaymentStatus(payload.order) !== "pending" && (
                  <a
                    href={safePaymentReceiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex rounded-xl bg-gold-gradient px-3 py-2 text-xs font-bold text-brand-shadow"
                  >
                    Ver comprovante enviado
                  </a>
                )}
            </div>
          )}
          {payload.order.delivery_address && (
            <p className="mt-2 text-gray-600">
              {payload.order.delivery_address}
              {payload.order.delivery_neighborhood
                ? `, ${payload.order.delivery_neighborhood}`
                : ""}
            </p>
          )}
          {payload.order.delivery_latitude != null &&
          payload.order.delivery_longitude != null ? (
            <a
              href={buildGoogleMapsRouteUrl(
                payload.order.business_latitude != null &&
                  payload.order.business_longitude != null
                  ? {
                      lat: payload.order.business_latitude,
                      lng: payload.order.business_longitude,
                    }
                  : null,
                {
                  lat: payload.order.delivery_latitude,
                  lng: payload.order.delivery_longitude,
                },
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex rounded-xl bg-gold-gradient px-3 py-2 text-sm font-bold text-brand-shadow"
            >
              Ver ponto no mapa
            </a>
          ) : null}
        </section>
      </main>
    </div>
  );
}

function buildGoogleMapsRouteUrl(
  origin: { lat: number; lng: number } | null,
  destination: { lat: number; lng: number },
) {
  const destinationText = `${destination.lat},${destination.lng}`;

  if (!origin) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destinationText)}`;
  }

  const originText = `${origin.lat},${origin.lng}`;
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originText)}&destination=${encodeURIComponent(destinationText)}&travelmode=driving`;
}
