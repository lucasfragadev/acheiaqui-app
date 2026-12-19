import { formatMoney, fulfillmentTypeLabel } from "../../lib/orderUtils";
import type { FulfillmentType } from "../../types/database";

export function OrderTotals({
  subtotal,
  deliveryFee,
  total,
  fulfillmentType,
  deliveryFeeCanVary,
}: {
  subtotal: number;
  deliveryFee: number;
  total: number;
  fulfillmentType: FulfillmentType;
  deliveryFeeCanVary: boolean;
}) {
  return (
    <section className="rounded-2xl bg-white p-4">
      <h2 className="mb-4 font-extrabold">Resumo</h2>
      <div className="space-y-3 text-sm text-gray-600">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatMoney(subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>Taxa de entrega</span>
          <span>
            {fulfillmentType === "pickup"
              ? "Retirada no local"
              : formatMoney(deliveryFee)}
          </span>
        </div>
        {fulfillmentType === "delivery" && deliveryFeeCanVary && (
          <p className="text-xs text-gray-400">
            O valor da entrega pode variar conforme a distância.
          </p>
        )}
        <div className="flex justify-between border-t border-gray-100 pt-4 text-xl font-extrabold text-gray-950">
          <span>Total</span>
          <span>{formatMoney(total)}</span>
        </div>
        <p className="text-xs text-gray-400">
          Modalidade: {fulfillmentTypeLabel[fulfillmentType]}
        </p>
      </div>
    </section>
  );
}
