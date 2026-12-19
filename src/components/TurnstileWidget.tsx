// The Cloudflare Turnstile box. It is used by useCaptcha
// (src/hooks/useCaptcha.tsx), which keeps the token and the reset.
import { useEffect, useRef, useState } from "react";

const SCRIPT_ID = "cloudflare-turnstile";
const ONLOAD_CALLBACK = "__acheiAquiTurnstileReady";

type Turnstile = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      language?: string;
      size?: "normal" | "flexible" | "compact";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
      "timeout-callback": () => void;
    },
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
    __acheiAquiTurnstileReady?: () => void;
  }
}

let turnstilePromise: Promise<Turnstile> | null = null;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstilePromise) return turnstilePromise;

  turnstilePromise = new Promise((resolve, reject) => {
    window[ONLOAD_CALLBACK] = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("Turnstile did not load"));
    };

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=${ONLOAD_CALLBACK}`;
    script.async = true;
    script.onerror = () => {
      // Allows trying again the next time the box appears
      turnstilePromise = null;
      script.remove();
      reject(new Error("Failed to load Turnstile"));
    };
    document.head.appendChild(script);
  });

  return turnstilePromise;
}

export function TurnstileWidget({
  siteKey,
  onToken,
  resetRef,
}: {
  siteKey: string;
  onToken: (token: string | null) => void;
  resetRef: React.MutableRefObject<() => void>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let widgetId: string | undefined;
    let desmontado = false;
    const limparToken = () => onToken(null);

    loadTurnstile()
      .then((turnstile) => {
        if (desmontado || !containerRef.current) return;
        widgetId = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          language: "pt-br",
          size: "flexible",
          callback: onToken,
          "expired-callback": limparToken,
          "error-callback": limparToken,
          "timeout-callback": limparToken,
        });
        resetRef.current = () => {
          if (widgetId) turnstile.reset(widgetId);
        };
      })
      .catch(() => {
        if (!desmontado) setFalhou(true);
      });

    return () => {
      desmontado = true;
      resetRef.current = () => {};
      onToken(null);
      if (widgetId) window.turnstile?.remove(widgetId);
    };
  }, [siteKey, onToken, resetRef]);

  if (falhou) {
    return (
      <p className="text-sm text-status-closed">
        Não foi possível carregar a verificação de segurança. Confira a
        internet e recarregue a página.
      </p>
    );
  }

  return <div ref={containerRef} className="min-h-[65px]" />;
}
