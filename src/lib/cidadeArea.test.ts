import { describe, expect, it } from "vitest";
import { enderecoDaCidade, limitesDaCidade, pontoNaCidade } from "./cidadeArea";

const aracas = {
  nome: "Araçás",
  uf: "BA",
  latitude: -12.2138,
  longitude: -38.2042,
  raio_busca_km: 5,
};

const conde = {
  nome: "Conde",
  uf: "BA",
  latitude: -11.813707146169818,
  longitude: -37.611393987981046,
  raio_busca_km: 10,
};

describe("limitesDaCidade", () => {
  it("vai o raio para cada lado a partir do centro", () => {
    const limites = limitesDaCidade(aracas);
    // 5 km of latitude ≈ 0.0449°
    expect(limites.north - aracas.latitude).toBeCloseTo(0.0449, 3);
    expect(aracas.latitude - limites.south).toBeCloseTo(0.0449, 3);
    // longitude opens a bit wider away from the equator
    expect(limites.east - aracas.longitude).toBeGreaterThan(0.0449);
    expect(aracas.longitude - limites.west).toBeCloseTo(
      limites.east - aracas.longitude,
      10,
    );
  });
});

describe("pontoNaCidade", () => {
  it("aceita o centro e um ponto a 4 km", () => {
    expect(pontoNaCidade(aracas, { lat: aracas.latitude, lng: aracas.longitude })).toBe(true);
    expect(pontoNaCidade(aracas, { lat: aracas.latitude + 0.036, lng: aracas.longitude })).toBe(true);
  });

  it("recusa um ponto a 6 km e outras cidades", () => {
    expect(pontoNaCidade(aracas, { lat: aracas.latitude + 0.054, lng: aracas.longitude })).toBe(false);
    // Feira de Santana
    expect(pontoNaCidade(aracas, { lat: -12.2664, lng: -38.9663 })).toBe(false);
    // Conde is outside Araçás, and Araçás is outside Conde
    expect(pontoNaCidade(aracas, { lat: conde.latitude, lng: conde.longitude })).toBe(false);
    expect(pontoNaCidade(conde, { lat: aracas.latitude, lng: aracas.longitude })).toBe(false);
  });
});

const componentes = (
  municipio: string,
  uf: string,
  localidade?: string,
) => [
  { long_name: "Rua Principal", short_name: "R. Principal", types: ["route"] },
  ...(localidade
    ? [{ long_name: localidade, short_name: localidade, types: ["locality", "political"] }]
    : []),
  {
    long_name: municipio,
    short_name: municipio,
    types: ["administrative_area_level_2", "political"],
  },
  { long_name: "Bahia", short_name: uf, types: ["administrative_area_level_1", "political"] },
];

describe("enderecoDaCidade", () => {
  it("aceita o município, com ou sem acento", () => {
    expect(enderecoDaCidade(componentes("Araçás", "BA"), aracas)).toBe(true);
    expect(enderecoDaCidade(componentes("Aracas", "BA"), aracas)).toBe(true);
  });

  it("aceita um distrito do município", () => {
    expect(enderecoDaCidade(componentes("Conde", "BA", "Sítio do Conde"), conde)).toBe(true);
  });

  it("recusa outro município ou outro estado", () => {
    expect(enderecoDaCidade(componentes("São Paulo", "SP"), aracas)).toBe(false);
    expect(enderecoDaCidade(componentes("Conde", "BA"), aracas)).toBe(false);
    expect(enderecoDaCidade(componentes("Conde", "PB"), conde)).toBe(false);
  });

  it("recusa endereço sem componentes", () => {
    expect(enderecoDaCidade(undefined, aracas)).toBe(false);
  });
});
