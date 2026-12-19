const HEX_COLOR_PATTERN = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;
const SAFE_LINEAR_GRADIENT_PATTERN = /^linear-gradient\([0-9a-z#%,.() -]+\)$/i;
const UNSAFE_CSS_PATTERN = /(url\(|expression\(|javascript:|data:|@import)/i;

export function getSafeCssHexColor(
  value: string | null | undefined,
  fallback: string,
) {
  const trimmed = value?.trim();
  return trimmed && HEX_COLOR_PATTERN.test(trimmed) ? trimmed : fallback;
}

export function getSafeCssBackground(
  value: string | null | undefined,
  fallback: string,
) {
  const trimmed = value?.trim();

  if (!trimmed || trimmed.length > 240 || UNSAFE_CSS_PATTERN.test(trimmed)) {
    return fallback;
  }

  if (
    HEX_COLOR_PATTERN.test(trimmed) ||
    SAFE_LINEAR_GRADIENT_PATTERN.test(trimmed)
  ) {
    return trimmed;
  }

  return fallback;
}
