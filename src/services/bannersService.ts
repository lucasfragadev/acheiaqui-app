import { readPublic } from "../lib/publicApi";
import { supabase } from "../lib/supabase";
import type { Banner, BannerInsert } from "../types/database";

export const bannersQueryKeys = {
  root: ["banners"] as const,
  ativos: (cidadeId: string) => ["banners", "ativos", cidadeId] as const,
};

export async function getBannersAtivos(cidadeId: string): Promise<Banner[]> {
  const cacheados = await readPublic<Banner[]>(`banners/${cidadeId}`);
  if (cacheados) return cacheados;

  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .eq("ativo", true)
    .eq("cidade_id", cidadeId)
    .order("ordem", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function getBanners() {
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .order("ordem", { ascending: true });

  if (error) throw error;
  return data || [];
}

/** Creates the banner, or updates it when it receives the `id` */
export async function saveBanner(banner: BannerInsert, id?: string) {
  const { error } = id
    ? await supabase.from("banners").update(banner).eq("id", id)
    : await supabase.from("banners").insert([banner]);

  if (error) throw error;
}

export async function deleteBanner(id: string) {
  const { error } = await supabase.from("banners").delete().eq("id", id);
  if (error) throw error;
}
