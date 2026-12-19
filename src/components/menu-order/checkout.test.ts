import { describe, expect, it } from "vitest";
import { availablePaymentMethods, defaultMenuOrderSettings } from "./checkout";

describe("availablePaymentMethods", () => {
  const settings = {
    ...defaultMenuOrderSettings,
    payment_methods: ["money", "card_on_delivery", "pix"],
  };

  it("mostra o Pix quando a chave tem tipo e é válida", () => {
    expect(
      availablePaymentMethods({ ...settings, pix_key: "75999998888", pix_key_type: "phone" }),
    ).toEqual(["money", "card_on_delivery", "pix"]);
  });

  it("esconde o Pix quando a chave não tem tipo", () => {
    expect(
      availablePaymentMethods({ ...settings, pix_key: "557588887777", pix_key_type: null }),
    ).toEqual(["money", "card_on_delivery"]);
  });

  it("esconde o Pix quando não há chave", () => {
    expect(availablePaymentMethods(settings)).toEqual(["money", "card_on_delivery"]);
  });
});
