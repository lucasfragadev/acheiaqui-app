import { useQuery } from "@tanstack/react-query";
import { useCidadeExigida } from "../contexts/CidadeContext";
import {
  comerciosQueryKeys,
  getComercioAtivoPorSlug,
  getComerciosAtivos,
} from "../services/comerciosService";

/** The active businesses of the chosen city; loading until it is known */
export function useComerciosAtivos() {
  const { cidade, carregando } = useCidadeExigida();
  const cidadeId = cidade?.id ?? "";
  const query = useQuery({
    queryKey: comerciosQueryKeys.ativos(cidadeId),
    queryFn: () => getComerciosAtivos(cidadeId),
    enabled: Boolean(cidade),
  });

  return { data: query.data, isLoading: carregando || query.isLoading };
}

export function useComercioPorSlug(slug?: string) {
  return useQuery({
    queryKey: comerciosQueryKeys.porSlug(slug ?? ""),
    queryFn: () => (slug ? getComercioAtivoPorSlug(slug) : null),
    enabled: Boolean(slug),
  });
}
