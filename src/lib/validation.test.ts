import { describe, expect, it } from "vitest";
import {
  bannerFormSchema,
  businessOrderSettingsFormSchema,
  commerceFormSchema,
  getValidationMessage,
  modalFormSchema,
} from "./validation";

const base = {
  accepts_delivery: true,
  accepts_pickup: true,
  delivery_fee: 5,
  delivery_fee_second_range_km: "",
  delivery_fee_second_range_fee: "",
  delivery_fee_third_range_fee: "",
  delivery_max_distance_km: "",
  minimum_order: 0,
  average_delivery_minutes: "",
  payment_methods: ["money", "pix"],
  pix_key: "529.982.247-25",
  pix_key_type: "cpf",
  pickup_address: "",
  is_open_for_orders: true,
};

function erro(input: Record<string, unknown>) {
  const result = businessOrderSettingsFormSchema.safeParse(input);
  expect(result.success).toBe(false);
  return result.success ? "" : getValidationMessage(result.error);
}

describe("businessOrderSettingsFormSchema: faixas de entrega", () => {
  it("aceita todas as faixas em branco", () => {
    const result = businessOrderSettingsFormSchema.parse(base);
    expect(result.delivery_fee_second_range_km).toBeNull();
    expect(result.delivery_fee_second_range_fee).toBeNull();
    expect(result.delivery_fee_third_range_fee).toBeNull();
    expect(result.delivery_max_distance_km).toBeNull();
    expect(result.average_delivery_minutes).toBeNull();
  });

  it("aceita todas as faixas preenchidas, inclusive taxa zero", () => {
    const result = businessOrderSettingsFormSchema.parse({
      ...base,
      delivery_fee_second_range_km: 6,
      delivery_fee_second_range_fee: 0,
      delivery_fee_third_range_fee: 12,
      delivery_max_distance_km: 10,
    });
    expect(result.delivery_fee_second_range_fee).toBe(0);
    expect(result.delivery_fee_third_range_fee).toBe(12);
  });

  it("recusa faixas preenchidas pela metade", () => {
    expect(erro({ ...base, delivery_fee_second_range_km: 6 })).toBe(
      "Preencha todas as faixas de entrega ou deixe todas em branco.",
    );
  });
});

describe("businessOrderSettingsFormSchema: chave Pix", () => {
  it("salva a chave já normalizada pelo tipo", () => {
    const result = businessOrderSettingsFormSchema.parse(base);
    expect(result.pix_key).toBe("52998224725");
    expect(result.pix_key_type).toBe("cpf");
  });

  it("exige o tipo quando há chave", () => {
    expect(erro({ ...base, pix_key_type: "" })).toBe("Escolha o tipo da chave Pix.");
  });

  it("recusa chave inválida para o tipo", () => {
    expect(erro({ ...base, pix_key: "557588887777", pix_key_type: "phone" })).toContain(
      "Celular inválido",
    );
  });

  it("exige chave quando o Pix está entre os pagamentos", () => {
    expect(erro({ ...base, pix_key: "", pix_key_type: "" })).toBe(
      "Informe a chave Pix ou desmarque o Pix nos pagamentos.",
    );
  });

  it("sem Pix nos pagamentos, aceita ficar sem chave e limpa o tipo", () => {
    const result = businessOrderSettingsFormSchema.parse({
      ...base,
      payment_methods: ["money"],
      pix_key: "",
      pix_key_type: "cpf",
    });
    expect(result.pix_key).toBeNull();
    expect(result.pix_key_type).toBeNull();
  });
});

const ARACAS = "945e9bd6-06ea-4591-9ddb-b43f2c7191ea";

const formulariosComCidade = [
  {
    nome: "comércio",
    schema: commerceFormSchema,
    input: {
      nome: "Loja Teste",
      categoria: "Restaurante",
      descricao: "",
      endereco: "Rua Principal, 1",
      bairro: "",
      telefone: "",
      whatsapp: "",
      horario: "",
      website: "",
      instagram: "",
      tags: "",
      latitude: null,
      longitude: null,
    },
  },
  {
    nome: "banner",
    schema: bannerFormSchema,
    input: { titulo: "", subtitulo: "", link_url: "", ordem: 1, ativo: true },
  },
  {
    nome: "modal",
    schema: modalFormSchema,
    input: {
      titulo: "Oferta",
      subtitulo: "",
      descricao: "",
      link_destino: "",
      cor_fundo: "#3B82F6",
      cor_texto: "#FFFFFF",
      prioridade: 1,
      frequencia_exibicao: 1,
      delay_exibicao: 3000,
      data_inicio: "2026-11-06",
      data_fim: "",
      ativo: true,
      ordem: 0,
    },
  },
];

describe.each(formulariosComCidade)("formulário de $nome: cidade", ({ schema, input }) => {
  it("não salva sem escolher a cidade", () => {
    const result = schema.safeParse({ ...input, cidade_id: "" });
    expect(result.success).toBe(false);
    expect(result.success ? "" : getValidationMessage(result.error)).toBe(
      "Escolha a cidade.",
    );
  });

  it("salva com a cidade escolhida", () => {
    const result = schema.safeParse({ ...input, cidade_id: ARACAS });
    expect(result.success).toBe(true);
    expect(result.success && result.data.cidade_id).toBe(ARACAS);
  });
});
