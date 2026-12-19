import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Map, MapPin, Search } from "lucide-react";
import { loadGoogleMaps } from "../lib/googleMaps";
import { useDebounce } from "../hooks/useDebounce";
import { MapPickerDialog } from "./MapPickerDialog";
import type { PickedLocation } from "./MapPickerDialog";
import {
  enderecoDaCidade,
  limitesDaCidade,
  type CidadeArea,
} from "../lib/cidadeArea";

type AddressAutocompleteProps = {
  value: string;
  onAddressChange: (value: string) => void;
  onNeighborhoodChange: (value: string) => void;
  selectedLocation?: { lat: number; lng: number } | null;
  onLocationChange?: (location: { lat: number; lng: number } | null) => void;
  /**
   * The store's city. The Google search is restricted to its area, so as not to
   * spend queries outside the city; without it (still loading), there is no search.
   */
  cidade: CidadeArea | null;
  locationBias?: {
    lat: number;
    lng: number;
  } | null;
};

type GooglePrediction = {
  place_id: string;
  description: string;
  structured_formatting?: {
    main_text?: string;
    secondary_text?: string;
  };
};

type GoogleAddressComponent = {
  long_name: string;
  short_name: string;
  types: string[];
};

type GooglePlaceDetails = {
  formatted_address?: string;
  geometry?: {
    location?: {
      lat: () => number;
      lng: () => number;
    };
  };
  address_components?: GoogleAddressComponent[];
};

function getAddressComponent(
  components: GoogleAddressComponent[] | undefined,
  type: string,
) {
  return components?.find((component) => component.types.includes(type))
    ?.long_name;
}

function formatPlaceAddress(place: GooglePlaceDetails) {
  const route = getAddressComponent(place.address_components, "route");
  const number = getAddressComponent(
    place.address_components,
    "street_number",
  );

  if (route) {
    return [route, number].filter(Boolean).join(", ");
  }

  return place.formatted_address?.split(",").slice(0, 2).join(",").trim() || "";
}

function extractNeighborhood(place: GooglePlaceDetails) {
  return (
    getAddressComponent(place.address_components, "sublocality_level_1") ||
    getAddressComponent(place.address_components, "sublocality") ||
    getAddressComponent(place.address_components, "neighborhood") ||
    getAddressComponent(place.address_components, "administrative_area_level_4") ||
    ""
  );
}

function getPredictionPrimary(prediction: GooglePrediction) {
  return (
    prediction.structured_formatting?.main_text ||
    prediction.description.split(",")[0]
  );
}

function getPredictionSecondary(prediction: GooglePrediction) {
  return (
    prediction.structured_formatting?.secondary_text ||
    prediction.description.split(",").slice(1).join(",").trim()
  );
}

export function AddressAutocomplete({
  value,
  onAddressChange,
  onNeighborhoodChange,
  selectedLocation,
  onLocationChange,
  cidade,
  locationBias,
}: AddressAutocompleteProps) {
  // Where the map opens: at the store; without its coordinates, at the city center.
  // Memoized by the numbers, so the open map does not restart on every render.
  const centerLat = locationBias?.lat ?? cidade?.latitude;
  const centerLng = locationBias?.lng ?? cidade?.longitude;
  const center = useMemo(
    () =>
      centerLat != null && centerLng != null
        ? { lat: centerLat, lng: centerLng }
        : null,
    [centerLat, centerLng],
  );
  const [results, setResults] = useState<GooglePrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [message, setMessage] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const placesDivRef = useRef<HTMLDivElement | null>(null);
  const suppressNextSearchRef = useRef(false);
  const lastAutoSearchRef = useRef("");
  const debouncedValue = useDebounce(value, 450);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, []);

  const searchAddress = useCallback(async (
    searchValue = value,
    showShortMessage = true,
  ) => {
    const query = searchValue.trim();
    if (!cidade) return;

    if (query.length < 3) {
      if (showShortMessage) {
        setMessage("Digite pelo menos 3 caracteres para buscar.");
      }
      setResults([]);
      setOpen(false);
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const google = await loadGoogleMaps();
      const service = new google.maps.places.AutocompleteService();
      sessionTokenRef.current =
        sessionTokenRef.current ||
        new google.maps.places.AutocompleteSessionToken();

      const request: google.maps.places.AutocompletionRequest = {
        input: `${query}, ${cidade.nome}, ${cidade.uf}`,
        // A restriction, not a preference: Google only suggests inside the area
        locationRestriction: limitesDaCidade(cidade),
        sessionToken: sessionTokenRef.current,
      };

      const nextResults = await new Promise<GooglePrediction[]>(
        (resolve, reject) => {
          service.getPlacePredictions(
            request,
            (predictions: GooglePrediction[] | null, status: string) => {
              if (status === google.maps.places.PlacesServiceStatus.OK) {
                resolve(predictions || []);
                return;
              }

              if (
                status === google.maps.places.PlacesServiceStatus.ZERO_RESULTS
              ) {
                resolve([]);
                return;
              }

              reject(new Error("Google Places request failed"));
            },
          );
        },
      );

      setResults(nextResults);
      setOpen(nextResults.length > 0);
      setMessage(
        nextResults.length
          ? ""
          : "Endereço não encontrado no Google. Você pode usar o texto digitado.",
      );
    } catch {
      setResults([]);
      setOpen(false);
      setMessage(
        "Não foi possível buscar agora. Continue preenchendo manualmente.",
      );
    } finally {
      setLoading(false);
    }
  }, [cidade, value]);

  useEffect(() => {
    const query = debouncedValue.trim();

    if (suppressNextSearchRef.current) {
      suppressNextSearchRef.current = false;
      return;
    }

    if (query.length < 3 || query === lastAutoSearchRef.current) {
      return;
    }

    lastAutoSearchRef.current = query;
    void searchAddress(query, false);
  }, [debouncedValue, searchAddress]);

  async function pickResult(result: GooglePrediction) {
    if (!cidade) return;
    setLoading(true);

    try {
      const google = await loadGoogleMaps();
      placesDivRef.current =
        placesDivRef.current || document.createElement("div");
      const service = new google.maps.places.PlacesService(
        placesDivRef.current,
      );

      const place = await new Promise<GooglePlaceDetails>((resolve, reject) => {
        service.getDetails(
          {
            placeId: result.place_id,
            fields: ["formatted_address", "geometry", "address_components"],
            sessionToken: sessionTokenRef.current ?? undefined,
          },
          (details: GooglePlaceDetails | null, status: string) => {
            if (
              status === google.maps.places.PlacesServiceStatus.OK &&
              details
            ) {
              resolve(details);
              return;
            }

            reject(new Error("Google Place Details request failed"));
          },
        );
      });

      // A piece of a neighboring city may fall inside the area
      if (!enderecoDaCidade(place.address_components, cidade)) {
        sessionTokenRef.current = null;
        setOpen(false);
        setMessage(
          `Esse endereço não é de ${cidade.nome}. Escolha um endereço da cidade.`,
        );
        return;
      }

      const location = place.geometry?.location;
      const formattedAddress = formatPlaceAddress(place) || result.description;
      suppressNextSearchRef.current = true;
      onAddressChange(formattedAddress);

      if (location) {
        onLocationChange?.({
          lat: location.lat(),
          lng: location.lng(),
        });
      }

      const neighborhood = extractNeighborhood(place);
      if (neighborhood) {
        onNeighborhoodChange(neighborhood);
      }

      sessionTokenRef.current = null;
      setOpen(false);
      setMessage("");
    } catch {
      setMessage("Não foi possível usar este endereço. Tente outro resultado.");
    } finally {
      setLoading(false);
    }
  }

  function useTypedAddress() {
    setResults([]);
    setOpen(false);
    setMessage("Endereço mantido como digitado.");
  }

  function pickMapLocation(location: PickedLocation) {
    if (location.label) {
      suppressNextSearchRef.current = true;
      onAddressChange(location.label);
    }

    if (location.neighborhood) {
      onNeighborhoodChange(location.neighborhood);
    }

    onLocationChange?.({ lat: location.lat, lng: location.lng });
    setMapOpen(false);
    setResults([]);
    setOpen(false);
    setMessage("Ponto escolhido no mapa.");
  }

  return (
    <div ref={wrapRef} className="relative">
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(event) => {
            onAddressChange(event.target.value);
            onLocationChange?.(null);
            setMessage("");
            setResults([]);
            setOpen(false);
          }}
          onFocus={() => results.length > 0 && setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void searchAddress();
            }
          }}
          placeholder="Rua, numero e complemento"
          autoComplete="off"
          className="h-12 min-w-0 flex-1 rounded-2xl border border-gray-200 px-4 outline-none focus:border-orange-400"
        />
        <button
          type="button"
          onClick={() => void searchAddress()}
          disabled={loading || !cidade}
          className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-gold-gradient px-4 text-sm font-bold text-brand-shadow disabled:opacity-70"
        >
          {loading ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Search size={16} />
          )}
          Buscar
        </button>
      </div>

      <button
        type="button"
        onClick={() => setMapOpen(true)}
        disabled={!center}
        className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#d9c281]/60 bg-[#d9c281]/10 text-sm font-bold text-[#efe1b8] disabled:opacity-70"
      >
        <Map size={16} />
        Escolher no mapa
        {selectedLocation ? (
          <span className="rounded-full bg-[#d9c281]/20 px-2 py-0.5 text-[11px]">
            ponto definido
          </span>
        ) : null}
      </button>

      {message ? (
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium text-[#e9ddc3]">
          <span>{message}</span>
          {message.includes("Google") ? (
            <button
              type="button"
              onClick={useTypedAddress}
              className="rounded-full border border-[#d9c281]/50 px-2 py-0.5 text-[#efe1b8]"
            >
              Usar assim
            </button>
          ) : null}
        </div>
      ) : null}

      {open && results.length > 0 ? (
        <div className="absolute left-0 right-0 z-[9999] mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#d9c281]/40 bg-[#f8f8f2] text-[#011c40] shadow-2xl">
          {results.map((result) => (
            <button
              key={result.place_id}
              type="button"
              onClick={() => void pickResult(result)}
              className="flex w-full items-start gap-3 border-b border-[#d9c281]/25 px-4 py-3 text-left text-sm transition last:border-0 hover:bg-[#efe1b8]/55"
            >
              <MapPin size={16} className="mt-0.5 shrink-0 text-[#b8a060]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-[#011c40]">
                  {getPredictionPrimary(result)}
                </span>
                <span className="block truncate text-xs text-[#4b5563]">
                  {getPredictionSecondary(result)}
                </span>
              </span>
            </button>
          ))}
          <div className="px-4 py-2 text-right text-[11px] font-semibold text-[#6b7280]">
            Dados Google Maps
          </div>
        </div>
      ) : null}

      {cidade && center ? (
        <MapPickerDialog
          open={mapOpen}
          onClose={() => setMapOpen(false)}
          initial={selectedLocation}
          fallbackCenter={center}
          cidade={cidade}
          onConfirm={pickMapLocation}
        />
      ) : null}
    </div>
  );
}
