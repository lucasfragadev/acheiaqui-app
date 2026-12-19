import { lazy, Suspense, useState, useEffect } from "react";
import { useFeedback } from "../contexts/FeedbackContext";
import { useQueryClient } from "@tanstack/react-query";
import { Edit, Trash2, Plus, ChevronDown } from "lucide-react";
import { getSafePublicImageUrl } from "../lib/publicImages";
import type { Comercio } from "../types/database";
import {
  comerciosQueryKeys,
  deleteComercio,
  getTodosComercios,
  updateComercio,
} from "../services/comerciosService";
import { CidadeEtiqueta, CidadeFiltro } from "./CidadeCampos";

const EditComercioModal = lazy(() =>
  import("./EditComercioModal").then(({ EditComercioModal }) => ({
    default: EditComercioModal,
  })),
);
const BannerPanel = lazy(() =>
  import("./BannerPanel").then(({ BannerPanel }) => ({ default: BannerPanel })),
);
const ModalPanel = lazy(() =>
  import("./ModalPanel").then(({ ModalPanel }) => ({ default: ModalPanel })),
);
const MetricasPanel = lazy(() =>
  import("./MetricasPanel").then(({ MetricasPanel }) => ({
    default: MetricasPanel,
  })),
);
const ProprietariosPanel = lazy(() =>
  import("./ProprietariosPanel").then(({ ProprietariosPanel }) => ({
    default: ProprietariosPanel,
  })),
);

function DashboardPanelLoader() {
  return (
    <div className="p-8 text-center text-content-subtitle">
      Carregando painel...
    </div>
  );
}

const ABAS = [
  { id: "comercios", label: "🏪 Comércios" },
  { id: "proprietarios", label: "👥 Proprietários" },
  { id: "banners", label: "🎨 Banners" },
  { id: "modais", label: "🎭 Modais" },
  { id: "metricas", label: "📊 Métricas" },
  { id: "stats", label: "📈 Estatísticas" },
] as const;

type Aba = (typeof ABAS)[number]["id"];

interface AdminDashboardProps {
  onCreateComercio: () => void;
}

export function AdminDashboard({ onCreateComercio }: AdminDashboardProps) {
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  // The public pages read the businesses from the React Query cache
  const invalidarComercios = () =>
    queryClient.invalidateQueries({ queryKey: comerciosQueryKeys.root });
  const [comercios, setComercios] = useState<Comercio[]>([]);
  const [filtroCidade, setFiltroCidade] = useState("");
  const comerciosFiltrados = filtroCidade
    ? comercios.filter((comercio) => comercio.cidade_id === filtroCidade)
    : comercios;
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Aba>("comercios");
  const [editingComercio, setEditingComercio] = useState<Comercio | null>(null);
  const [destaqueDropdown, setDestaqueDropdown] = useState<string | null>(null);

  useEffect(() => {
    fetchComercios();
  }, []);

  const fetchComercios = async () => {
    try {
      setComercios(await getTodosComercios());
    } catch (error) {
      console.error("Erro ao carregar comércios:", error);
    } finally {
      setLoading(false);
    }
  };

  const setDestaque = async (
    comercio: Comercio,
    tipoDestaque: string | null,
  ) => {
    try {
      await updateComercio(comercio.id, {
        destaque: tipoDestaque !== null,
        tipo_destaque: tipoDestaque,
      });

      invalidarComercios();
      setComercios((prev) =>
        prev.map((c) =>
          c.id === comercio.id
            ? {
                ...c,
                destaque: tipoDestaque !== null,
                tipo_destaque: tipoDestaque,
              }
            : c,
        ),
      );

      const tipoNome =
        {
          premium: "Exclusivo",
          geral: "Destaque",
          categoria: "Bem avaliado",
        }[tipoDestaque as string] || "destaque";

      feedback.success(
        `${comercio.nome} ${tipoDestaque ? `marcado como ${tipoNome}` : "removido do destaque"}!`,
      );

      setDestaqueDropdown(null);
    } catch (error) {
      console.error("Erro:", error);
      feedback.error("Erro ao alterar destaque");
    }
  };

  const toggleAtivo = async (comercio: Comercio) => {
    try {
      await updateComercio(comercio.id, { ativo: !comercio.ativo });

      invalidarComercios();
      setComercios((prev) =>
        prev.map((c) => (c.id === comercio.id ? { ...c, ativo: !c.ativo } : c)),
      );

      feedback.success(
        `${comercio.nome} ${!comercio.ativo ? "ativado" : "desativado"}!`,
      );
    } catch (error) {
      console.error("Erro:", error);
      feedback.error("Erro ao alterar status");
    }
  };

  const deletarComercio = async (comercio: Comercio) => {
    const confirmado = await feedback.confirm({
      title: "Excluir comércio",
      description: `Tem certeza que deseja excluir "${comercio.nome}"? Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
    });
    if (!confirmado) return;

    try {
      await deleteComercio(comercio.id);

      invalidarComercios();
      setComercios((prev) => prev.filter((c) => c.id !== comercio.id));
      feedback.success("Comércio deletado com sucesso!");
    } catch (error) {
      console.error("Erro:", error);
      feedback.error("Erro ao deletar comércio");
    }
  };

  const getDestaqueBadge = (comercio: Comercio) => {
    if (!comercio.destaque) {
      return (
        <div className="relative">
          <button
            onClick={() =>
              setDestaqueDropdown(
                destaqueDropdown === comercio.id ? null : comercio.id,
              )
            }
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-colors bg-brand-shadow/60 text-content-subtitle hover:bg-brand-shadow border border-gold-subtle/30"
          >
            ➕ Adicionar
            <ChevronDown className="w-3 h-3" />
          </button>

          {destaqueDropdown === comercio.id && (
            <div className="absolute top-full left-0 mt-1 bg-brand-base border border-gold-subtle rounded-lg shadow-brand-lg z-10 min-w-[140px]">
              <button
                onClick={() => setDestaque(comercio, "premium")}
                className="w-full px-3 py-2 text-left text-xs hover:bg-gold-deep/10 text-gold-highlight border-b border-gold-subtle/30"
              >
                Exclusivo
              </button>
              <button
                onClick={() => setDestaque(comercio, "geral")}
                className="w-full px-3 py-2 text-left text-xs hover:bg-gold-base/10 text-gold-base border-b border-gold-subtle/30"
              >
                Destaque
              </button>
              <button
                onClick={() => setDestaque(comercio, "categoria")}
                className="w-full px-3 py-2 text-left text-xs hover:bg-status-open/10 text-status-open"
              >
                Bem avaliado
              </button>
            </div>
          )}
        </div>
      );
    }

    const config = {
      premium: {
        text: "Exclusivo",
        bg: "bg-gold-deep/20",
        text_color: "text-gold-highlight",
        hover: "hover:bg-gold-deep/30",
        border: "border-gold-deep/40",
      },
      geral: {
        text: "⭐ Destaque",
        bg: "bg-gold-base/20",
        text_color: "text-gold-base",
        hover: "hover:bg-gold-base/30",
        border: "border-gold-base/40",
      },
      categoria: {
        text: "Bem avaliado",
        bg: "bg-status-open/20",
        text_color: "text-status-open",
        hover: "hover:bg-status-open/30",
        border: "border-status-open/40",
      },
    }[comercio.tipo_destaque as string] || {
      text: "✨ Destaque",
      bg: "bg-brand-shadow/60",
      text_color: "text-content-subtitle",
      hover: "hover:bg-brand-shadow",
      border: "border-gold-subtle/30",
    };

    return (
      <div className="relative">
        <button
          onClick={() =>
            setDestaqueDropdown(
              destaqueDropdown === comercio.id ? null : comercio.id,
            )
          }
          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-colors ${config.bg} ${config.text_color} ${config.hover} border ${config.border}`}
        >
          {config.text}
          <ChevronDown className="w-3 h-3" />
        </button>

        {destaqueDropdown === comercio.id && (
          <div className="absolute top-full left-0 mt-1 bg-brand-base border border-gold-subtle rounded-lg shadow-brand-lg z-10 min-w-[140px]">
            <button
              onClick={() => setDestaque(comercio, "premium")}
              className="w-full px-3 py-2 text-left text-xs hover:bg-gold-deep/10 text-gold-highlight border-b border-gold-subtle/30"
            >
              Exclusivo
            </button>
            <button
              onClick={() => setDestaque(comercio, "geral")}
              className="w-full px-3 py-2 text-left text-xs hover:bg-gold-base/10 text-gold-base border-b border-gold-subtle/30"
            >
              Destaque
            </button>
            <button
              onClick={() => setDestaque(comercio, "categoria")}
              className="w-full px-3 py-2 text-left text-xs hover:bg-status-open/10 text-status-open"
            >
              Bem avaliado
            </button>
            <button
              onClick={() => setDestaque(comercio, null)}
              className="w-full px-3 py-2 text-left text-xs hover:bg-status-closed/10 text-status-closed border-t border-gold-subtle/30"
            >
              ❌ Remover Destaque
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2 sm:gap-4">
          {ABAS.map((aba) => (
            <button
              key={aba.id}
              onClick={() => setActiveTab(aba.id)}
              aria-pressed={activeTab === aba.id}
              className={`px-4 py-2 rounded-lg font-medium transition-colors border ${
                activeTab === aba.id
                  ? "bg-gold-gradient text-brand-shadow border-gold-base shadow-gold"
                  : "bg-brand-shadow text-content-subtitle hover:bg-brand-shadow/80 border-gold-subtle/30"
              }`}
            >
              {aba.label}
              {aba.id === "comercios" && ` (${comercios.length})`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === "comercios" && (
            <CidadeFiltro value={filtroCidade} onChange={setFiltroCidade} />
          )}
          {activeTab === "comercios" && (
            <button
              onClick={onCreateComercio}
              className="flex items-center gap-2 px-4 py-2 bg-status-open/20 hover:bg-status-open/30 text-status-open border border-status-open/40 rounded-lg font-medium transition-colors"
            >
              <Plus className="w-4 h-4" />
              Novo Comércio
            </button>
          )}
        </div>
      </div>

      {activeTab === "comercios" && (
        <div className="bg-brand-shadow/60 backdrop-blur-sm rounded-lg overflow-hidden border border-gold-subtle shadow-brand-lg">
          {loading ? (
            <div className="p-8 text-center text-content-subtitle">
              ⏳ Carregando comércios...
            </div>
          ) : comercios.length === 0 ? (
            <div className="p-8 text-center text-content-muted">
              📭 Nenhum comércio cadastrado ainda.
            </div>
          ) : comerciosFiltrados.length === 0 ? (
            <div className="p-8 text-center text-content-muted">
              Nenhum comércio nesta cidade.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-brand-shadow border-b border-gold-subtle">
                  <tr>
                    <th className="px-4 py-3 text-left text-content-primary font-medium">
                      Comércio
                    </th>
                    <th className="px-4 py-3 text-left text-content-primary font-medium">
                      Categoria
                    </th>
                    <th className="px-4 py-3 text-left text-content-primary font-medium">
                      Cidade
                    </th>
                    <th className="px-4 py-3 text-center text-content-primary font-medium">
                      Status
                    </th>
                    <th className="px-4 py-3 text-center text-content-primary font-medium">
                      Destaque
                    </th>
                    <th className="px-4 py-3 text-center text-content-primary font-medium">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gold-subtle/30">
                  {comerciosFiltrados.map((comercio) => {
                    const comercioImageUrl = getSafePublicImageUrl(
                      comercio.imagem_url,
                      "comercios",
                    );

                    return (
                      <tr
                        key={comercio.id}
                        className="hover:bg-brand-shadow/30 transition-colors"
                      >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {comercioImageUrl ? (
                            <img
                              src={comercioImageUrl}
                              alt={comercio.nome}
                              className="w-12 h-12 object-cover rounded-lg border border-gold-subtle/30"
                            />
                          ) : (
                            <div className="w-12 h-12 bg-gold-gradient rounded-lg flex items-center justify-center">
                              <span className="text-brand-shadow font-bold">
                                {comercio.nome.charAt(0)}
                              </span>
                            </div>
                          )}
                          <div>
                            <p className="text-content-primary font-medium">
                              {comercio.nome}
                            </p>
                            <p className="text-content-muted text-sm">
                              {comercio.endereco}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block bg-gold-base/20 text-gold-base px-2 py-1 rounded-full text-xs font-medium border border-gold-base/30">
                          {comercio.categoria}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <CidadeEtiqueta cidadeId={comercio.cidade_id} />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => toggleAtivo(comercio)}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-colors border ${
                            comercio.ativo
                              ? "bg-status-open/20 text-status-open hover:bg-status-open/30 border-status-open/40"
                              : "bg-status-closed/20 text-status-closed hover:bg-status-closed/30 border-status-closed/40"
                          }`}
                        >
                          <div
                            className={`w-2 h-2 rounded-full ${comercio.ativo ? "bg-status-open" : "bg-status-closed"}`}
                          />
                          {comercio.ativo ? "Ativo" : "Inativo"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {getDestaqueBadge(comercio)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => setEditingComercio(comercio)}
                            className="p-2 text-gold-base hover:text-gold-highlight hover:bg-gold-base/10 rounded-lg transition-colors"
                            title="Editar"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deletarComercio(comercio)}
                            className="p-2 text-status-closed hover:text-status-closed/80 hover:bg-status-closed/10 rounded-lg transition-colors"
                            title="Deletar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "stats" && (
        <div className="bg-brand-shadow/60 backdrop-blur-sm rounded-lg p-8 text-center border border-gold-subtle shadow-brand-lg">
          <h3 className="text-xl font-bold text-content-primary mb-4">
            📈 Estatísticas Gerais
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-brand-shadow/80 p-6 rounded-lg border border-gold-subtle/30">
              <div className="text-3xl font-bold text-gold-base">
                {comercios.length}
              </div>
              <div className="text-content-subtitle">Total de Comércios</div>
            </div>
            <div className="bg-brand-shadow/80 p-6 rounded-lg border border-gold-subtle/30">
              <div className="text-3xl font-bold text-status-open">
                {comercios.filter((c) => c.ativo).length}
              </div>
              <div className="text-content-subtitle">Comércios Ativos</div>
            </div>
            <div className="bg-brand-shadow/80 p-6 rounded-lg border border-gold-subtle/30">
              <div className="text-3xl font-bold text-gold-highlight">
                {comercios.filter((c) => c.destaque).length}
              </div>
              <div className="text-content-subtitle">Em Destaque</div>
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={<DashboardPanelLoader />}>
        {activeTab === "proprietarios" && <ProprietariosPanel />}
        {activeTab === "banners" && <BannerPanel />}
        {activeTab === "modais" && <ModalPanel />}
        {activeTab === "metricas" && <MetricasPanel />}
      </Suspense>

      {editingComercio && (
        <Suspense fallback={<DashboardPanelLoader />}>
          <EditComercioModal
            comercio={editingComercio}
            onClose={() => setEditingComercio(null)}
            onSave={(comercioAtualizado) => {
              setComercios((prev) =>
                prev.map((c) =>
                  c.id === comercioAtualizado.id ? comercioAtualizado : c,
                ),
              );
              setEditingComercio(null);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
