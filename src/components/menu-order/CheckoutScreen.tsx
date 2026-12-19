import {
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import QRCode from "qrcode";
import { Check, CreditCard, FileCheck2, ShoppingBag, Upload } from "lucide-react";
import { AddressAutocomplete } from "../AddressAutocomplete";
import { useCidade } from "../../hooks/useCidades";
import {
  createPixPayload,
  formatMoney,
  paymentMethodLabel,
} from "../../lib/orderUtils";
import { validateReceiptFile } from "../../lib/paymentReceipt";
import { pixKeyForPayment } from "../../lib/pixKey";
import type { Comercio } from "../../types/database";
import {
  availablePaymentMethods,
  type CheckoutData,
  type MenuOrderSettings,
} from "./checkout";
import { OrderTotals } from "./OrderTotals";

export function CheckoutScreen({
  comercio,
  settings,
  checkout,
  subtotal,
  deliveryFee,
  total,
  onCheckoutChange,
  onNotice,
}: {
  comercio: Comercio;
  settings: MenuOrderSettings;
  checkout: CheckoutData;
  subtotal: number;
  deliveryFee: number;
  total: number;
  onCheckoutChange: Dispatch<SetStateAction<CheckoutData>>;
  onNotice: (message: string) => void;
}) {
  // The address search is restricted to the store's city
  const cidade = useCidade(comercio.cidade_id);
  const paymentMethods = availablePaymentMethods(settings);
  const deliveryFeeCanVary =
    settings.delivery_fee_second_range_km != null &&
    settings.delivery_fee_second_range_fee != null &&
    settings.delivery_fee_third_range_fee != null;

  const pixKey = pixKeyForPayment(settings);
  const pixPayload = useMemo(() => {
    if (!pixKey) return "";

    return createPixPayload({
      pixKey,
      amount: total,
      merchantName: comercio.nome,
      merchantCity: "ARACAS",
    });
  }, [comercio.nome, pixKey, total]);
  const [pixQrCodeDataUrl, setPixQrCodeDataUrl] = useState("");

  useEffect(() => {
    let cancelled = false;

    if (checkout.paymentMethod !== "pix" || !pixPayload) {
      setPixQrCodeDataUrl("");
      return () => {
        cancelled = true;
      };
    }

    QRCode.toDataURL(pixPayload, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 240,
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setPixQrCodeDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPixQrCodeDataUrl("");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [checkout.paymentMethod, pixPayload]);

  return (
    <main className="space-y-6 p-4">
      <section>
        <h2 className="mb-3 font-extrabold">Seus dados</h2>
        <div className="space-y-3">
          <input
            value={checkout.customerName}
            onChange={(event) =>
              onCheckoutChange({
                ...checkout,
                customerName: event.target.value,
              })
            }
            placeholder="Nome completo"
            className="h-12 w-full rounded-2xl border border-gray-200 px-4 outline-none focus:border-orange-400"
          />
          <input
            value={checkout.customerPhone}
            onChange={(event) =>
              onCheckoutChange({
                ...checkout,
                customerPhone: event.target.value,
              })
            }
            placeholder="WhatsApp"
            className="h-12 w-full rounded-2xl border border-gray-200 px-4 outline-none focus:border-orange-400"
          />
        </div>
      </section>

      {checkout.fulfillmentType === "delivery" ? (
        <section>
          <h2 className="mb-3 font-extrabold">Endereço de entrega</h2>
          <div className="space-y-3">
            <AddressAutocomplete
              value={checkout.deliveryAddress}
              onAddressChange={(value) =>
                onCheckoutChange((current) => ({
                  ...current,
                  deliveryAddress: value,
                }))
              }
              onNeighborhoodChange={(value) =>
                onCheckoutChange((current) => ({
                  ...current,
                  deliveryNeighborhood: value,
                }))
              }
              selectedLocation={
                checkout.deliveryLatitude != null &&
                checkout.deliveryLongitude != null
                  ? {
                      lat: checkout.deliveryLatitude,
                      lng: checkout.deliveryLongitude,
                    }
                  : null
              }
              onLocationChange={(location) =>
                onCheckoutChange((current) => ({
                  ...current,
                  deliveryLatitude: location?.lat ?? null,
                  deliveryLongitude: location?.lng ?? null,
                }))
              }
              cidade={cidade}
              locationBias={
                comercio.latitude != null && comercio.longitude != null
                  ? { lat: comercio.latitude, lng: comercio.longitude }
                  : null
              }
            />
            <input
              value={checkout.deliveryNeighborhood}
              onChange={(event) =>
                onCheckoutChange({
                  ...checkout,
                  deliveryNeighborhood: event.target.value,
                })
              }
              placeholder="Bairro"
              className="h-12 w-full rounded-2xl border border-gray-200 px-4 outline-none focus:border-orange-400"
            />
            <input
              value={checkout.deliveryReference}
              onChange={(event) =>
                onCheckoutChange({
                  ...checkout,
                  deliveryReference: event.target.value,
                })
              }
              placeholder="Referencia"
              className="h-12 w-full rounded-2xl border border-gray-200 px-4 outline-none focus:border-orange-400"
            />
          </div>
        </section>
      ) : (
        <section>
          <h2 className="mb-3 font-extrabold">Local de retirada</h2>
          <div className="rounded-2xl bg-white p-4">
            <p className="font-bold">{comercio.nome}</p>
            <p className="text-sm text-gray-600">
              {settings.pickup_address || comercio.endereco}
            </p>
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 font-extrabold">Pagamento</h2>
        <div className="grid grid-cols-2 gap-3">
          {paymentMethods.map((method) => (
            <button
              key={method}
              onClick={() =>
                onCheckoutChange({
                  ...checkout,
                  paymentMethod: method,
                  paymentReceiptFile:
                    method === "pix" ? checkout.paymentReceiptFile : null,
                })
              }
              className={`flex h-20 flex-col items-center justify-center gap-2 rounded-2xl border-2 bg-white text-sm font-bold ${
                checkout.paymentMethod === method
                  ? "border-orange-500 text-orange-500"
                  : "border-transparent text-gray-700"
              }`}
            >
              {method === "card_on_delivery" ? <CreditCard size={20} /> : null}
              {method === "money" ? <ShoppingBag size={20} /> : null}
              {method === "pix" ? <Check size={20} /> : null}
              {paymentMethodLabel[method]}
            </button>
          ))}
        </div>

        {checkout.paymentMethod === "money" && (
          <input
            value={checkout.changeFor}
            onChange={(event) =>
              onCheckoutChange({ ...checkout, changeFor: event.target.value })
            }
            placeholder="Troco para quanto?"
            className="mt-3 h-12 w-full rounded-2xl border border-gray-200 px-4 outline-none focus:border-orange-400"
          />
        )}

        {checkout.paymentMethod === "pix" && pixPayload && (
          <div className="mt-3 rounded-2xl border border-gold-subtle bg-brand-shadow/70 p-4">
            <p className="text-sm font-bold text-content-primary">
              Pix do estabelecimento
            </p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              {pixQrCodeDataUrl ? (
                <img
                  src={pixQrCodeDataUrl}
                  alt="QR Code Pix"
                  className="h-40 w-40 rounded-xl bg-white p-2"
                />
              ) : (
                <div className="flex h-40 w-40 items-center justify-center rounded-xl bg-white p-2 text-center text-xs font-bold text-gray-500">
                  Gerando QR Code
                </div>
              )}
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold text-content-muted">
                  Copia e cola Pix
                </span>
                <p className="break-all rounded-xl bg-content-primary px-3 py-3 text-sm font-semibold text-brand-shadow">
                  {pixPayload}
                </p>
                <p className="mt-2 text-xs text-content-muted">
                  Valor: {formatMoney(total)}
                </p>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(pixPayload)}
                  className="mt-2 rounded-xl bg-gold-gradient px-4 py-2 text-sm font-bold text-brand-shadow"
                >
                  Copiar Pix
                </button>
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-gold-subtle/40 bg-brand-base/40 p-3">
              <p className="text-sm font-bold text-content-primary">
                Comprovante do pagamento
              </p>
              <p className="mt-1 text-xs text-content-muted">
                Depois de pagar, anexe uma imagem para facilitar a conferência
                manual do comércio.
              </p>
              <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gold-subtle px-4 py-3 text-sm font-bold text-gold-base">
                {checkout.paymentReceiptFile ? (
                  <FileCheck2 size={18} />
                ) : (
                  <Upload size={18} />
                )}
                {checkout.paymentReceiptFile
                  ? "Trocar comprovante"
                  : "Anexar comprovante"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    if (!file) return;

                    const validation = validateReceiptFile(file);
                    if (validation) {
                      onNotice(validation);
                      event.target.value = "";
                      return;
                    }

                    onCheckoutChange({
                      ...checkout,
                      paymentReceiptFile: file,
                    });
                  }}
                />
              </label>
              {checkout.paymentReceiptFile && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-content-primary px-3 py-2 text-sm font-semibold text-brand-shadow">
                  <span className="min-w-0 truncate">
                    {checkout.paymentReceiptFile.name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onCheckoutChange({
                        ...checkout,
                        paymentReceiptFile: null,
                      })
                    }
                    className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold"
                  >
                    Remover
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <textarea
        value={checkout.notes}
        onChange={(event) =>
          onCheckoutChange({ ...checkout, notes: event.target.value })
        }
        placeholder="Observacoes do pedido"
        className="h-24 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
      />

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
