import { useState, useEffect, useCallback } from "react";
import {
  Eye,
  MousePointer,
  XCircle,
  Calendar,
  TrendingUp,
  BarChart3,
} from "lucide-react";
import {
  getMetricasModais,
  getResumoMetricas,
  type MetricaModal,
  type ResumoMetricas,
  type TipoEventoModal,
} from "../services/metricasService";

type FiltroTipo = "todos" | TipoEventoModal;

export function MetricasPanel() {
  const [metricas, setMetricas] = useState<MetricaModal[]>([]);
  const [resumo, setResumo] = useState<ResumoMetricas>({
    total_visualizacoes: 0,
    total_cliques: 0,
    total_fechamentos: 0,
    taxa_clique: 0,
    modais_ativos: 0,
  });
  const [loading, setLoading] = useState(true);
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>("todos");
  const [filtroPeriodo, setFiltroPeriodo] = useState<string>("7dias");

  const getDataInicioPeriodo = useCallback(() => {
    const dias = { "1dia": 1, "7dias": 7, "30dias": 30 }[filtroPeriodo] ?? 7;
    return new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
  }, [filtroPeriodo]);

  const fetchMetricas = useCallback(async () => {
    try {
      setLoading(true);
      setMetricas(
        await getMetricasModais({
          desde: getDataInicioPeriodo(),
          tipo: filtroTipo === "todos" ? undefined : filtroTipo,
        }),
      );
    } catch (error) {
      console.error("Erro ao carregar métricas:", error);
    } finally {
      setLoading(false);
    }
  }, [getDataInicioPeriodo, filtroTipo]);

  const fetchResumo = useCallback(async () => {
    try {
      setResumo(await getResumoMetricas(getDataInicioPeriodo()));
    } catch (error) {
      console.error("Erro ao carregar resumo:", error);
    }
  }, [getDataInicioPeriodo]);

  useEffect(() => {
    fetchMetricas();
    fetchResumo();
  }, [fetchMetricas, fetchResumo]);

  const getEventoIcon = (tipo: string) => {
    switch (tipo) {
      case "visualizacao":
        return <Eye className="w-4 h-4 text-gold-base" />;
      case "clique":
        return <MousePointer className="w-4 h-4 text-status-open" />;
      case "fechamento":
        return <XCircle className="w-4 h-4 text-status-closed" />;
      default:
        return <BarChart3 className="w-4 h-4 text-content-muted" />;
    }
  };

  const getEventoColor = (tipo: string) => {
    switch (tipo) {
      case "visualizacao":
        return "bg-brand-base/20 text-gold-base border border-gold-subtle/30";
      case "clique":
        return "bg-status-open/20 text-status-open border border-status-open/30";
      case "fechamento":
        return "bg-status-closed/20 text-status-closed border border-status-closed/30";
      default:
        return "bg-brand-shadow text-content-muted";
    }
  };

  const getPrioridadeText = (prioridade?: number) => {
    switch (prioridade) {
      case 3:
        return "👑 OURO";
      case 2:
        return "🥈 PRATA";
      default:
        return "🥉 BRONZE";
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-content-primary">📊 Métricas dos Modais</h2>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-brand-shadow border border-gold-subtle/30 p-4 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <Eye className="w-5 h-5 text-gold-base" />
            <span className="text-sm text-content-subtitle">Visualizações</span>
          </div>
          <div className="text-2xl font-bold text-content-primary">
            {resumo.total_visualizacoes}
          </div>
        </div>

        <div className="bg-brand-shadow border border-gold-subtle/30 p-4 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <MousePointer className="w-5 h-5 text-status-open" />
            <span className="text-sm text-content-subtitle">Cliques</span>
          </div>
          <div className="text-2xl font-bold text-content-primary">
            {resumo.total_cliques}
          </div>
        </div>

        <div className="bg-brand-shadow border border-gold-subtle/30 p-4 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <XCircle className="w-5 h-5 text-status-closed" />
            <span className="text-sm text-content-subtitle">Fechamentos</span>
          </div>
          <div className="text-2xl font-bold text-content-primary">
            {resumo.total_fechamentos}
          </div>
        </div>

        <div className="bg-brand-shadow border border-gold-subtle/30 p-4 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-5 h-5 text-gold-highlight" />
            <span className="text-sm text-content-subtitle">Taxa de Clique</span>
          </div>
          <div className="text-2xl font-bold text-content-primary">
            {resumo.taxa_clique.toFixed(1)}%
          </div>
        </div>

        <div className="bg-brand-shadow border border-gold-subtle/30 p-4 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 className="w-5 h-5 text-gold-base" />
            <span className="text-sm text-content-subtitle">Modais Ativos</span>
          </div>
          <div className="text-2xl font-bold text-content-primary">
            {resumo.modais_ativos}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 bg-brand-shadow border border-gold-subtle/30 p-4 rounded-lg">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-content-muted" />
          <span className="text-sm text-content-subtitle">Período:</span>
          <select
            value={filtroPeriodo}
            onChange={(e) => setFiltroPeriodo(e.target.value)}
            className="bg-brand-shadow text-content-primary px-3 py-1 rounded border border-gold-subtle/40 text-sm"
          >
            <option value="1dia">Último dia</option>
            <option value="7dias">Últimos 7 dias</option>
            <option value="30dias">Últimos 30 dias</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-content-muted" />
          <span className="text-sm text-content-subtitle">Evento:</span>
          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value as FiltroTipo)}
            className="bg-brand-shadow text-content-primary px-3 py-1 rounded border border-gold-subtle/40 text-sm"
          >
            <option value="todos">Todos</option>
            <option value="visualizacao">Visualizações</option>
            <option value="clique">Cliques</option>
            <option value="fechamento">Fechamentos</option>
          </select>
        </div>
      </div>

      <div className="bg-brand-shadow/60 border border-gold-subtle rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-content-muted">
            ⏳ Carregando métricas...
          </div>
        ) : metricas.length === 0 ? (
          <div className="p-8 text-center text-content-muted">
            📭 Nenhuma métrica encontrada para o período selecionado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-brand-shadow border-b border-gold-subtle">
                <tr>
                  <th className="px-4 py-3 text-left text-content-primary font-medium">
                    Data/Hora
                  </th>
                  <th className="px-4 py-3 text-left text-content-primary font-medium">
                    Modal
                  </th>
                  <th className="px-4 py-3 text-center text-content-primary font-medium">
                    Evento
                  </th>
                  <th className="px-4 py-3 text-center text-content-primary font-medium">
                    Usuário
                  </th>
                  <th className="px-4 py-3 text-left text-content-primary font-medium">
                    Dispositivo
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold-subtle/20">
                {metricas.map((metrica) => (
                  <tr key={metrica.id} className="hover:bg-brand-shadow/30 transition-colors">
                    <td className="px-4 py-3 text-content-subtitle text-sm">
                      {new Date(metrica.created_at).toLocaleString("pt-BR")}
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        <p className="text-content-primary font-medium text-sm">
                          {metrica.modal_titulo || "Modal sem título"}
                        </p>
                        <span className="text-xs text-content-muted">
                          {getPrioridadeText(metrica.modal_prioridade)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        {getEventoIcon(metrica.tipo_evento)}
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${getEventoColor(metrica.tipo_evento)}`}
                        >
                          {metrica.tipo_evento}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center text-content-subtitle text-sm">
                      {metrica.usuario_id ? (
                        <span className="text-status-open">✓ Logado</span>
                      ) : (
                        <span className="text-content-muted">Anônimo</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-content-muted text-xs">
                      {metrica.user_agent ? (
                        <div
                          className="max-w-xs truncate"
                          title={metrica.user_agent}
                        >
                          {metrica.user_agent.includes("Mobile")
                            ? "📱 Mobile"
                            : metrica.user_agent.includes("Chrome")
                              ? "🌐 Chrome"
                              : metrica.user_agent.includes("Firefox")
                                ? "🦊 Firefox"
                                : metrica.user_agent.includes("Safari")
                                  ? "🧭 Safari"
                                  : "💻 Desktop"}
                        </div>
                      ) : (
                        "N/A"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {metricas.length > 0 && (
        <div className="text-center text-content-muted text-sm">
          Mostrando últimas {metricas.length} métricas do período selecionado
        </div>
      )}
    </div>
  );
}
