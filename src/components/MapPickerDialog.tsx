import { useEffect, useRef, useState } from "react";
import { Check, Crosshair, Loader2, MapPin, X } from "lucide-react";
import { loadGoogleMaps } from "../lib/googleMaps";
import {
  enderecoDaCidade,
  limitesDaCidade,
  pontoNaCidade,
  type CidadeArea,
} from "../lib/cidadeArea";

export type PickedLocation = {
  lat: number;
  lng: number;
  label?: string;
  neighborhood?: string;
};

type MapPickerDialogProps = {
  open: boolean;
  onClose: () => void;
  onConfirm: (location: PickedLocation) => void;
  initial?: { lat: number; lng: number } | null;
  /** Where the map opens when there is no point yet: the store or the city center */
  fallbackCenter: { lat: number; lng: number };
  /** The map stays within the city area and only accepts points inside it */
  cidade: CidadeArea;
};

type GoogleAddressComponent = {
  long_name: string;
  short_name?: string;
  types: string[];
};

type GoogleGeocoderResult = {
  formatted_address?: string;
  address_components?: GoogleAddressComponent[];
};

function getAddressComponent(
  components: GoogleAddressComponent[] | undefined,
  type: string,
) {
  return components?.find((component) => component.types.includes(type))
    ?.long_name;
}

function formatReverseAddress(result: GoogleGeocoderResult, fallback: string) {
  const route = getAddressComponent(result.address_components, "route");
  const number = getAddressComponent(
    result.address_components,
    "street_number",
  );

  if (route) {
    return [route, number].filter(Boolean).join(", ");
  }

  return (
    result.formatted_address?.split(",").slice(0, 2).join(",").trim() ||
    fallback
  );
}

function extractNeighborhood(result: GoogleGeocoderResult) {
  return (
    getAddressComponent(result.address_components, "sublocality_level_1") ||
    getAddressComponent(result.address_components, "sublocality") ||
    getAddressComponent(result.address_components, "neighborhood") ||
    getAddressComponent(
      result.address_components,
      "administrative_area_level_4",
    ) ||
    ""
  );
}

export function MapPickerDialog({
  open,
  onClose,
  onConfirm,
  initial,
  fallbackCenter,
  cidade,
}: MapPickerDialogProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const listenersRef = useRef<google.maps.MapsEventListener[]>([]);
  const reverseTimerRef = useRef<number | null>(null);
  // Only the most recent query counts; a late response is ignored
  const reverseRequestRef = useRef(0);
  const [selected, setSelected] = useState<PickedLocation | null>(null);
  // The point's address according to Google; undefined while it is not known
  const [componentesDoPonto, setComponentesDoPonto] = useState<
    GoogleAddressComponent[] | undefined
  >();
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [loadingMap, setLoadingMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const [mapError, setMapError] = useState("");

  useEffect(() => {
    if (!open) return;

    // Opens at the already chosen point, the store or the center, whichever is inside the area
    const centro = { lat: cidade.latitude, lng: cidade.longitude };
    const start =
      [initial, fallbackCenter].find(
        (ponto): ponto is { lat: number; lng: number } =>
          Boolean(ponto) && pontoNaCidade(cidade, ponto!),
      ) ?? centro;
    setSelected(start);
    setMapError("");
    setLoadingMap(true);

    const timer = window.setTimeout(() => {
      if (!containerRef.current || mapRef.current) return;

      loadGoogleMaps()
        .then((google) => {
          if (!containerRef.current || mapRef.current) return;

          const map = new google.maps.Map(containerRef.current, {
            center: start,
            zoom: initial ? 17 : 15,
            fullscreenControl: false,
            mapTypeControl: false,
            streetViewControl: false,
            mapTypeId: "hybrid",
            restriction: {
              latLngBounds: limitesDaCidade(cidade),
              strictBounds: false,
            },
          });

          const marker = new google.maps.Marker({
            position: start,
            map,
            draggable: true,
            title: "Ponto de entrega",
          });

          mapRef.current = map;
          markerRef.current = marker;
          geocoderRef.current = new google.maps.Geocoder();

          const updatePoint = (lat: number, lng: number) => {
            setSelected({ lat, lng });
            // Outside the area it does not query Google: the point is already rejected
            if (pontoNaCidade(cidade, { lat, lng })) {
              scheduleReverseGeocode(lat, lng);
            } else {
              cancelReverseGeocode();
            }
          };

          listenersRef.current = [
            marker.addListener("dragend", () => {
              const latLng = marker.getPosition();
              if (!latLng) return;
              updatePoint(latLng.lat(), latLng.lng());
            }),
            map.addListener("click", (event: google.maps.MapMouseEvent) => {
              if (!event.latLng) return;
              marker.setPosition(event.latLng);
              updatePoint(event.latLng.lat(), event.latLng.lng());
            }),
          ];

          updatePoint(start.lat, start.lng);
        })
        .catch(() => {
          setMapError("Não foi possível carregar o Google Maps.");
        })
        .finally(() => {
          setLoadingMap(false);
        });
    }, 50);

    return () => window.clearTimeout(timer);
  }, [cidade, fallbackCenter, initial, open]);

  useEffect(() => {
    if (open) return;

    if (reverseTimerRef.current) {
      window.clearTimeout(reverseTimerRef.current);
      reverseTimerRef.current = null;
    }

    listenersRef.current.forEach((listener) => listener.remove?.());
    listenersRef.current = [];
    markerRef.current?.setMap?.(null);
    mapRef.current = null;
    markerRef.current = null;
    geocoderRef.current = null;
    setSelected(null);
    setComponentesDoPonto(undefined);
    setLoadingAddress(false);
    setLoadingMap(false);
    setLocating(false);
    setMapError("");
  }, [open]);

  function cancelReverseGeocode() {
    reverseRequestRef.current += 1;
    if (reverseTimerRef.current) {
      window.clearTimeout(reverseTimerRef.current);
      reverseTimerRef.current = null;
    }
    setLoadingAddress(false);
  }

  function scheduleReverseGeocode(lat: number, lng: number) {
    if (reverseTimerRef.current) {
      window.clearTimeout(reverseTimerRef.current);
    }

    const request = ++reverseRequestRef.current;
    setComponentesDoPonto(undefined);
    setLoadingAddress(true);
    reverseTimerRef.current = window.setTimeout(() => {
      const fallback = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
      const geocoder = geocoderRef.current;

      if (!geocoder) {
        setSelected({ lat, lng, label: fallback });
        setLoadingAddress(false);
        return;
      }

      geocoder.geocode(
        { location: { lat, lng }, region: "BR" },
        (results: GoogleGeocoderResult[] | null, status: string) => {
          if (request !== reverseRequestRef.current) return;

          if (status === "OK" && results?.[0]) {
            setSelected({
              lat,
              lng,
              label: formatReverseAddress(results[0], fallback),
              neighborhood: extractNeighborhood(results[0]),
            });
            setComponentesDoPonto(results[0].address_components ?? []);
          } else {
            setSelected({ lat, lng, label: fallback });
          }

          setLoadingAddress(false);
        },
      );
    }, 450);
  }

  function useCurrentLocation() {
    if (!navigator.geolocation || !mapRef.current || !markerRef.current) {
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const latLng = { lat: latitude, lng: longitude };
        mapRef.current?.setCenter(latLng);
        mapRef.current?.setZoom(17);
        markerRef.current?.setPosition(latLng);
        setSelected({ lat: latitude, lng: longitude });
        if (pontoNaCidade(cidade, latLng)) {
          scheduleReverseGeocode(latitude, longitude);
        } else {
          cancelReverseGeocode();
        }
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  if (!open) return null;

  const foraDaCidade =
    selected != null &&
    (!pontoNaCidade(cidade, selected) ||
      (componentesDoPonto !== undefined &&
        !enderecoDaCidade(componentesDoPonto, cidade)));

  return (
    <div className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-gold-subtle bg-brand-shadow text-content-primary shadow-2xl sm:rounded-3xl">
        <header className="flex items-center justify-between border-b border-gold-subtle/40 px-4 py-3">
          <div className="flex items-center gap-2 font-extrabold">
            <MapPin size={18} className="text-gold-base" />
            Escolher ponto no mapa
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-base text-content-primary"
            aria-label="Fechar mapa"
          >
            <X size={18} />
          </button>
        </header>

        <div className="relative h-[360px] w-full bg-brand-base">
          <div ref={containerRef} className="h-full w-full" />
          {loadingMap && (
            <div className="absolute inset-0 flex items-center justify-center bg-brand-base text-sm text-content-subtitle">
              <Loader2 size={16} className="mr-2 animate-spin" />
              Carregando mapa...
            </div>
          )}
          {mapError && (
            <div className="absolute inset-0 flex items-center justify-center bg-brand-base px-6 text-center text-sm text-content-subtitle">
              {mapError}
            </div>
          )}
        </div>

        <div className="space-y-3 border-t border-gold-subtle/40 p-4">
          <div className="flex min-h-12 items-start gap-2 text-sm text-content-subtitle">
            <MapPin size={16} className="mt-0.5 shrink-0 text-gold-base" />
            <p className="flex-1">
              {loadingAddress ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 size={13} className="animate-spin" />
                  Buscando endereço do ponto...
                </span>
              ) : foraDaCidade ? (
                <span className="text-status-closed">
                  Esse ponto fica fora de {cidade.nome}. Escolha um ponto na
                  cidade.
                </span>
              ) : (
                selected?.label || "Toque no mapa ou arraste o pino."
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={useCurrentLocation}
              disabled={locating || loadingMap || Boolean(mapError)}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-gold-subtle text-sm font-bold text-content-primary disabled:opacity-70"
            >
              {locating ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Crosshair size={16} />
              )}
              Local
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-2xl border border-gold-subtle text-sm font-bold text-content-primary"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={
                !selected ||
                foraDaCidade ||
                loadingAddress ||
                loadingMap ||
                Boolean(mapError)
              }
              onClick={() => selected && !foraDaCidade && onConfirm(selected)}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-gold-gradient text-sm font-bold text-brand-shadow disabled:opacity-70"
            >
              <Check size={16} />
              Usar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
