import { isValidCnpj, isValidCpf } from "./documentos";
import type { BusinessOrderSettings, PixKeyType } from "../types/database";

export const pixKeyTypes: PixKeyType[] = ["cpf", "cnpj", "phone", "email", "random"];

export const pixKeyTypeLabel: Record<PixKeyType, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  phone: "Celular",
  email: "E-mail",
  random: "Chave aleatória",
};

export const pixKeyInvalidMessage: Record<PixKeyType, string> = {
  cpf: "CPF inválido para a chave Pix.",
  cnpj: "CNPJ inválido para a chave Pix.",
  phone: "Celular inválido para a chave Pix. Use DDD + número, ex.: (75) 99999-9999.",
  email: "E-mail inválido para a chave Pix.",
  random: "Chave aleatória inválida. Copie a chave do app do banco.",
};

export const pixKeyPlaceholder: Record<PixKeyType, string> = {
  cpf: "000.000.000-00",
  cnpj: "00.000.000/0000-00",
  phone: "(75) 99999-9999",
  email: "nome@exemplo.com",
  random: "123e4567-e89b-12d3-a456-426614174000",
};

/**
 * Key in the official Pix format for the given type, or null if it is not
 * a valid key of that type:
 * - CPF and CNPJ: only the characters, without punctuation;
 * - mobile: +55, area code and the 9-digit number;
 * - email: lowercase;
 * - random: lowercase UUID, with hyphens.
 */
export function normalizePixKey(type: PixKeyType, value: string): string | null {
  const raw = value.trim();

  switch (type) {
    case "cpf": {
      if (!/^[\d.\-\s]+$/.test(raw)) return null;
      const digits = raw.replace(/\D/g, "");
      return isValidCpf(digits) ? digits : null;
    }
    case "cnpj": {
      const cnpj = raw.toUpperCase().replace(/[.\-/\s]/g, "");
      return isValidCnpj(cnpj) ? cnpj : null;
    }
    case "phone": {
      if (!/^[\d\s()+.-]+$/.test(raw)) return null;
      let digits = raw.replace(/\D/g, "");
      if (digits.length === 13 && digits.startsWith("55")) digits = digits.slice(2);
      return /^[1-9]{2}9\d{8}$/.test(digits) ? `+55${digits}` : null;
    }
    case "email": {
      const email = raw.toLowerCase();
      return email.length <= 77 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ? email
        : null;
    }
    case "random": {
      const hex = raw.toLowerCase().replace(/-/g, "");
      if (!/^[0-9a-f]{32}$/.test(hex)) return null;
      return [
        hex.slice(0, 8),
        hex.slice(8, 12),
        hex.slice(12, 16),
        hex.slice(16, 20),
        hex.slice(20),
      ].join("-");
    }
  }
}

/** Key to charge at checkout; null when the type is missing or the key is invalid. */
export function pixKeyForPayment(
  settings: Pick<BusinessOrderSettings, "pix_key" | "pix_key_type">,
) {
  if (!settings.pix_key || !settings.pix_key_type) return null;
  return normalizePixKey(settings.pix_key_type, settings.pix_key);
}
