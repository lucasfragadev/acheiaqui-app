import type { Cidade } from "../types/database";

/** What the search area needs to know about the city */
export type CidadeArea = Pick<
  Cidade,
  "nome" | "uf" | "latitude" | "longitude" | "raio_busca_km"
>;

export type LimitesDaArea = {
  north: number;
  south: number;
  east: number;
  west: number;
};

type ComponenteDeEndereco = {
  long_name: string;
  short_name?: string;
  types: string[];
};

const KM_POR_GRAU_DE_LATITUDE = 111.32;

/**
 * The city's search square: its radius on each side, from the
 * center. It is the limit of the Google suggestions and of the checkout map.
 */
export function limitesDaCidade(cidade: CidadeArea): LimitesDaArea {
  const grausLat = cidade.raio_busca_km / KM_POR_GRAU_DE_LATITUDE;
  const grausLng =
    cidade.raio_busca_km /
    (KM_POR_GRAU_DE_LATITUDE * Math.cos((cidade.latitude * Math.PI) / 180));

  return {
    north: cidade.latitude + grausLat,
    south: cidade.latitude - grausLat,
    east: cidade.longitude + grausLng,
    west: cidade.longitude - grausLng,
  };
}

export function pontoNaCidade(
  cidade: CidadeArea,
  ponto: { lat: number; lng: number },
) {
  const limites = limitesDaCidade(cidade);
  return (
    ponto.lat <= limites.north &&
    ponto.lat >= limites.south &&
    ponto.lng <= limites.east &&
    ponto.lng >= limites.west
  );
}

export function normalizarNome(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Whether the Google address belongs to the city's municipality. It checks the municipality
 * (administrative_area_level_2) and also the locality, so that a district
 * (for example, Sítio do Conde) counts as its own city.
 */
export function enderecoDaCidade(
  componentes: ComponenteDeEndereco[] | undefined,
  cidade: Pick<Cidade, "nome" | "uf">,
) {
  const nomes = (tipo: string) =>
    (componentes ?? [])
      .filter((componente) => componente.types.includes(tipo))
      .map((componente) => normalizarNome(componente.long_name));

  const nomeCidade = normalizarNome(cidade.nome);
  const daCidade =
    nomes("administrative_area_level_2").includes(nomeCidade) ||
    nomes("locality").includes(nomeCidade);

  const uf = (componentes ?? []).find((componente) =>
    componente.types.includes("administrative_area_level_1"),
  );
  const daUf =
    normalizarNome(uf?.short_name ?? "") === normalizarNome(cidade.uf);

  return daCidade && daUf;
}
