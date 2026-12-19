import { useQuery } from "@tanstack/react-query";
import { getPaymentReceiptViewUrl } from "../lib/paymentReceipt";

// The signed URL expires in 10 min; renewing every 5 min keeps the link valid with the panel open.
const RECEIPT_URL_REFRESH_MS = 5 * 60 * 1000;

export function usePaymentReceiptUrl(receiptValue: string | null | undefined) {
  const { data } = useQuery({
    queryKey: ["payment-receipt-url", receiptValue],
    queryFn: () => getPaymentReceiptViewUrl(receiptValue),
    enabled: Boolean(receiptValue),
    staleTime: RECEIPT_URL_REFRESH_MS,
    gcTime: RECEIPT_URL_REFRESH_MS,
    refetchInterval: RECEIPT_URL_REFRESH_MS,
  });

  return data ?? null;
}
