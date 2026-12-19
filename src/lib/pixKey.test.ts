import { describe, expect, it } from "vitest";
import { isValidCnpj, isValidCpf } from "./documentos";
import { normalizePixKey, pixKeyForPayment } from "./pixKey";

describe("documentos", () => {
  it("valida CPF pelos dígitos verificadores", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("52998224724")).toBe(false);
    expect(isValidCpf("11111111111")).toBe(false);
    expect(isValidCpf("5299822472")).toBe(false);
  });

  it("valida CNPJ numérico e alfanumérico", () => {
    expect(isValidCnpj("11222333000181")).toBe(true);
    expect(isValidCnpj("11222333000180")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
    // example from the Receita Federal for the alphanumeric CNPJ
    expect(isValidCnpj("12ABC34501DE35")).toBe(true);
    expect(isValidCnpj("12ABC34501DE36")).toBe(false);
  });
});

describe("normalizePixKey", () => {
  it("CPF: só dígitos, com dígito verificador válido", () => {
    expect(normalizePixKey("cpf", " 529.982.247-25 ")).toBe("52998224725");
    // third digit 9: it used to become a mobile number
    expect(normalizePixKey("cpf", "52998224725")).toBe("52998224725");
    expect(normalizePixKey("cpf", "529.982.247-24")).toBeNull();
    expect(normalizePixKey("cpf", "abc52998224725")).toBeNull();
  });

  it("CNPJ: sem pontuação, em maiúsculas", () => {
    expect(normalizePixKey("cnpj", "11.222.333/0001-81")).toBe("11222333000181");
    expect(normalizePixKey("cnpj", "12.abc.345/01de-35")).toBe("12ABC34501DE35");
    expect(normalizePixKey("cnpj", "11.222.333/0001-80")).toBeNull();
  });

  it("celular: +55, DDD e 9 dígitos", () => {
    expect(normalizePixKey("phone", "(75) 99999-8888")).toBe("+5575999998888");
    expect(normalizePixKey("phone", "75999998888")).toBe("+5575999998888");
    expect(normalizePixKey("phone", "+55 75 99999-8888")).toBe("+5575999998888");
    // without the leading 9 (old format) and landlines do not work
    expect(normalizePixKey("phone", "557588887777")).toBeNull();
    expect(normalizePixKey("phone", "(75) 3333-4444")).toBeNull();
    expect(normalizePixKey("phone", "nome@exemplo.com")).toBeNull();
  });

  it("e-mail: em minúsculas, até 77 caracteres", () => {
    expect(normalizePixKey("email", " Loja@Exemplo.com.br ")).toBe("loja@exemplo.com.br");
    expect(normalizePixKey("email", "sem-arroba.com")).toBeNull();
    expect(normalizePixKey("email", `${"a".repeat(70)}@exemplo.com`)).toBeNull();
  });

  it("aleatória: UUID em minúsculas com hífens", () => {
    expect(normalizePixKey("random", "123E4567-E89B-12D3-A456-426614174000")).toBe(
      "123e4567-e89b-12d3-a456-426614174000",
    );
    expect(normalizePixKey("random", "123e4567e89b12d3a456426614174000")).toBe(
      "123e4567-e89b-12d3-a456-426614174000",
    );
    expect(normalizePixKey("random", "123e4567-e89b-12d3-a456")).toBeNull();
  });
});

describe("pixKeyForPayment", () => {
  it("só devolve a chave quando há tipo e a chave é válida", () => {
    expect(pixKeyForPayment({ pix_key: "75999998888", pix_key_type: "phone" })).toBe(
      "+5575999998888",
    );
    expect(pixKeyForPayment({ pix_key: "75999998888", pix_key_type: null })).toBeNull();
    expect(pixKeyForPayment({ pix_key: "557588887777", pix_key_type: "phone" })).toBeNull();
    expect(pixKeyForPayment({ pix_key: null, pix_key_type: "cpf" })).toBeNull();
  });
});
