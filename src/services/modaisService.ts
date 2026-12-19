import { readPublic } from "../lib/publicApi";
import { supabase } from "../lib/supabase";
import type {
  ModalPublicitario,
  ModalPublicitarioInsert,
} from "../types/database";

export const modaisQueryKeys = {
  root: ["modal-publicitario"] as const,
  ativo: (cidadeId: string) =>
    ["modal-publicitario", "ativo", cidadeId] as const,
};

/** The active modal with the highest priority in the city, if any */
export async function getModalPublicitarioAtivo(
  cidadeId: string,
): Promise<ModalPublicitario | null> {
  const cacheado = await readPublic<ModalPublicitario | null>(
    `modal/${cidadeId}`,
  );
  if (cacheado !== undefined) return cacheado;

  const { data, error } = await supabase
    .from("modais_publicitarios")
    .select("*")
    .eq("ativo", true)
    .eq("cidade_id", cidadeId)
    .or(`data_fim.is.null,data_fim.gte.${new Date().toISOString()}`)
    .order("prioridade", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getModais() {
  const { data, error } = await supabase
    .from("modais_publicitarios")
    .select("*")
    .order("ordem", { ascending: true, nullsFirst: false });

  if (error) throw error;
  return data || [];
}

/** Creates the modal, or updates it when it receives the `id` */
export async function saveModal(modal: ModalPublicitarioInsert, id?: string) {
  const { error } = id
    ? await supabase.from("modais_publicitarios").update(modal).eq("id", id)
    : await supabase.from("modais_publicitarios").insert([modal]);

  if (error) throw error;
}

export async function setModalAtivo(id: string, ativo: boolean) {
  const { error } = await supabase
    .from("modais_publicitarios")
    .update({ ativo })
    .eq("id", id);

  if (error) throw error;
}

export async function deleteModal(id: string) {
  const { error } = await supabase
    .from("modais_publicitarios")
    .delete()
    .eq("id", id);

  if (error) throw error;
}

export async function countModaisAtivos() {
  const { count, error } = await supabase
    .from("modais_publicitarios")
    .select("*", { count: "exact", head: true })
    .eq("ativo", true);

  if (error) throw error;
  return count || 0;
}
