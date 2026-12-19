const META_PIXEL_ID = "1288032519464204";
const META_PIXEL_SCRIPT_ID = "meta-pixel-script";
const META_PIXEL_SCRIPT_SRC = "https://connect.facebook.net/en_US/fbevents.js";

type MetaPixelCommand = "init" | "track" | "trackCustom";
type MetaPixelQueue = unknown[][];
type MetaPixelFunction = {
  (...args: [MetaPixelCommand, string, Record<string, unknown>?]): void;
  callMethod?: (...args: unknown[]) => void;
  loaded?: boolean;
  push: MetaPixelFunction;
  queue: MetaPixelQueue;
  version?: string;
};

declare global {
  interface Window {
    fbq?: MetaPixelFunction;
    _fbq?: MetaPixelFunction;
  }
}

let initialized = false;

function createFbqStub() {
  if (window.fbq) return window.fbq;

  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) {
      fbq.callMethod(...args);
      return;
    }

    fbq.queue.push(args);
  } as MetaPixelFunction;

  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];

  window.fbq = fbq;
  window._fbq = fbq;

  return fbq;
}

export function initMetaPixel() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  const fbq = createFbqStub();

  if (!document.getElementById(META_PIXEL_SCRIPT_ID)) {
    const script = document.createElement("script");
    script.id = META_PIXEL_SCRIPT_ID;
    script.async = true;
    script.src = META_PIXEL_SCRIPT_SRC;
    document.head.appendChild(script);
  }

  if (!initialized) {
    fbq("init", META_PIXEL_ID);
    fbq("track", "PageView");
    initialized = true;
  }
}

export function trackMetaPixel(
  event: string,
  params?: Record<string, unknown>,
) {
  initMetaPixel();
  if (typeof window === "undefined") return;
  window.fbq?.("track", event, params);
}

export function trackCustomMetaPixel(
  event: string,
  params?: Record<string, unknown>,
) {
  initMetaPixel();
  if (typeof window === "undefined") return;
  window.fbq?.("trackCustom", event, params);
}
