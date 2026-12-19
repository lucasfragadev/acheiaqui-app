import type { Dispatch, SetStateAction } from "react";
import { Bike, Box, Minus, Plus, X } from "lucide-react";
import { calculateCartItemTotal, type CartItem } from "../../lib/menuCart";
import { formatMoney } from "../../lib/orderUtils";
import type { CheckoutData, MenuOrderSettings } from "./checkout";
import { OrderTotals } from "./OrderTotals";

export function CartScreen({
  cart,
  settings,
  checkout,
  subtotal,
  deliveryFee,
  total,
  onCheckoutChange,
  onQuantityChange,
  onRemove,
}: {
  cart: CartItem[];
  settings: MenuOrderSettings;
  checkout: CheckoutData;
  subtotal: number;
  deliveryFee: number;
  total: number;
  onCheckoutChange: Dispatch<SetStateAction<CheckoutData>>;
  onQuantityChange: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
}) {
  const deliveryFeeCanVary =
    settings.delivery_fee_second_range_km != null &&
    settings.delivery_fee_second_range_fee != null &&
    settings.delivery_fee_third_range_fee != null;

  return (
    <main className="space-y-6 p-4">
      <div className="grid grid-cols-2 rounded-2xl bg-gray-100 p-1">
        {settings.accepts_delivery && (
          <button
            onClick={() =>
              onCheckoutChange({ ...checkout, fulfillmentType: "delivery" })
            }
            className={`flex h-12 items-center justify-center gap-2 rounded-xl font-bold ${
              checkout.fulfillmentType === "delivery"
                ? "bg-white text-orange-500 shadow"
                : "text-gray-500"
            }`}
          >
            <Bike size={18} />
            Entrega
          </button>
        )}
        {settings.accepts_pickup && (
          <button
            onClick={() =>
              onCheckoutChange({ ...checkout, fulfillmentType: "pickup" })
            }
            className={`flex h-12 items-center justify-center gap-2 rounded-xl font-bold ${
              checkout.fulfillmentType === "pickup"
                ? "bg-white text-orange-500 shadow"
                : "text-gray-500"
            }`}
          >
            <Box size={18} />
            Retirada
          </button>
        )}
      </div>

      <div className="space-y-4">
        {cart.map((item) => (
          <div key={item.id} className="flex gap-3">
            <div className="flex-1">
              <h2 className="font-extrabold">{item.name}</h2>
              {item.options.map((option) => (
                <p
                  key={`${option.groupName}-${option.optionName}`}
                  className="text-xs text-gray-500"
                >
                  {option.groupName}: {option.optionName}
                </p>
              ))}
              <p className="mt-1 font-bold text-orange-500">
                {formatMoney(calculateCartItemTotal(item))}
              </p>
            </div>
            <button
              onClick={() => onRemove(item.id)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-red-50 text-red-500"
            >
              <X size={16} />
            </button>
            <div className="flex items-center gap-3">
              <button
                onClick={() => onQuantityChange(item.id, item.quantity - 1)}
              >
                <Minus size={16} />
              </button>
              <span className="font-bold">{item.quantity}</span>
              <button
                onClick={() => onQuantityChange(item.id, item.quantity + 1)}
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <OrderTotals
        subtotal={subtotal}
        deliveryFee={deliveryFee}
        total={total}
        fulfillmentType={checkout.fulfillmentType}
        deliveryFeeCanVary={deliveryFeeCanVary}
      />
    </main>
  );
}
