import { useMemo, useState } from "react";
import {
  Banknote,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  DollarSign,
  ListChecks,
  MenuSquare,
  MessageCircle,
  Power,
  QrCode,
  ReceiptText,
  Settings,
  ShoppingBag,
  Store,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { PanelNotice } from "./PanelNotice";
import type { PanelNoticeState } from "./PanelNotice";
import {
  formatMoney,
  orderStatusLabel,
  paymentMethodLabel,
} from "../lib/orderUtils";
import {
  businessSummaryPresetOptions,
  getBusinessSummaryPeriod,
  getMonthInputValue,
  useBusinessSummary,
} from "../hooks/useBusinessSummary";
import { getDashboardErrorMessage } from "../services/businessDashboardService";
import type { OrderStatus, PaymentMethod } from "../types/database";
import { PanelErrorState } from "./PanelErrorState";

type SummaryTab = "orders" | "menu" | "reviews";

const paymentOptions: Array<{
  method: PaymentMethod;
  label: string;
  icon: typeof QrCode;
}> = [
  { method: "pix", label: "Pix", icon: QrCode },
  { method: "money", label: "Dinheiro", icon: Banknote },
  { method: "card_on_delivery", label: "Cartao na entrega", icon: CreditCard },
];

function statusTone(status: OrderStatus) {
  if (status === "canceled") return "bg-red-500/15 text-red-200";
  if (status === "delivered") return "bg-green-500/15 text-green-200";
  if (status === "created") return "bg-gold-base/15 text-gold-highlight";
  return "bg-blue-500/15 text-blue-100";
}

export function BusinessSummaryPanel({
  businessId,
  businessName,
  onNavigate,
}: {
  businessId: string;
  businessName: string;
  onNavigate: (tab: SummaryTab) => void;
}) {
  const [notice, setNotice] = useState<PanelNoticeState | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<
    "today" | "yesterday" | "last7days" | "currentMonth" | "previousMonth" | "month"
  >("today");
  const [selectedMonth, setSelectedMonth] = useState(getMonthInputValue());
  const period = useMemo(
    () =>
      getBusinessSummaryPeriod({
        preset: selectedPreset,
        selectedMonth,
      }),
    [selectedMonth, selectedPreset],
  );
  const {
    businessInfo,
    settings,
    summary,
    loading,
    error,
    updatingStatus,
    orderStatusText,
    refetchSummary,
    toggleOrders,
  } = useBusinessSummary({ businessId, businessName, period });
  const paymentMethods = new Set(settings.payment_methods as PaymentMethod[]);
  const maxDailySales = Math.max(
    ...summary.daily_sales.map((day) => day.total),
    0,
  );

  const handleToggleOrders = async () => {
    const result = await toggleOrders();
    setNotice({
      type: result.ok ? "success" : "error",
      message: result.message,
    });
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(4)].map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-xl border border-gold-subtle/30 bg-brand-shadow/50"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <PanelErrorState
        title="Não foi possível carregar o resumo"
        message={getDashboardErrorMessage(
          error,
          "Verifique sua conexao e tente abrir o resumo novamente.",
        )}
        onRetry={() => void refetchSummary()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PanelNotice notice={notice} onClose={() => setNotice(null)} />

      <section className="rounded-xl border border-gold-subtle/40 bg-brand-shadow/60 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-base/15 text-gold-base">
            <Store size={21} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-content-primary">
              {businessInfo.nome}
            </p>
            <p className="mt-1 text-sm text-content-subtitle">
              {orderStatusText}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleOrders}
          disabled={updatingStatus}
          className={`mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl font-bold transition-colors disabled:opacity-60 ${
            settings.is_open_for_orders
              ? "border border-gold-subtle/50 text-gold-highlight"
              : "bg-gold-gradient text-brand-shadow"
          }`}
        >
          <Power size={18} />
          {settings.is_open_for_orders ? "Pausar pedidos" : "Abrir pedidos"}
        </button>
      </section>

      <section>
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-content-primary">Resumo</h2>
            <p className="mt-1 text-sm text-content-subtitle">{period.label}</p>
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <div className="flex flex-wrap gap-2">
              {businessSummaryPresetOptions.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setSelectedPreset(option.key)}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                    selectedPreset === option.key
                      ? "border-gold-base bg-gold-base/15 text-gold-highlight"
                      : "border-gold-subtle/30 bg-brand-shadow/50 text-content-subtitle"
                  }`}
                >
                  {option.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedPreset("month")}
                className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                  selectedPreset === "month"
                    ? "border-gold-base bg-gold-base/15 text-gold-highlight"
                    : "border-gold-subtle/30 bg-brand-shadow/50 text-content-subtitle"
                }`}
              >
                Historico
              </button>
            </div>
            {selectedPreset === "month" && (
              <label className="flex items-center gap-2 text-xs font-semibold text-content-subtitle">
                <CalendarDays size={15} className="text-gold-base" />
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(event) => setSelectedMonth(event.target.value)}
                  className="h-9 rounded-lg border border-gold-subtle/40 bg-brand-shadow px-3 text-sm text-content-primary outline-none focus:border-gold-base"
                />
              </label>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          <MetricCard
            icon={ShoppingBag}
            label="Pedidos"
            value={String(summary.total_orders)}
          />
          <MetricCard
            icon={DollarSign}
            label="Vendido"
            value={formatMoney(summary.gross_sales)}
          />
          <MetricCard
            icon={TrendingUp}
            label="Ticket medio"
            value={formatMoney(summary.average_ticket)}
          />
          <MetricCard
            icon={ClipboardList}
            label="Em andamento"
            value={String(summary.active_orders)}
          />
          <MetricCard
            icon={CheckCircle2}
            label="Finalizados"
            value={String(summary.completed_orders)}
          />
          <MetricCard
            icon={XCircle}
            label="Cancelados"
            value={String(summary.canceled_orders)}
          />
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <PaymentMetric
          icon={QrCode}
          label="Pix"
          value={formatMoney(summary.payment_totals.pix)}
        />
        <PaymentMetric
          icon={Banknote}
          label="Dinheiro"
          value={formatMoney(summary.payment_totals.money)}
        />
        <PaymentMetric
          icon={CreditCard}
          label="Cartao"
          value={formatMoney(summary.payment_totals.card_on_delivery)}
        />
      </section>

      <section className="rounded-xl border border-gold-subtle/30 bg-brand-shadow/50 p-4">
        <div className="mb-4 flex items-center gap-2">
          <BarChart3 size={18} className="text-gold-base" />
          <h2 className="font-bold text-content-primary">Vendas por dia</h2>
        </div>
        {summary.daily_sales.length === 0 ? (
          <p className="py-6 text-center text-sm text-content-subtitle">
            Nenhuma venda no periodo.
          </p>
        ) : (
          <div className="flex h-48 items-end gap-2 overflow-x-auto pb-2">
            {summary.daily_sales.map((day) => {
              const height =
                maxDailySales > 0
                  ? Math.max((day.total / maxDailySales) * 100, 6)
                  : 6;
              return (
                <div
                  key={day.date}
                  className="flex min-w-10 flex-1 flex-col items-center justify-end gap-2"
                >
                  <div className="flex h-36 w-full items-end rounded-lg bg-brand-base/50 p-1">
                    <div
                      className="w-full rounded-md bg-gold-gradient"
                      style={{ height: `${height}%` }}
                      title={`${day.label}: ${formatMoney(day.total)}`}
                    />
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] font-bold text-content-primary">
                      {day.label}
                    </p>
                    <p className="text-[10px] text-content-muted">
                      {day.orders}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-gold-subtle/30 bg-brand-shadow/50 p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-bold text-content-primary">Pedidos recentes</h2>
          <button
            type="button"
            onClick={() => onNavigate("orders")}
            className="text-sm font-bold text-gold-base"
          >
            Ver todos
          </button>
        </div>

        {summary.recent_orders.length === 0 ? (
          <p className="py-6 text-center text-sm text-content-subtitle">
            Nenhum pedido no periodo.
          </p>
        ) : (
          <div className="space-y-3">
            {summary.recent_orders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-gold-subtle/20 bg-brand-base/40 p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-content-primary">
                      #{order.order_code}
                    </p>
                    <p className="truncate text-sm text-content-subtitle">
                      {order.customer_name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-gold-base">
                      {formatMoney(order.total)}
                    </p>
                    <p className="text-xs text-content-muted">
                      {order.created_time}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-brand-shadow px-2 py-1 text-content-subtitle">
                    {paymentMethodLabel[order.payment_method]}
                  </span>
                  <span className={`rounded-full px-2 py-1 font-bold ${statusTone(order.status)}`}>
                    {orderStatusLabel[order.status]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {selectedPreset === "month" && (
        <section className="rounded-xl border border-gold-subtle/30 bg-brand-shadow/50 p-4">
          <div className="mb-3 flex items-center gap-2">
            <ReceiptText size={18} className="text-gold-base" />
            <h2 className="font-bold text-content-primary">Pedidos do mes</h2>
          </div>
          {summary.period_orders.length === 0 ? (
            <p className="py-6 text-center text-sm text-content-subtitle">
              Nenhum pedido neste mes.
            </p>
          ) : (
            <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
              {summary.period_orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl border border-gold-subtle/20 bg-brand-base/40 p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-content-primary">
                        #{order.order_code}
                      </p>
                      <p className="truncate text-sm text-content-subtitle">
                        {order.customer_name}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gold-base">
                        {formatMoney(order.total)}
                      </p>
                      <p className="text-xs text-content-muted">
                        {new Date(order.created_at).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                        })}{" "}
                        {order.created_time}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-brand-shadow px-2 py-1 text-content-subtitle">
                      {paymentMethodLabel[order.payment_method]}
                    </span>
                    <span className={`rounded-full px-2 py-1 font-bold ${statusTone(order.status)}`}>
                      {orderStatusLabel[order.status]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="rounded-xl border border-gold-subtle/30 bg-brand-shadow/50 p-4">
        <h2 className="mb-3 font-bold text-content-primary">
          Formas de pagamento
        </h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {paymentOptions.map(({ method, label, icon: Icon }) => {
            const active = paymentMethods.has(method);
            return (
              <div
                key={method}
                className={`flex items-center gap-3 rounded-xl border p-3 ${
                  active
                    ? "border-gold-subtle/40 bg-gold-base/10"
                    : "border-gold-subtle/20 bg-brand-base/30 opacity-60"
                }`}
              >
                <Icon
                  size={18}
                  className={active ? "text-gold-base" : "text-content-muted"}
                />
                <div>
                  <p className="text-sm font-bold text-content-primary">
                    {label}
                  </p>
                  <p className="text-xs text-content-muted">
                    {active ? "Ativa" : "Inativa"}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-bold text-content-primary">Atalhos rapidos</h2>
        <div className="grid grid-cols-2 gap-3">
          <ShortcutButton
            icon={ListChecks}
            label="Ver pedidos"
            onClick={() => onNavigate("orders")}
          />
          <ShortcutButton
            icon={MenuSquare}
            label="Editar cardápio"
            onClick={() => onNavigate("menu")}
          />
          <ShortcutButton
            icon={MessageCircle}
            label="Ver avaliações"
            onClick={() => onNavigate("reviews")}
          />
          <ShortcutButton
            icon={Settings}
            label="Configurar pagamentos"
            onClick={() => onNavigate("menu")}
          />
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof ShoppingBag;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-gold-subtle/30 bg-brand-shadow/50 p-3">
      <Icon size={17} className="mb-3 text-gold-base" />
      <p className="text-xs text-content-muted">{label}</p>
      <p className="mt-1 text-lg font-extrabold text-content-primary">
        {value}
      </p>
    </div>
  );
}

function PaymentMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof QrCode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gold-subtle/30 bg-brand-shadow/50 p-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-base/15 text-gold-base">
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-content-muted">{label}</p>
        <p className="truncate text-sm font-extrabold text-content-primary">
          {value}
        </p>
      </div>
    </div>
  );
}

function ShortcutButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof ListChecks;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-20 items-center gap-3 rounded-xl border border-gold-subtle/30 bg-brand-shadow/50 p-4 text-left transition-colors hover:border-gold-base/70"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-base/15 text-gold-base">
        <Icon size={19} />
      </span>
      <span className="text-sm font-bold text-content-primary">{label}</span>
    </button>
  );
}
