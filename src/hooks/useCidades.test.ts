import { describe, expect, it } from "vitest";
import { juntarNomesDasCidades } from "./useCidades";

describe("juntarNomesDasCidades", () => {
  it("junta os nomes como no texto", () => {
    expect(juntarNomesDasCidades([])).toBe("");
    expect(juntarNomesDasCidades([{ nome: "Araçás" }])).toBe("Araçás");
    expect(juntarNomesDasCidades([{ nome: "Araçás" }, { nome: "Conde" }])).toBe(
      "Araçás e Conde",
    );
    expect(
      juntarNomesDasCidades([
        { nome: "Araçás" },
        { nome: "Conde" },
        { nome: "Entre Rios" },
      ]),
    ).toBe("Araçás, Conde e Entre Rios");
  });
});
