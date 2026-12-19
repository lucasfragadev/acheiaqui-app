import { describe, expect, it } from "vitest";
import {
  flattenOrderPages,
  isCompleteOrderRow,
  patchOrderInPages,
  upsertOrderInPages,
  type BusinessOrdersData,
} from "./businessOrdersCache";
import type { Order } from "../types/database";

const pedido = (id: string, hora: string, extra: Partial<Order> = {}) =>
  ({
    id,
    business_id: "loja",
    status: "created",
    order_code: id.toUpperCase(),
    created_at: `2026-11-09T${hora}:00.000000+00:00`,
    ...extra,
  }) as Order;

const paginas = (...listas: [Order[], number | null][]): BusinessOrdersData => ({
  pages: listas.map(([orders, nextPage]) => ({ orders, nextPage })),
  pageParams: listas.map((_, i) => i),
});

const ids = (data: BusinessOrdersData | undefined) => flattenOrderPages(data).map((o) => o.id);

describe("upsertOrderInPages", () => {
  it("pedido novo entra no topo", () => {
    const data = paginas([[pedido("b", "12:00"), pedido("a", "11:00")], null]);
    expect(ids(upsertOrderInPages(data, pedido("c", "13:00")))).toEqual(["c", "b", "a"]);
  });

  it("aceita a hora no formato do tempo real (Z) contra o da API (+00:00)", () => {
    const data = paginas([[pedido("b", "12:00"), pedido("a", "11:00")], null]);
    const doEvento = { ...pedido("x", "11:30"), created_at: "2026-11-09T11:30:00Z" };
    expect(ids(upsertOrderInPages(data, doEvento))).toEqual(["b", "x", "a"]);
  });

  it("pedido que já está é atualizado no lugar, sem duplicar", () => {
    const data = paginas([[pedido("b", "12:00"), pedido("a", "11:00")], null]);
    const saida = upsertOrderInPages(data, pedido("a", "11:00", { status: "preparing" }));
    expect(ids(saida)).toEqual(["b", "a"]);
    expect(flattenOrderPages(saida)[1].status).toBe("preparing");
  });

  it("procura nas outras páginas também", () => {
    const data = paginas([[pedido("c", "13:00")], 1], [[pedido("a", "11:00")], null]);
    const saida = upsertOrderInPages(data, pedido("a", "11:00", { status: "delivered" }));
    expect(saida?.pages[1].orders[0].status).toBe("delivered");
  });

  it("mais antigo que tudo: entra no fim se a lista acabou, fica de fora se há mais páginas", () => {
    const acabou = paginas([[pedido("b", "12:00")], null]);
    expect(ids(upsertOrderInPages(acabou, pedido("z", "09:00")))).toEqual(["b", "z"]);

    const temMais = paginas([[pedido("b", "12:00")], 1]);
    expect(upsertOrderInPages(temMais, pedido("z", "09:00"))).toBe(temMais);
  });

  it("não mexe nos dados de entrada", () => {
    const data = paginas([[pedido("a", "11:00")], null]);
    upsertOrderInPages(data, pedido("c", "13:00"));
    upsertOrderInPages(data, pedido("a", "11:00", { status: "canceled" }));
    expect(ids(data)).toEqual(["a"]);
    expect(data.pages[0].orders[0].status).toBe("created");
  });

  it("sem lista carregada, não cria uma", () => {
    expect(upsertOrderInPages(undefined, pedido("a", "11:00"))).toBeUndefined();
  });
});

describe("patchOrderInPages", () => {
  it("junta as mudanças ao pedido e mantém o resto", () => {
    const data = paginas([[pedido("a", "11:00", { notes: "sem cebola" })], null]);
    const saida = patchOrderInPages(data, "a", { status: "received", payment_status: "confirmed" });
    expect(flattenOrderPages(saida)[0]).toMatchObject({ status: "received", payment_status: "confirmed", notes: "sem cebola" });
  });

  it("pedido fora da lista: devolve os mesmos dados", () => {
    const data = paginas([[pedido("a", "11:00")], null]);
    expect(patchOrderInPages(data, "x", { status: "received" })).toBe(data);
  });
});

describe("flattenOrderPages", () => {
  it("não repete o pedido que a página seguinte trouxe de novo", () => {
    const data = paginas([[pedido("c", "13:00"), pedido("b", "12:00")], 1], [[pedido("b", "12:00"), pedido("a", "11:00")], null]);
    expect(ids(data)).toEqual(["c", "b", "a"]);
  });
});

describe("isCompleteOrderRow", () => {
  it("só aceita a linha com id, loja, data e status", () => {
    expect(isCompleteOrderRow(pedido("a", "11:00"))).toBe(true);
    expect(isCompleteOrderRow({ id: "a" })).toBe(false);
    expect(isCompleteOrderRow(undefined)).toBe(false);
  });
});
