import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const CONSENT_STORAGE_KEY = "lgpd_consent";

type ConsentState = {
  accepted: boolean;
  timestamp: string;
};

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const consent = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!consent) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  const save = (accepted: boolean) => {
    const consent: ConsentState = {
      accepted,
      timestamp: new Date().toISOString(),
    };

    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent));
    } catch {
      // If storage is blocked, keep the UX moving and respect the session choice.
    }

    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Aviso de privacidade e cookies"
      className="fixed inset-x-0 bottom-0 z-[70] border-t border-[rgba(217,194,129,0.30)] bg-brand-gradient-linear shadow-brand-lg"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl font-sans text-sm leading-relaxed text-content-subtitle">
          Usamos cookies e tecnologias similares para melhorar sua experiência e
          apoiar métricas do app. Consulte nossa{" "}
          <Link
            to="/politica-de-privacidade"
            className="text-gold-highlight underline underline-offset-2 transition-colors hover:text-gold-base"
          >
            Política de Privacidade
          </Link>{" "}
          e nossos{" "}
          <Link
            to="/termos-de-uso"
            className="text-gold-highlight underline underline-offset-2 transition-colors hover:text-gold-base"
          >
            Termos de Uso
          </Link>
          .
        </p>

        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            onClick={() => save(false)}
            className="rounded-lg border border-[rgba(217,194,129,0.30)] px-4 py-2 font-sans text-sm font-medium text-content-muted transition-colors hover:border-[rgba(217,194,129,0.60)] hover:text-content-subtitle"
          >
            Recusar
          </button>
          <button
            type="button"
            onClick={() => save(true)}
            className="rounded-lg bg-gold-gradient px-5 py-2 font-sans text-sm font-semibold text-brand-shadow shadow-gold transition-shadow hover:shadow-gold-lg"
          >
            Aceitar e continuar
          </button>
        </div>
      </div>
    </div>
  );
}
