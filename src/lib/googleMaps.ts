const GOOGLE_MAPS_SCRIPT_ID = "google-maps-js";
const GOOGLE_MAPS_CALLBACK = "__acheiAquiGoogleMapsReady";

type GoogleMapsGlobal = typeof google;

declare global {
  interface Window {
    google?: GoogleMapsGlobal;
    __acheiAquiGoogleMapsReady?: () => void;
  }
}

let googleMapsPromise: Promise<GoogleMapsGlobal> | null = null;

export function hasGoogleMapsKey() {
  return Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
}

export function loadGoogleMaps() {
  if (window.google?.maps) {
    return Promise.resolve(window.google);
  }

  if (googleMapsPromise) {
    return googleMapsPromise;
  }

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return Promise.reject(new Error("Missing Google Maps API key"));
  }

  googleMapsPromise = new Promise((resolve, reject) => {
    window[GOOGLE_MAPS_CALLBACK] = () => {
      if (window.google?.maps) {
        resolve(window.google);
        return;
      }

      reject(new Error("Google Maps did not load"));
    };

    const currentScript = document.getElementById(GOOGLE_MAPS_SCRIPT_ID);
    if (currentScript) return;

    const script = document.createElement("script");
    const params = new URLSearchParams({
      key: apiKey,
      libraries: "places",
      language: "pt-BR",
      region: "BR",
      loading: "async",
      callback: GOOGLE_MAPS_CALLBACK,
    });

    script.id = GOOGLE_MAPS_SCRIPT_ID;
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.onerror = () => reject(new Error("Failed to load Google Maps"));

    document.head.appendChild(script);
  });

  return googleMapsPromise;
}
