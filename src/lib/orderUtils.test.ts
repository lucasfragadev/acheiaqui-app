import { describe, expect, it } from "vitest";
import {
  crc16Ccitt,
  createPixPayload,
  isOrderIdConflict,
  nextOrderAttempt,
  trackingRefreshMs,
} from "./orderUtils";

describe("trackingRefreshMs", () => {
  it("pedido terminado não é mais conferido", () => {
    expect(trackingRefreshMs("delivered", true)).toBeNull();
    expect(trackingRefreshMs("canceled", false)).toBeNull();
  });

  it("com tempo real a conferência é só reserva; sem ele, mais frequente", () => {
    expect(trackingRefreshMs("preparing", true)).toBe(60_000);
    expect(trackingRefreshMs("preparing", false)).toBe(10_000);
  });

  it("enquanto o pedido não carregou, continua tentando", () => {
    expect(trackingRefreshMs(undefined, false)).toBe(10_000);
  });
});

describe("isOrderIdConflict", () => {
  it("só a chave repetida (23505) troca o id da próxima tentativa", () => {
    expect(isOrderIdConflict({ code: "23505", message: "duplicate key" })).toBe(true);
    expect(isOrderIdConflict({ code: "57014", message: "statement timeout" })).toBe(false);
    expect(isOrderIdConflict(new TypeError("Failed to fetch"))).toBe(false);
    expect(isOrderIdConflict(null)).toBe(false);
  });
});

describe("nextOrderAttempt", () => {
  let n = 0;
  const newId = () => `id-${++n}`;

  it("primeira tentativa ganha um id novo", () => {
    expect(nextOrderAttempt(null, "carrinho-a", newId)).toEqual({ id: "id-1", signature: "carrinho-a" });
  });

  it("reenvio do mesmo conteúdo reusa o id (o servidor devolve o pedido já gravado)", () => {
    const primeira = nextOrderAttempt(null, "carrinho-b", newId);
    expect(nextOrderAttempt(primeira, "carrinho-b", newId).id).toBe(primeira.id);
  });

  it("conteúdo diferente é outro pedido, com id novo", () => {
    const primeira = nextOrderAttempt(null, "carrinho-c", newId);
    const outra = nextOrderAttempt(primeira, "carrinho-c-com-mais-um-item", newId);
    expect(outra.id).not.toBe(primeira.id);
    expect(outra.signature).toBe("carrinho-c-com-mais-um-item");
  });
});

/** Reads the EMV fields (2-digit id, 2-digit length, value). */
function parseEmv(payload: string) {
  const fields: Record<string, string> = {};
  let index = 0;
  while (index < payload.length) {
    const id = payload.slice(index, index + 2);
    const length = Number(payload.slice(index + 2, index + 4));
    fields[id] = payload.slice(index + 4, index + 4 + length);
    index += 4 + length;
  }
  return fields;
}

describe("crc16Ccitt", () => {
  it("bate com o valor de referência do CRC-16/CCITT-FALSE", () => {
    expect(crc16Ccitt("123456789")).toBe("29B1");
  });

  it("bate com o exemplo do manual do BR Code do Banco Central", () => {
    const semCrc =
      "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-426655440000" +
      "5204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304";
    expect(crc16Ccitt(semCrc)).toBe("1D3D");
  });
});

describe("createPixPayload", () => {
  const payload = createPixPayload({
    pixKey: "+5575999998888",
    amount: 42.5,
    merchantName: "Açaí da Praça & Cia — Araçás",
    merchantCity: "Araçás",
    txid: "pedido-1",
  });
  const fields = parseEmv(payload);

  it("termina com o CRC16 do próprio código", () => {
    expect(payload.slice(-8, -4)).toBe("6304");
    expect(payload.slice(-4)).toBe(crc16Ccitt(payload.slice(0, -4)));
  });

  it("monta os campos obrigatórios do BR Code", () => {
    expect(fields["00"]).toBe("01");
    expect(fields["01"]).toBe("12");
    expect(parseEmv(fields["26"])).toEqual({
      "00": "br.gov.bcb.pix",
      "01": "+5575999998888",
    });
    expect(fields["52"]).toBe("0000");
    expect(fields["53"]).toBe("986");
    expect(fields["58"]).toBe("BR");
  });

  it("leva o valor com duas casas decimais", () => {
    expect(fields["54"]).toBe("42.50");
  });

  it("tira acentos e corta nome e cidade no limite", () => {
    expect(fields["59"]).toBe("ACAI DA PRACA & CIA  ARAC");
    expect(fields["59"].length).toBeLessThanOrEqual(25);
    expect(fields["60"]).toBe("ARACAS");
    expect(parseEmv(fields["62"])).toEqual({ "05": "PEDIDO-1" });
  });

  it("sem valor, não inclui o campo 54", () => {
    expect(parseEmv(createPixPayload({ pixKey: "52998224725", amount: 0, merchantName: "Loja" }))["54"]).toBeUndefined();
  });

  it("usa a chave como recebeu, sem adivinhar o tipo", () => {
    const cpf = parseEmv(createPixPayload({ pixKey: "52998224725", amount: 10, merchantName: "Loja" }));
    expect(parseEmv(cpf["26"])["01"]).toBe("52998224725");
  });
});
