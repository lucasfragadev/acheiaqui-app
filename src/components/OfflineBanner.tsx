import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const isOnline = () => navigator.onLine;

/**
 * "No connection" strip. It sits in the page flow, above everything, so as not to
 * cover the fixed headers, the bottom bar or the cart. React Query
 * already pauses and resumes queries by itself; here the person is only notified.
 */
export function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, isOnline);

  // The live region always exists, so the screen reader announces when the
  // content appears.
  return (
    <div role="status" aria-live="polite">
      {!online && (
        <div className="flex items-center justify-center gap-2 border-b border-gold-subtle bg-brand-shadow px-4 py-2 text-center text-xs font-semibold leading-snug text-content-subtitle">
          <WifiOff size={15} className="shrink-0 text-gold-highlight" aria-hidden="true" />
          <span>Sem conexão. Algumas informações podem estar desatualizadas.</span>
        </div>
      )}
    </div>
  );
}
