import { useQuery } from "@tanstack/react-query";
import { cidadesQueryKeys, getCidades } from "../services/cidadesService";
import type { Cidade } from "../types/database";

/** Cities only change through migrations; one fetch per session is enough. */
export function useCidades() {
  return useQuery({
    queryKey: cidadesQueryKeys.todas,
    queryFn: getCidades,
    staleTime: Infinity,
  });
}

/** The city with this id, or null while loading or if it does not exist */
export function useCidade(cidadeId?: string | null): Cidade | null {
  const { data: cidades = [] } = useCidades();
  return cidades.find((cidade) => cidade.id === cidadeId) ?? null;
}

export function getNomeCidade(cidade: Pick<Cidade, "nome" | "uf">) {
  return `${cidade.nome} - ${cidade.uf}`;
}

/** "Araçás", "Araçás and Conde", "Araçás, Conde and Entre Rios" */
export function juntarNomesDasCidades(cidades: Pick<Cidade, "nome">[]) {
  const nomes = cidades.map((cidade) => cidade.nome);
  if (nomes.length < 2) return nomes.join("");
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}
