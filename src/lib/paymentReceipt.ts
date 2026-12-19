import { supabase } from "./supabase";

const PAYMENT_RECEIPTS_BUCKET = "order-receipts";
const RECEIPT_SIGNED_URL_TTL_SECONDS = 10 * 60;

const receiptMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

const allowedReceiptExtensions = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
  "gif",
]);

export function getReceiptExtension(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension) return extension === "jpeg" ? "jpg" : extension;

  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/avif") return "avif";
  if (file.type === "image/gif") return "gif";
  return "jpg";
}

export function validateReceiptFile(file: File) {
  const extension = getReceiptExtension(file);

  if (!receiptMimeTypes.has(file.type) || !allowedReceiptExtensions.has(extension)) {
    return "Envie uma imagem do comprovante em JPG, PNG, WEBP, AVIF ou GIF.";
  }

  if (file.size > 5 * 1024 * 1024) {
    return "O comprovante precisa ter no máximo 5 MB.";
  }

  return null;
}

export async function uploadPaymentReceipt({
  file,
  userId,
  orderId,
}: {
  file: File;
  userId: string;
  orderId: string;
}) {
  const receiptPath = `${userId}/${orderId}/${crypto.randomUUID()}.${getReceiptExtension(file)}`;
  const { error } = await supabase.storage
    .from(PAYMENT_RECEIPTS_BUCKET)
    .upload(receiptPath, file, {
      contentType: file.type || "image/jpeg",
      upsert: false,
    });

  if (error) throw error;
  return receiptPath;
}

export async function getPaymentReceiptViewUrl(receiptValue: string | null | undefined) {
  const trimmed = receiptValue?.trim();
  if (!trimmed) return null;

  const { data, error } = await supabase.storage
    .from(PAYMENT_RECEIPTS_BUCKET)
    .createSignedUrl(trimmed, RECEIPT_SIGNED_URL_TTL_SECONDS);

  if (error) {
    console.error("Erro ao gerar URL do comprovante:", error);
    return null;
  }

  return data.signedUrl;
}
