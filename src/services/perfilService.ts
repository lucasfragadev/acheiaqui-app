import { supabase } from "../lib/supabase";
import type { UsuarioUpdate } from "../types/database";

export async function getPerfil(userId: string) {
  const { data, error } = await supabase
    .from("usuarios")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) throw error;
  return data;
}

export async function updatePerfil(userId: string, campos: UsuarioUpdate) {
  const { error } = await supabase
    .from("usuarios")
    .update(campos)
    .eq("id", userId);

  if (error) throw error;
}

/** Saves the phone and CPF of whoever signed in through Google. Throws the PostgrestError (with `code`) */
export async function completeUserProfile({
  telefone,
  cpf,
}: {
  telefone: string;
  cpf: string | null;
}) {
  const { error } = await supabase.rpc("complete_user_profile", {
    telefone_param: telefone,
    cpf_param: cpf,
  });

  if (error) throw error;
}
