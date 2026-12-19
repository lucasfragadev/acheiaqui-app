import { Download, Share, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  clearPwaInstallPrompt,
  getPwaInstallPrompt,
  subscribeToPwaInstallPrompt,
} from "../lib/pwaInstallPrompt";

const SESSION_DISMISSED_KEY = "acheiaqui:pwa-install-dismissed";

function isStandaloneMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator &&
      (navigator as Navigator & { standalone?: boolean }).standalone === true)
  );
}

function isIosBrowser() {
  const ua = navigator.userAgent;

  // Standard detection: iPhone, iPod and older iPad
  const isIosUA = /iPhone|iPad|iPod/i.test(ua);

  // iPadOS 13+ changes the userAgent to simulate a Mac,
  // but keeps maxTouchPoints > 1 to indicate a touchscreen
  const isIpadOS =
    /Macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1;

  return isIosUA || isIpadOS;
}

export function PwaInstallBanner() {
  const [isVisible, setIsVisible] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  const isIos = useMemo(() => {
    if (typeof window === "undefined") return false;
    return isIosBrowser();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isStandaloneMode()) return;
    if (sessionStorage.getItem(SESSION_DISMISSED_KEY) === "true") return;

    const syncInstallAvailability = () => {
      const hasPrompt = getPwaInstallPrompt() !== null;
      setIsVisible(isIos || hasPrompt);
    };

    syncInstallAvailability();
    const unsubscribe = subscribeToPwaInstallPrompt(syncInstallAvailability);

    // iOS Safari has no beforeinstallprompt, so it shows
    // the install instructions directly when showing the banner
    if (isIos) {
      setShowSteps(true);
    }

    return () => {
      unsubscribe();
    };
  }, [isIos]);

  const handleInstallClick = async () => {
    const installPrompt = getPwaInstallPrompt();

    if (!installPrompt) {
      // iOS already shows the steps automatically; desktop toggles
      if (!isIos) {
        setShowSteps((current) => !current);
      }
      return;
    }

    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    clearPwaInstallPrompt();

    if (choice.outcome === "accepted") {
      setIsVisible(false);
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem(SESSION_DISMISSED_KEY, "true");
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-x-0 bottom-[5.25rem] z-[60] px-4 pb-[env(safe-area-inset-bottom)] sm:bottom-5">
      <div className="mx-auto flex max-w-sm items-stretch overflow-hidden rounded-xl border border-gold-subtle bg-brand-shadow/95 text-content-primary shadow-brand-lg backdrop-blur-md">
        <button
          type="button"
          onClick={handleInstallClick}
          className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left active:scale-[0.99]"
          aria-label="Instalar aplicativo"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-light text-gold-highlight">
            {isIos ? <Share size={21} /> : <Download size={21} />}
          </span>

          <span className="min-w-0">
            <span className="block text-sm font-bold leading-tight">
              Instalar aplicativo
            </span>
            <span className="mt-1 block text-xs leading-snug text-content-subtitle/80">
              {showSteps
                ? isIos
                  ? 'Toque em Compartilhar e depois em "Adicionar à Tela de Início"'
                  : "Use o ícone de instalação na barra do navegador"
                : "Acesso rápido no celular"}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          className="flex w-12 shrink-0 items-center justify-center border-l border-gold-subtle/40 bg-brand-shadow/70 text-content-subtitle transition-colors hover:text-gold-highlight"
          aria-label="Fechar aviso de instalação"
        >
          <X size={19} />
        </button>
      </div>
    </div>
  );
}
