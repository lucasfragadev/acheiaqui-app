import { supabase } from "../lib/supabase";

export async function getComerciosComProprietarios() {
  const { data, error } = await supabase
    .from("comercios")
    .select(
      `
      *,
      business_owners (
        id,
        user_id,
        linked_at,
        usuarios!business_owners_user_id_fkey (
          id,
          nome,
          email,
          created_at
        )
      )
    `,
    )
    .eq("ativo", true)
    .order("nome");

  if (error) throw error;
  return data || [];
}

export async function getUsuariosAtivos() {
  const { data, error } = await supabase
    .from("usuarios")
    .select("id, nome, email, created_at")
    .eq("ativo", true)
    .order("nome");

  if (error) throw error;
  return data || [];
}

export async function isProprietario(businessId: string, userId: string) {
  const { data, error } = await supabase
    .from("business_owners")
    .select("id")
    .eq("business_id", businessId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return Boolean(data);
}

export async function vincularProprietario({
  businessId,
  userId,
  linkedBy,
}: {
  businessId: string;
  userId: string;
  linkedBy: string;
}) {
  const { error } = await supabase.from("business_owners").insert({
    business_id: businessId,
    user_id: userId,
    linked_by: linkedBy,
  });

  if (error) throw error;
}

export async function desvincularProprietario(businessOwnerId: string) {
  const { error } = await supabase
    .from("business_owners")
    .delete()
    .eq("id", businessOwnerId);

  if (error) throw error;
}
