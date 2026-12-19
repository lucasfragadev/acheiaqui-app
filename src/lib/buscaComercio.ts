import type { Comercio } from "../types/database";

/** Lowercase and without accents, so "cafe" finds "Café" */
function normalizarBusca(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** The term appears in the name, description, category, address, neighborhood or tags */
export function comercioCorrespondeABusca(comercio: Comercio, termo: string) {
  const termoNormalizado = normalizarBusca(termo.trim());
  if (!termoNormalizado) return true;

  return [
    comercio.nome,
    comercio.descricao,
    comercio.categoria,
    comercio.endereco,
    comercio.bairro,
    comercio.tags,
  ].some((campo) => campo && normalizarBusca(campo).includes(termoNormalizado));
}
