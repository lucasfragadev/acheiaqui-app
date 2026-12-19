// Captcha (Cloudflare Turnstile) errors returned by Supabase Auth.
// The captcha itself lives in src/hooks/useCaptcha.tsx.

/** Supabase refused the request because the captcha was missing, expired or already used */
export function isCaptchaError(error: { code?: string; message?: string }) {
  return (
    error.code === "captcha_failed" ||
    (error.message ?? "").toLowerCase().includes("captcha")
  );
}

export const CAPTCHA_ERROR_MESSAGE =
  "A verificação de segurança falhou. Espere a caixinha confirmar de novo e tente outra vez.";
