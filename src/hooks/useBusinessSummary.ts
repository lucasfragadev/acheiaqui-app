import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAberto } from "../lib/horarios";
import {
  type BusinessSummaryPeriod,
  type BusinessSummaryPeriodPreset,
  businessDashboardQueryKeys,
  defaultBusinessOrderSettings,
  getBusinessDashboardSummary,
  toggleBusinessOrders,
} from "../services/businessDashboardService";
import type {
  BusinessInfo,
  BusinessSummary,
} from "../services/businessDashboardService";

const defaultBusinessInfo: BusinessInfo = {
  nome: "",
  horario: "",
};

const defaultSummary: BusinessSummary = {
  total_orders: 0,
  gross_sales: 0,
  active_orders: 0,
  completed_orders: 0,
  canceled_orders: 0,
  average_ticket: 0,
  payment_totals: { money: 0, card_on_delivery: 0, pix: 0 },
  daily_sales: [],
  recent_orders: [],
  period_orders: [],
};

export { defaultBusinessOrderSettings };
export type {
  BusinessInfo,
  BusinessSummary,
  BusinessSummaryPeriod,
  BusinessSummaryPeriodPreset,
  RecentOrder,
} from "../services/businessDashboardService";

export const businessSummaryPresetOptions: Array<{
  key: BusinessSummaryPeriodPreset;
  label: string;
}> = [
  { key: "today", label: "Hoje" },
  { key: "yesterday", label: "Ontem" },
  { key: "last7days", label: "7 dias" },
  { key: "currentMonth", label: "Mes atual" },
  { key: "previousMonth", label: "Mes anterior" },
];

const timezoneOffset = "-03:00";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function localDayStart(date: Date) {
  return `${dateKey(date)}T00:00:00${timezoneOffset}`;
}

function addDays(date: Date, days: number) {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

function monthLabel(year: number, monthIndex: number) {
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthIndex, 1));
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function getMonthInputValue(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function getBusinessSummaryPeriod({
  preset,
  selectedMonth,
}: {
  preset: BusinessSummaryPeriodPreset | "month";
  selectedMonth: string;
}): BusinessSummaryPeriod {
  const today = new Date();
  const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  if (preset === "month") {
    const [yearValue, monthValue] = selectedMonth.split("-").map(Number);
    const safeYear = Number.isFinite(yearValue) ? yearValue : today.getFullYear();
    const safeMonth = Number.isFinite(monthValue)
      ? monthValue - 1
      : today.getMonth();
    const monthStart = new Date(safeYear, safeMonth, 1);
    const nextMonthStart = new Date(safeYear, safeMonth + 1, 1);

    return {
      key: "month",
      label: capitalize(monthLabel(safeYear, safeMonth)),
      startAt: localDayStart(monthStart),
      endAt: localDayStart(nextMonthStart),
    };
  }

  if (preset === "yesterday") {
    const start = addDays(today, -1);
    return {
      key: preset,
      label: "Ontem",
      startAt: localDayStart(start),
      endAt: localDayStart(today),
    };
  }

  if (preset === "last7days") {
    return {
      key: preset,
      label: "Ultimos 7 dias",
      startAt: localDayStart(addDays(today, -6)),
      endAt: localDayStart(addDays(today, 1)),
    };
  }

  if (preset === "currentMonth") {
    return {
      key: preset,
      label: "Mes atual",
      startAt: localDayStart(currentMonthStart),
      endAt: localDayStart(new Date(today.getFullYear(), today.getMonth() + 1, 1)),
    };
  }

  if (preset === "previousMonth") {
    const previousMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    return {
      key: preset,
      label: "Mes anterior",
      startAt: localDayStart(previousMonthStart),
      endAt: localDayStart(currentMonthStart),
    };
  }

  if (preset === "today") {
    return {
      key: preset,
      label: "Hoje",
      startAt: localDayStart(today),
      endAt: localDayStart(addDays(today, 1)),
    };
  }

  return {
    key: "today",
    label: "Hoje",
    startAt: localDayStart(today),
    endAt: localDayStart(addDays(today, 1)),
  };
}

export function useBusinessSummary({
  businessId,
  businessName,
  period,
}: {
  businessId: string;
  businessName: string;
  period: BusinessSummaryPeriod;
}) {
  const queryClient = useQueryClient();
  const summaryQuery = useQuery({
    queryKey: businessDashboardQueryKeys.summary(businessId, period),
    queryFn: () =>
      getBusinessDashboardSummary({ businessId, businessName, period }),
  });

  const businessInfo = summaryQuery.data?.businessInfo || {
    ...defaultBusinessInfo,
    nome: businessName,
  };
  const settings = summaryQuery.data?.settings || defaultBusinessOrderSettings;
  const summary = summaryQuery.data?.summary || defaultSummary;

  const businessOpenNow = useMemo(
    () => isAberto(businessInfo.horario),
    [businessInfo.horario],
  );
  const acceptsOrders = settings.is_open_for_orders && businessOpenNow;
  const orderStatusText = acceptsOrders
    ? "Aberta para pedidos"
    : settings.is_open_for_orders
      ? "Pedidos habilitados, mas fora do horario"
      : "Pedidos pausados";

  const toggleOrdersMutation = useMutation({
    mutationFn: () => toggleBusinessOrders({ businessId, settings }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: businessDashboardQueryKeys.summary(businessId),
      });
    },
  });

  const toggleOrders = async () => {
    try {
      const result = await toggleOrdersMutation.mutateAsync();
      return {
        ok: true,
        message: result.message,
      };
    } catch (error) {
      console.error("Erro ao atualizar status dos pedidos:", error);
      return {
        ok: false,
        message: "Não foi possível atualizar o status dos pedidos.",
      };
    }
  };

  return {
    businessInfo,
    settings,
    summary,
    loading: summaryQuery.isLoading,
    error: summaryQuery.error,
    updatingStatus: toggleOrdersMutation.isPending,
    orderStatusText,
    toggleOrders,
    refetchSummary: summaryQuery.refetch,
  };
}
