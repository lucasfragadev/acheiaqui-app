import { readPublic } from "../lib/publicApi";
import { supabase } from "../lib/supabase";
import type { Cidade } from "../types/database";

export const cidadesQueryKeys = {
  todas: ["cidades"] as const,
};

/** All cities, active or not. The city choice filters by `ativa`. */
export async function getCidades(): Promise<Cidade[]> {
  const cacheadas = await readPublic<Cidade[]>("cidades");
  if (cacheadas) return cacheadas;

  const { data, error } = await supabase
    .from("cidades")
    .select("*")
    .order("nome");

  if (error) throw error;
  return data || [];
}
