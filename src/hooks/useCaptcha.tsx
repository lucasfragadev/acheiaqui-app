// Captcha (Cloudflare Turnstile) for signup, login and account
// emails. The site shows the box and sends the receipt (token) along with
// the request; Supabase Auth checks the token with Cloudflare and refuses without
// it. Without VITE_TURNSTILE_SITE_KEY the captcha disappears and the forms carry on
// as before.
import { useCallback, useRef, useState } from "react";
import { TurnstileWidget } from "../components/TurnstileWidget";

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;

/**
 * One captcha per form. Render `widget` near the button, disable
 * the button while `ready` is false, send `token` in the request to Supabase and
 * call `reset` after every request: the token is single-use.
 */
export function useCaptcha() {
  const [token, setToken] = useState<string | null>(null);
  const resetRef = useRef<() => void>(() => {});

  const reset = useCallback(() => {
    setToken(null);
    resetRef.current();
  }, []);

  return {
    widget: SITE_KEY ? (
      <TurnstileWidget
        siteKey={SITE_KEY}
        onToken={setToken}
        resetRef={resetRef}
      />
    ) : null,
    token: token ?? undefined,
    ready: !SITE_KEY || token !== null,
    reset,
  };
}
