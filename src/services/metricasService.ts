import { supabase } from "../lib/supabase";
import { countModaisAtivos } from "./modaisService";
import type { Json, ModalMetrica } from "../types/database";

export type TipoEventoModal = ModalMetrica["tipo_evento"];

export type MetricaModal = ModalMetrica & {
  created_at: string;
  modal_titulo: string;
  modal_prioridade: number;
};

export type ResumoMetricas = {
  total_visualizacoes: number;
  total_cliques: number;
  total_fechamentos: number;
  taxa_clique: number;
  modais_ativos: number;
};

interface RegistrarEventoProps {
  modalId: string;
  tipoEvento: TipoEventoModal;
  usuarioId?: string;
  dadosExtras?: Record<string, Json>;
}

export async function registrarEventoModal({
  modalId,
  tipoEvento,
  dadosExtras = {},
}: RegistrarEventoProps) {
  try {
    const extras = {
      ...dadosExtras,
      screen_width: window.screen.width,
      screen_height: window.screen.height,
      viewport_width: window.innerWidth,
      viewport_height: window.innerHeight,
      timestamp_local: new Date().toISOString(),
      referrer: document.referrer || null,
      url: window.location.href,
    };

    const { error } = await supabase.from("modal_metricas").insert({
      modal_id: modalId,
      tipo_evento: tipoEvento,
      dados_extras: extras,
    });

    if (error) {
      console.error("Erro ao registrar métrica:", error);
    }
  } catch (error) {
    console.error("Erro ao registrar evento:", error);
  }
}

/** The 100 most recent events since `desde`, with the modal title */
export async function getMetricasModais({
  desde,
  tipo,
}: {
  desde: string;
  tipo?: TipoEventoModal;
}): Promise<MetricaModal[]> {
  let query = supabase
    .from("modal_metricas")
    .select("*")
    .order("timestamp", { ascending: false })
    .limit(100)
    .gte("timestamp", desde);

  if (tipo) {
    query = query.eq("tipo_evento", tipo);
  }

  const { data: metricas, error } = await query;
  if (error) throw error;
  if (!metricas || metricas.length === 0) return [];

  const modalIds = [
    ...new Set(
      metricas
        .map((m) => m.modal_id)
        .filter((modalId): modalId is string => Boolean(modalId)),
    ),
  ];

  // Without the titles, the list still appears, with "Modal não encontrado"
  const { data: modais, error: modaisError } = await supabase
    .from("modais_publicitarios")
    .select("id, titulo, prioridade")
    .in("id", modalIds);

  if (modaisError) {
    console.error("❌ Erro ao buscar modais:", modaisError);
  }

  return metricas.map((metrica) => {
    const modal = modais?.find((m) => m.id === metrica.modal_id);
    return {
      ...metrica,
      created_at: metrica.timestamp,
      modal_titulo: modal?.titulo || "Modal não encontrado",
      modal_prioridade: modal?.prioridade || 1,
    };
  });
}

export async function getResumoMetricas(desde: string): Promise<ResumoMetricas> {
  const [{ data: metricas, error }, modaisAtivos] = await Promise.all([
    supabase.from("modal_metricas").select("tipo_evento").gte("timestamp", desde),
    countModaisAtivos(),
  ]);

  if (error) throw error;

  const contar = (tipo: TipoEventoModal) =>
    metricas?.filter((m) => m.tipo_evento === tipo).length || 0;
  const visualizacoes = contar("visualizacao");
  const cliques = contar("clique");

  return {
    total_visualizacoes: visualizacoes,
    total_cliques: cliques,
    total_fechamentos: contar("fechamento"),
    taxa_clique: visualizacoes > 0 ? (cliques / visualizacoes) * 100 : 0,
    modais_ativos: modaisAtivos,
  };
}
