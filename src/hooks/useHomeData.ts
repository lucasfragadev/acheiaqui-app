import { useQuery } from "@tanstack/react-query";
import { useCidadeExigida } from "../contexts/CidadeContext";
import { bannersQueryKeys, getBannersAtivos } from "../services/bannersService";
import {
  getModalPublicitarioAtivo,
  modaisQueryKeys,
} from "../services/modaisService";

export function useBannersAtivos() {
  const { cidade } = useCidadeExigida();
  const cidadeId = cidade?.id ?? "";
  return useQuery({
    queryKey: bannersQueryKeys.ativos(cidadeId),
    queryFn: () => getBannersAtivos(cidadeId),
    enabled: Boolean(cidade),
  });
}

export function useModalPublicitario() {
  const { cidade } = useCidadeExigida();
  const cidadeId = cidade?.id ?? "";
  return useQuery({
    queryKey: modaisQueryKeys.ativo(cidadeId),
    queryFn: () => getModalPublicitarioAtivo(cidadeId),
    enabled: Boolean(cidade),
    staleTime: 1000 * 60 * 10,
  });
}
