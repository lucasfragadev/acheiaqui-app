import { buildCityWhatsappUrl } from "../config/city";

const WHATSAPP_HOSTS = new Set([
  "wa.me",
  "api.whatsapp.com",
  "web.whatsapp.com",
]);

const INSTAGRAM_HANDLE_PATTERN = /^[A-Za-z0-9._]{1,30}$/;

export function isSafeHttpsUrl(value: string): boolean {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 2048) {
    return false;
  }

  try {
    const url = new URL(trimmed);
    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function getSafeExternalUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && isSafeHttpsUrl(trimmed) ? trimmed : null;
}

export function getSafeInternalRedirect(
  value: string | null | undefined,
  fallback = "/",
): string {
  const trimmed = value?.trim();

  if (
    !trimmed ||
    trimmed.length > 2048 ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\")
  ) {
    return fallback;
  }

  try {
    const redirectUrl = new URL(trimmed, window.location.origin);
    if (redirectUrl.origin !== window.location.origin) {
      return fallback;
    }

    return `${redirectUrl.pathname}${redirectUrl.search}${redirectUrl.hash}`;
  } catch {
    return fallback;
  }
}

export function isSafeWhatsappUrl(value: string): boolean {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 2048) {
    return false;
  }

  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" && WHATSAPP_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

export function normalizeInstagramHandle(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }

  let handle = trimmed.replace(/^@+/, "");

  try {
    const url = new URL(trimmed);
    if (
      url.protocol === "https:" &&
      (url.hostname === "instagram.com" || url.hostname === "www.instagram.com")
    ) {
      handle = url.pathname.split("/").filter(Boolean)[0] ?? "";
    }
  } catch {
    // Plain handles are expected here.
  }

  return INSTAGRAM_HANDLE_PATTERN.test(handle) ? handle : null;
}

export function getInstagramUrl(value: string | null | undefined): string | null {
  const handle = normalizeInstagramHandle(value);
  return handle ? `https://instagram.com/${handle}` : null;
}

export function buildWhatsappPhoneUrl(
  phone: string | null | undefined,
  message: string,
): string | null {
  const digits = phone?.replace(/\D/g, "") ?? "";
  let normalizedPhone: string | null = null;

  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
    normalizedPhone = digits;
  } else if (digits.length === 10 || digits.length === 11) {
    normalizedPhone = `55${digits}`;
  }

  if (!normalizedPhone) {
    return null;
  }

  return buildWhatsappUrl(`https://wa.me/${normalizedPhone}`, message);
}

export function isSafeBrazilPhone(value: string | null | undefined): boolean {
  const digits = value?.replace(/\D/g, "") ?? "";

  if (!digits) {
    return true;
  }

  return (
    digits.length === 10 ||
    digits.length === 11 ||
    ((digits.length === 12 || digits.length === 13) && digits.startsWith("55"))
  );
}

export function buildWhatsappShareUrl(message: string): string {
  return buildWhatsappUrl("https://wa.me/", message);
}

export function buildWhatsappUrl(
  linkDestino: string | null | undefined,
  message: string,
): string {
  const fallbackUrl = new URL(buildCityWhatsappUrl());
  const trimmed = linkDestino?.trim();

  let targetUrl = fallbackUrl;

  if (trimmed) {
    try {
      const parsedUrl = new URL(trimmed);
      if (
        parsedUrl.protocol === "https:" &&
        WHATSAPP_HOSTS.has(parsedUrl.hostname)
      ) {
        targetUrl = parsedUrl;
      } else {
        console.warn("Unsafe modal destination URL blocked; using fallback");
      }
    } catch {
      console.warn("Invalid modal destination URL; using fallback");
    }
  }

  targetUrl.searchParams.set("text", message);
  return targetUrl.toString();
}
