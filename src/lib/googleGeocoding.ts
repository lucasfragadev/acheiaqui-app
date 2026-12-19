import { loadGoogleMaps } from "./googleMaps";
import type { Cidade } from "../types/database";
import { enderecoDaCidade, normalizarNome } from "./cidadeArea";

/** The city the search is restricted to, so as not to spend queries outside it */
export type CidadeDaBusca = Pick<Cidade, "nome" | "uf">;

type GoogleAddressComponent = {
  long_name: string;
  short_name?: string;
  types: string[];
};

type GoogleGeocoderResult = {
  formatted_address?: string;
  geometry?: {
    location?: {
      lat: () => number;
      lng: () => number;
    };
  };
  address_components?: GoogleAddressComponent[];
};

export type GoogleGeocodingResult = {
  latitude: number;
  longitude: number;
  formattedAddress: string;
};

export class GoogleGeocodingError extends Error {
  status: string;

  constructor(status: string) {
    super(`Google geocoding request failed: ${status}`);
    this.name = "GoogleGeocodingError";
    this.status = status;
  }
}

export function getGoogleGeocodingErrorMessage(error: unknown) {
  if (!(error instanceof GoogleGeocodingError)) {
    return "❌ Erro ao buscar coordenadas no Google. Verifique sua conexão ou digite manualmente.";
  }

  if (error.status === "REQUEST_DENIED") {
    return "❌ O Google negou a busca de coordenadas. Verifique se a Geocoding API está habilitada e permitida na chave VITE_GOOGLE_MAPS_API_KEY.";
  }

  if (error.status === "OVER_QUERY_LIMIT") {
    return "❌ O limite de consultas do Google foi atingido. Tente novamente mais tarde.";
  }

  return `❌ Erro ao buscar coordenadas no Google (${error.status}). Digite manualmente ou tente novamente.`;
}

function buildCityScopedAddress(address: string, cidade: CidadeDaBusca) {
  const normalizedAddress = normalizarNome(address);
  const normalizedCity = normalizarNome(cidade.nome);
  const normalizedState = normalizarNome(cidade.uf);

  if (
    normalizedAddress.includes(normalizedCity) &&
    normalizedAddress.includes(normalizedState)
  ) {
    return address;
  }

  return `${address}, ${cidade.nome}, ${cidade.uf}, Brasil`;
}

/** The address coordinates, only if Google finds the address inside the city */
export async function geocodeAddress(address: string, cidade: CidadeDaBusca) {
  const google = await loadGoogleMaps();
  const geocoder = new google.maps.Geocoder();
  const scopedAddress = buildCityScopedAddress(address, cidade);

  const results = await new Promise<GoogleGeocoderResult[]>(
    (resolve, reject) => {
      geocoder.geocode(
        {
          address: scopedAddress,
          componentRestrictions: {
            country: "BR",
            administrativeArea: cidade.uf,
            locality: cidade.nome,
          },
          region: "BR",
        },
        (nextResults: GoogleGeocoderResult[] | null, status: string) => {
          if (status === "OK" && nextResults?.length) {
            resolve(nextResults);
            return;
          }

          if (status === "ZERO_RESULTS") {
            resolve([]);
            return;
          }

          reject(new GoogleGeocodingError(status));
        },
      );
    },
  );

  const result = results.find((current) =>
    enderecoDaCidade(current.address_components, cidade),
  );
  const location = result?.geometry?.location;
  if (!result || !location) return null;

  return {
    latitude: location.lat(),
    longitude: location.lng(),
    formattedAddress: result.formatted_address || scopedAddress,
  } satisfies GoogleGeocodingResult;
}
