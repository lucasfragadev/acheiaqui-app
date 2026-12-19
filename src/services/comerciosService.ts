import { readPublic } from "../lib/publicApi";
import { supabase } from "../lib/supabase";
import type {
  Comercio,
  ComercioInsert,
  ComercioUpdate,
} from "../types/database";

export const comerciosQueryKeys = {
  root: ["comercios"] as const,
  ativos: (cidadeId: string) => ["comercios", "ativos", cidadeId] as const,
  porSlug: (slug: string) => ["comercios", "slug", slug] as const,
};

export async function getComerciosAtivos(
  cidadeId: string,
): Promise<Comercio[]> {
  const cacheados = await readPublic<Comercio[]>(`comercios/${cidadeId}`);
  if (cacheados) return cacheados;

  const { data, error } = await supabase
    .from("comercios")
    .select("*")
    .eq("ativo", true)
    .eq("cidade_id", cidadeId)
    .order("nome");

  if (error) throw error;
  return data || [];
}

export async function getComercioAtivoPorSlug(
  slug: string,
): Promise<Comercio | null> {
  const cacheado = await readPublic<Comercio | null>(
    `comercio/${encodeURIComponent(slug)}`,
  );
  if (cacheado !== undefined) return cacheado;

  const { data, error } = await supabase
    .from("comercios")
    .select("*")
    .eq("slug", slug)
    .eq("ativo", true)
    .maybeSingle();

  if (error) throw error;
  return data;
}

// Admin

export async function getTodosComercios(): Promise<Comercio[]> {
  const { data, error } = await supabase
    .from("comercios")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createComercio(
  comercio: ComercioInsert,
): Promise<Comercio> {
  const { data, error } = await supabase
    .from("comercios")
    .insert([comercio])
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function updateComercio(id: string, campos: ComercioUpdate) {
  const { error } = await supabase.from("comercios").update(campos).eq("id", id);
  if (error) throw error;
}

export async function deleteComercio(id: string) {
  const { error } = await supabase.from("comercios").delete().eq("id", id);
  if (error) throw error;
}
