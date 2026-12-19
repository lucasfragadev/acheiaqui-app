export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type Listener = () => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<Listener>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

export function setupPwaInstallPrompt() {
  if (typeof window === "undefined") return;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notifyListeners();
  });
}

export function getPwaInstallPrompt() {
  return deferredPrompt;
}

export function clearPwaInstallPrompt() {
  deferredPrompt = null;
  notifyListeners();
}

export function subscribeToPwaInstallPrompt(listener: Listener) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}
