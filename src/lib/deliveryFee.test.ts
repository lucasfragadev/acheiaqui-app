import { describe, expect, it } from "vitest";
import {
  calculateDeliveryFeeForDistance,
  calculateDeliveryFeeResult,
} from "./deliveryFee";

const semFaixas = {
  delivery_fee: 5,
  delivery_fee_second_range_km: null,
  delivery_fee_second_range_fee: null,
  delivery_fee_third_range_fee: null,
  delivery_max_distance_km: null,
};

const comFaixas = {
  delivery_fee: 5,
  delivery_fee_second_range_km: 6,
  delivery_fee_second_range_fee: 8,
  delivery_fee_third_range_fee: 12,
  delivery_max_distance_km: 10,
};

describe("calculateDeliveryFeeForDistance", () => {
  it.each([
    [0, 5],
    [3, 5],
    [3.01, 8],
    [6, 8],
    [6.01, 12],
    [10, 12],
  ])("com faixas, %s km custa R$ %s", (distanceKm, fee) => {
    expect(calculateDeliveryFeeForDistance({ settings: comFaixas, distanceKm })).toEqual({
      fee,
      isAvailable: true,
    });
  });

  it("acima do raio máximo, a entrega fica indisponível", () => {
    expect(
      calculateDeliveryFeeForDistance({ settings: comFaixas, distanceKm: 10.01 }),
    ).toEqual({ fee: 5, isAvailable: false });
  });

  it("sem faixas, cobra sempre a taxa base", () => {
    expect(calculateDeliveryFeeForDistance({ settings: semFaixas, distanceKm: 25 })).toEqual({
      fee: 5,
      isAvailable: true,
    });
  });

  it("com faixa incompleta, cobra a taxa base", () => {
    expect(
      calculateDeliveryFeeForDistance({
        settings: { ...comFaixas, delivery_fee_third_range_fee: null },
        distanceKm: 8,
      }),
    ).toEqual({ fee: 5, isAvailable: true });
  });

  it("o raio máximo vale mesmo sem faixas", () => {
    expect(
      calculateDeliveryFeeForDistance({
        settings: { ...semFaixas, delivery_max_distance_km: 4 },
        distanceKm: 4.5,
      }),
    ).toEqual({ fee: 5, isAvailable: false });
  });

  it("aceita valores numéricos vindos como texto do banco", () => {
    expect(
      calculateDeliveryFeeForDistance({
        settings: {
          ...comFaixas,
          delivery_fee: "5" as unknown as number,
          delivery_fee_third_range_fee: "12.5" as unknown as number,
        },
        distanceKm: 7,
      }),
    ).toEqual({ fee: 12.5, isAvailable: true });
  });
});

describe("calculateDeliveryFeeResult", () => {
  const comercio = { latitude: -12.2, longitude: -38.2 };

  it("sem coordenadas da loja ou do cliente, cobra a taxa base e permite a entrega", () => {
    for (const args of [
      { comercio: null, deliveryLatitude: -12.2, deliveryLongitude: -38.2 },
      { comercio: { latitude: null, longitude: null }, deliveryLatitude: -12.2, deliveryLongitude: -38.2 },
      { comercio, deliveryLatitude: null, deliveryLongitude: null },
    ]) {
      expect(calculateDeliveryFeeResult({ settings: comFaixas, ...args })).toEqual({
        fee: 5,
        isAvailable: true,
      });
    }
  });

  it("com coordenadas, calcula pela distância em linha reta", () => {
    // ~0.05° of latitude ≈ 5.6 km: 2nd tier
    expect(
      calculateDeliveryFeeResult({
        settings: comFaixas,
        comercio,
        deliveryLatitude: -12.25,
        deliveryLongitude: -38.2,
      }),
    ).toEqual({ fee: 8, isAvailable: true });
  });
});
