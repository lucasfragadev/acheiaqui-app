import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppRouter } from "./router/AppRouter.tsx";
import { QueryClientProvider } from "@tanstack/react-query";
import { FeedbackProvider } from "./contexts/FeedbackContext";
import { CidadeProvider } from "./contexts/CidadeContext";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { registerSW } from "virtual:pwa-register";
import { initMetaPixel } from "./lib/metaPixel.ts";
import { setupPwaInstallPrompt } from "./lib/pwaInstallPrompt.ts";
import { queryClient } from "./lib/queryClient.ts";
import "./index.css";
import "./components/transitions/PageTransition.css";

setupPwaInstallPrompt();

// Safari on iOS ignores user-scalable=no; blocking pinch keeps the installed-app feel.
for (const gesture of ["gesturestart", "gesturechange"]) {
  document.addEventListener(gesture, (event) => event.preventDefault());
}

if (import.meta.env.DEV && "serviceWorker" in navigator) {
  void navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => void registration.unregister());
  });

  if ("caches" in window) {
    void caches.keys().then((keys) => {
      keys.forEach((key) => void caches.delete(key));
    });
  }
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      void updateSW(true);
    },
  });
}

initMetaPixel();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <FeedbackProvider>
          <CidadeProvider>
            <AppRouter />
          </CidadeProvider>
        </FeedbackProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
