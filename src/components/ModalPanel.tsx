import { useState, useEffect } from "react";
import { useFeedback } from "../contexts/FeedbackContext";
import { useQueryClient } from "@tanstack/react-query";
import {
  X,
  Plus,
  Edit,
  Trash2,
  Eye,
  Save,
  ArrowLeft,
  Upload,
  ShoppingBag,
} from "lucide-react";
import { getSafeCssBackground, getSafeCssHexColor } from "../lib/safeCss";
import { getSafePublicImageUrl } from "../lib/publicImages";
import {
  deleteModal as deleteModalById,
  getModais,
  modaisQueryKeys,
  saveModal,
  setModalAtivo,
} from "../services/modaisService";
import { uploadPublicImage } from "../services/publicImageService";
import { getValidationMessage, modalFormSchema } from "../lib/validation";
import { CidadeEtiqueta, CidadeFiltro, CidadeSelect } from "./CidadeCampos";
import { buildCityWhatsappUrl } from "../config/city";

interface ModalPublicitario {
  id: string;
  comercio_id?: string | null;
  titulo: string;
  subtitulo?: string | null;
  descricao?: string | null;
  imagem_url?: string | null;
  link_destino?: string | null;
  cor_fundo: string;
  cor_texto: string;
  prioridade: number;
  frequencia_exibicao?: number;
  delay_exibicao?: number;
  data_inicio: string;
  data_fim?: string | null;
  ativo: boolean;
  ordem?: number;
  created_at: string;
  cidade_id: string;
}

const PRIORIDADE_CONFIG = {
  3: {
    label: "OURO",
    emoji: "👑",
    badgeBg: "linear-gradient(135deg, #f59e0b, #d97706)",
    badgeText: "#000",
    glowColor: "rgba(245, 158, 11, 0.4)",
    ctaBg: "#f59e0b",
    ctaText: "#000",
    listBg: "bg-gold-base/20",
    listText: "text-brand-shadow font-semibold",
  },
  2: {
    label: "PRATA",
    emoji: "🥈",
    badgeBg: "linear-gradient(135deg, #9ca3af, #6b7280)",
    badgeText: "#fff",
    glowColor: "rgba(156, 163, 175, 0.3)",
    ctaBg: "#6b7280",
    ctaText: "#fff",
    listBg: "bg-brand-shadow/60",
    listText: "text-content-subtitle",
  },
  1: {
    label: "BRONZE",
    emoji: "🥉",
    badgeBg: "linear-gradient(135deg, #f97316, #ea580c)",
    badgeText: "#fff",
    glowColor: "rgba(249, 115, 22, 0.3)",
    ctaBg: "#f97316",
    ctaText: "#fff",
    listBg: "bg-orange-100",
    listText: "text-orange-800",
  },
} as const;

export function ModalPanel() {
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  // The Home reads the active modal from the React Query cache
  const invalidarModalAtivo = () =>
    queryClient.invalidateQueries({ queryKey: modaisQueryKeys.root });
  const [modais, setModais] = useState<ModalPublicitario[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingModal, setEditingModal] = useState<ModalPublicitario | null>(
    null,
  );
  const [previewModal, setPreviewModal] = useState<ModalPublicitario | null>(
    null,
  );

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");

  const [filtroCidade, setFiltroCidade] = useState("");
  const [formData, setFormData] = useState({
    cidade_id: "",
    titulo: "",
    subtitulo: "",
    descricao: "",
    imagem_url: "",
    link_destino: "",
    cor_fundo: "#3B82F6",
    cor_texto: "#FFFFFF",
    prioridade: 1,
    frequencia_exibicao: 1,
    delay_exibicao: 3000,
    data_inicio: new Date().toISOString().split("T")[0],
    data_fim: "",
    ativo: true,
    ordem: 0,
  });

  useEffect(() => {
    fetchModais();
  }, []);

  const fetchModais = async () => {
    try {
      setModais(await getModais());
    } catch (error) {
      console.error("Erro ao carregar modais:", error);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      cidade_id: "",
      titulo: "",
      subtitulo: "",
      descricao: "",
      imagem_url: "",
      link_destino: "",
      cor_fundo: "#3B82F6",
      cor_texto: "#FFFFFF",
      prioridade: 1,
      frequencia_exibicao: 1,
      delay_exibicao: 3000,
      data_inicio: new Date().toISOString().split("T")[0],
      data_fim: "",
      ativo: true,
      ordem: 0,
    });
    setEditingModal(null);
    setImageFile(null);
    setImagePreview("");
  };

  const uploadImage = async (): Promise<string | null> => {
    if (!imageFile) return null;
    try {
      return await uploadPublicImage(imageFile, "modals", "modal");
    } catch (error) {
      console.error("Erro ao fazer upload:", error);
      return null;
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const allowedTypes = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "image/avif",
      ];

      if (!allowedTypes.includes(file.type)) {
        feedback.error("Formato não suportado. Use JPEG, PNG, WebP ou AVIF");
        e.target.value = "";
        return;
      }

      if (file.size > 2 * 1024 * 1024) {
        feedback.error("Arquivo muito grande. Máximo: 2MB");
        e.target.value = "";
        return;
      }

      setImageFile(file);
      const reader = new FileReader();
      reader.onload = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview("");
    setFormData((prev) => ({ ...prev, imagem_url: "" }));
  };

  const handleEdit = (modal: ModalPublicitario) => {
    const dataInicio = modal.data_inicio
      ? new Date(modal.data_inicio).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0];
    const dataFim = modal.data_fim
      ? new Date(modal.data_fim).toISOString().split("T")[0]
      : "";
    setFormData({
      cidade_id: modal.cidade_id,
      titulo: modal.titulo,
      subtitulo: modal.subtitulo || "",
      descricao: modal.descricao || "",
      imagem_url: modal.imagem_url || "",
      link_destino: modal.link_destino || "",
      cor_fundo: getSafeCssBackground(modal.cor_fundo, "#3B82F6"),
      cor_texto: getSafeCssHexColor(modal.cor_texto, "#FFFFFF"),
      prioridade: modal.prioridade || 1,
      frequencia_exibicao: modal.frequencia_exibicao || 1,
      delay_exibicao: modal.delay_exibicao || 3000,
      data_inicio: dataInicio,
      data_fim: dataFim,
      ativo: modal.ativo,
      ordem: modal.ordem || 0,
    });
    setImagePreview(getSafePublicImageUrl(modal.imagem_url, "modals") ?? "");
    setEditingModal(modal);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedForm = modalFormSchema.safeParse(formData);
    if (!parsedForm.success) {
      feedback.error(`${getValidationMessage(parsedForm.error)}`);
      return;
    }
    const modalInput = parsedForm.data;

    setLoading(true);
    try {
      let imageUrl = formData.imagem_url;
      if (imageFile) {
        const uploadedUrl = await uploadImage();
        if (uploadedUrl) {
          imageUrl = uploadedUrl;
        } else {
          feedback.error("Erro ao fazer upload da imagem");
          setLoading(false);
          return;
        }
      }
      const modalData = {
        cidade_id: modalInput.cidade_id,
        titulo: modalInput.titulo,
        subtitulo: modalInput.subtitulo,
        descricao: modalInput.descricao,
        imagem_url: imageUrl || null,
        link_destino: modalInput.link_destino,
        cor_fundo: modalInput.cor_fundo,
        cor_texto: modalInput.cor_texto,
        prioridade: modalInput.prioridade,
        frequencia_exibicao: modalInput.frequencia_exibicao,
        delay_exibicao: modalInput.delay_exibicao,
        data_inicio: new Date(modalInput.data_inicio).toISOString(),
        data_fim: modalInput.data_fim
          ? new Date(modalInput.data_fim).toISOString()
          : null,
        ativo: modalInput.ativo,
        ordem: modalInput.ordem,
      };
      await saveModal(modalData, editingModal?.id);
      invalidarModalAtivo();
      feedback.success(
        editingModal
          ? "Modal atualizado com sucesso!"
          : "Modal criado com sucesso!",
      );
      fetchModais();
      setShowForm(false);
      resetForm();
    } catch (error) {
      console.error("Erro:", error);
      feedback.error("Erro ao salvar modal");
    } finally {
      setLoading(false);
    }
  };

  const toggleAtivo = async (modal: ModalPublicitario) => {
    try {
      await setModalAtivo(modal.id, !modal.ativo);
      invalidarModalAtivo();
      setModais((prev) =>
        prev.map((m) => (m.id === modal.id ? { ...m, ativo: !m.ativo } : m)),
      );
      feedback.success(`Modal ${!modal.ativo ? "ativado" : "desativado"}!`);
    } catch (error) {
      console.error("Erro:", error);
      feedback.error("Erro ao alterar status");
    }
  };

  const deleteModal = async (modal: ModalPublicitario) => {
    const confirmado = await feedback.confirm({
      title: "Excluir modal",
      description: `Tem certeza que deseja excluir "${modal.titulo}"?`,
      confirmLabel: "Excluir",
    });
    if (!confirmado) return;
    try {
      await deleteModalById(modal.id);
      invalidarModalAtivo();
      setModais((prev) => prev.filter((m) => m.id !== modal.id));
      feedback.success("Modal deletado com sucesso!");
    } catch (error) {
      console.error("Erro:", error);
      feedback.error("Erro ao deletar modal");
    }
  };

  const getConfig = (prioridade: number) =>
    PRIORIDADE_CONFIG[prioridade as keyof typeof PRIORIDADE_CONFIG] ??
    PRIORIDADE_CONFIG[1];

  // ─── FORM ────────────────────────────────────────────────────────────────────
  if (showForm) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              setShowForm(false);
              resetForm();
            }}
            className="p-2 text-content-muted hover:text-content-primary hover:bg-brand-shadow rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-xl font-bold text-content-primary">
            {editingModal ? "✏️ Editar Modal" : "➕ Novo Modal Publicitário"}
          </h2>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-brand-shadow/60 border border-gold-subtle/30 rounded-lg p-6 space-y-6"
        >
          <div className="bg-brand-shadow border border-gold-subtle/30 p-4 rounded-lg">
            <label className="block text-content-primary font-medium mb-3">
              📸 Imagem do Modal
            </label>
            {imagePreview && (
              <div className="relative mb-4">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-48 object-cover rounded-lg"
                />
                <button
                  type="button"
                  onClick={removeImage}
                  className="absolute top-2 right-2 p-1 bg-status-closed text-brand-shadow rounded-full hover:bg-status-closed/80"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="absolute bottom-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
                  {imageFile ? "Nova imagem" : "Imagem atual"}
                </div>
              </div>
            )}
            {!imagePreview && (
              <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-gold-subtle border-dashed rounded-lg cursor-pointer hover:border-gold-base">
                <Upload className="w-8 h-8 text-content-muted mb-2" />
                <span className="text-content-subtitle">
                  Clique para fazer upload da imagem
                </span>
                <span className="text-content-muted text-sm mt-1">
                  Recomendado: 1200x600px | Máx: 2MB
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp,image/avif"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            )}
            {imagePreview && (
              <label className="flex items-center justify-center gap-2 w-full px-4 py-2 bg-gold-gradient text-brand-shadow rounded-lg hover:shadow-gold transition-all cursor-pointer">
                <Upload className="w-4 h-4" />
                Trocar Imagem
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp,image/avif"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label
                htmlFor="modal-cidade"
                className="block text-sm font-medium text-content-primary mb-2"
              >
                Cidade *
              </label>
              <CidadeSelect
                id="modal-cidade"
                value={formData.cidade_id}
                onChange={(cidadeId) =>
                  setFormData((prev) => ({ ...prev, cidade_id: cidadeId }))
                }
                className="w-full px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-content-primary mb-2">
                Título *
              </label>
              <input
                type="text"
                value={formData.titulo}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, titulo: e.target.value }))
                }
                className="w-full px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
                placeholder="Ex: Oferta Especial!"
                required
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-content-primary mb-2">
                Subtítulo
              </label>
              <input
                type="text"
                value={formData.subtitulo}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    subtitulo: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
                placeholder="Ex: Desconto de 30% em todos os produtos"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-content-primary mb-2">
                Descrição
              </label>
              <textarea
                value={formData.descricao}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    descricao: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
                rows={3}
                placeholder="Descrição detalhada da oferta..."
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-content-primary mb-2">
                Link de Destino (WhatsApp do comerciante)
              </label>
              <input
                type="url"
                value={formData.link_destino}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    link_destino: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
                placeholder={buildCityWhatsappUrl()}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-content-primary mb-2">
                Cor de Fundo
              </label>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={getSafeCssHexColor(formData.cor_fundo, "#3B82F6")}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        cor_fundo: e.target.value,
                      }))
                    }
                    className="w-12 h-10 rounded border border-gold-subtle/40"
                  />
                  <input
                    type="text"
                    value={formData.cor_fundo}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        cor_fundo: e.target.value,
                      }))
                    }
                    className="flex-1 px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
                    placeholder="#3B82F6 ou linear-gradient(...)"
                  />
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        cor_fundo:
                          "linear-gradient(135deg, #EF4444 0%, #DC2626 100%)",
                      }))
                    }
                    className="px-2 py-1 text-xs bg-gradient-to-r from-red-500 to-red-600 text-white rounded"
                  >
                    Vermelho
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        cor_fundo:
                          "linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)",
                      }))
                    }
                    className="px-2 py-1 text-xs bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded"
                  >
                    Azul
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        cor_fundo:
                          "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                      }))
                    }
                    className="px-2 py-1 text-xs bg-gradient-to-r from-green-500 to-green-600 text-white rounded"
                  >
                    Verde
                  </button>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-content-primary mb-2">
                Cor do Texto
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={formData.cor_texto}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      cor_texto: e.target.value,
                    }))
                  }
                  className="w-12 h-10 rounded border border-gold-subtle/40"
                />
                <input
                  type="text"
                  value={formData.cor_texto}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      cor_texto: e.target.value,
                    }))
                  }
                  className="flex-1 px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
                  placeholder="#FFFFFF"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-content-primary mb-2">
                Prioridade
              </label>
              <select
                value={formData.prioridade}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    prioridade: parseInt(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
              >
                <option value={1}>🥉 Bronze (Baixa)</option>
                <option value={2}>🥈 Prata (Média)</option>
                <option value={3}>👑 Ouro (Alta)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-content-primary mb-2">
                Ordem de Exibição
              </label>
              <input
                type="number"
                min="0"
                value={formData.ordem}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    ordem: parseInt(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-content-primary mb-2">
                Data de Início
              </label>
              <input
                type="date"
                value={formData.data_inicio}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    data_inicio: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-content-primary mb-2">
                Data de Fim (opcional)
              </label>
              <input
                type="date"
                value={formData.data_fim}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, data_fim: e.target.value }))
                }
                className="w-full px-3 py-2 bg-brand-shadow border border-gold-subtle/40 rounded-lg text-content-primary focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="flex items-center gap-2 text-sm font-medium text-content-primary">
                <input
                  type="checkbox"
                  checked={formData.ativo}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      ativo: e.target.checked,
                    }))
                  }
                  className="rounded border-gold-subtle/40 bg-brand-shadow text-gold-base focus:ring-gold-base/30"
                />
                Modal ativo
              </label>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="flex-1 py-2 px-4 border border-gold-subtle rounded-lg font-medium text-content-subtitle hover:bg-brand-shadow/50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2 px-4 bg-gold-gradient text-brand-shadow rounded-lg font-semibold hover:shadow-gold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {loading
                ? "Salvando..."
                : editingModal
                  ? "Atualizar"
                  : "Criar"}{" "}
              Modal
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ─── LIST ────────────────────────────────────────────────────────────────────
  const modaisFiltrados = filtroCidade
    ? modais.filter((modal) => modal.cidade_id === filtroCidade)
    : modais;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-content-primary">
          🎭 Modais Publicitários
        </h2>
        <CidadeFiltro value={filtroCidade} onChange={setFiltroCidade} />
        <div className="flex gap-2">
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-gold-gradient text-brand-shadow rounded-lg font-semibold hover:shadow-gold transition-all"
          >
            <Plus className="w-4 h-4" />
            Novo Modal
          </button>
        </div>
      </div>

      <div className="bg-brand-shadow/60 border border-gold-subtle rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-content-muted">
            ⏳ Carregando modais...
          </div>
        ) : modais.length === 0 ? (
          <div className="p-8 text-center text-content-muted">
            📭 Nenhum modal publicitário criado ainda.
          </div>
        ) : modaisFiltrados.length === 0 ? (
          <div className="p-8 text-center text-content-muted">
            Nenhum modal nesta cidade.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-brand-shadow border-b border-gold-subtle">
                <tr>
                  <th className="px-4 py-3 text-left text-content-primary font-medium">
                    Modal
                  </th>
                  <th className="px-4 py-3 text-center text-content-primary font-medium">
                    Prioridade
                  </th>
                  <th className="px-4 py-3 text-center text-content-primary font-medium">
                    Status
                  </th>
                  <th className="px-4 py-3 text-center text-content-primary font-medium">
                    Período
                  </th>
                  <th className="px-4 py-3 text-center text-content-primary font-medium">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold-subtle/20">
                {modaisFiltrados.map((modal) => {
                  const cfg = getConfig(modal.prioridade);
                  const modalImageUrl = getSafePublicImageUrl(
                    modal.imagem_url,
                    "modals",
                  );
                  const modalBackground = getSafeCssBackground(
                    modal.cor_fundo,
                    "#3B82F6",
                  );
                  return (
                    <tr key={modal.id} className="hover:bg-brand-shadow/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {modalImageUrl ? (
                            <img
                              src={modalImageUrl}
                              alt={modal.titulo}
                              className="w-12 h-12 object-cover rounded-lg"
                            />
                          ) : (
                            <div
                              className="w-12 h-12 rounded-lg flex items-center justify-center text-white font-bold text-sm"
                              style={{ background: modalBackground }}
                            >
                              {modal.titulo.charAt(0)}
                            </div>
                          )}
                          <div>
                            <p className="text-content-primary font-medium">
                              {modal.titulo}
                            </p>
                            {modal.subtitulo && (
                              <p className="text-content-muted text-sm">
                                {modal.subtitulo}
                              </p>
                            )}
                            <div className="mt-1">
                              <CidadeEtiqueta cidadeId={modal.cidade_id} />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${cfg.listBg} ${cfg.listText}`}
                        >
                          {cfg.emoji} {cfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => toggleAtivo(modal)}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-colors ${modal.ativo ? "bg-status-open/20 text-status-open hover:bg-status-open/30 border border-status-open/30" : "bg-status-closed/20 text-status-closed hover:bg-status-closed/30 border border-status-closed/30"}`}
                        >
                          <div
                            className={`w-2 h-2 rounded-full ${modal.ativo ? "bg-status-open" : "bg-status-closed"}`}
                          />
                          {modal.ativo ? "Ativo" : "Inativo"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-center text-content-muted text-sm">
                        {modal.data_inicio &&
                          new Date(modal.data_inicio).toLocaleDateString(
                            "pt-BR",
                          )}
                        {modal.data_fim && (
                          <>
                            <br />
                            até{" "}
                            {new Date(modal.data_fim).toLocaleDateString(
                              "pt-BR",
                            )}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => setPreviewModal(modal)}
                            className="p-2 text-gold-base hover:text-gold-highlight hover:bg-brand-shadow rounded-lg transition-colors"
                            title="Visualizar"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(modal)}
                            className="p-2 text-gold-highlight hover:text-gold-base hover:bg-brand-shadow rounded-lg transition-colors"
                            title="Editar"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteModal(modal)}
                            className="p-2 text-status-closed hover:text-status-closed/80 hover:bg-brand-shadow rounded-lg transition-colors"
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

      {/* ─── PREVIEW — updated design ───────────────────────────────────────── */}
      {previewModal &&
        (() => {
          const cfg = getConfig(previewModal.prioridade);
          const previewBackground = getSafeCssBackground(
            previewModal.cor_fundo,
            "#3B82F6",
          );
          const previewSolidBackground = getSafeCssHexColor(
            previewModal.cor_fundo,
            "#3B82F6",
          );
          const previewTextColor = getSafeCssHexColor(
            previewModal.cor_texto,
            "#FFFFFF",
          );
          const previewImageUrl = getSafePublicImageUrl(
            previewModal.imagem_url,
            "modals",
          );
          return (
            <>
              <style>{`
              @keyframes modal-in {
                from { opacity: 0; transform: scale(0.92) translateY(16px); }
                to   { opacity: 1; transform: scale(1) translateY(0); }
              }
              @keyframes badge-pop {
                0%   { transform: scale(0) rotate(-12deg); }
                70%  { transform: scale(1.15) rotate(3deg); }
                100% { transform: scale(1) rotate(0deg); }
              }
              .preview-card  { animation: modal-in 0.35s cubic-bezier(0.34,1.56,0.64,1) forwards; }
              .preview-badge { animation: badge-pop 0.5s cubic-bezier(0.34,1.56,0.64,1) 0.3s both; }
              .preview-cta   { transition: transform 0.15s ease; }
              .preview-cta:hover { transform: scale(1.02); }
              .preview-cta:active { transform: scale(0.97); }
            `}</style>

              <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4"
                style={{
                  background: "rgba(0,0,0,0.72)",
                  backdropFilter: "blur(4px)",
                }}
                onClick={() => setPreviewModal(null)}
              >
                {/* Preview label */}
                <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white/10 backdrop-blur text-white text-xs font-semibold px-3 py-1 rounded-full border border-white/20">
                  👁️ Pré-visualização
                </div>

                <div
                  className="preview-card w-full max-w-sm rounded-3xl overflow-hidden"
                  style={{
                    background: previewBackground,
                    color: previewTextColor,
                    position: "relative",
                    boxShadow: `0 24px 60px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.08), 0 0 40px ${cfg.glowColor}`,
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Imagem */}
                  {previewImageUrl && (
                    <div className="relative h-48 overflow-hidden">
                      <img
                        src={previewImageUrl}
                        alt={previewModal.titulo}
                        className="w-full h-full object-cover"
                        style={{ objectPosition: "center 30%" }}
                      />
                      <div
                        className="absolute inset-x-0 bottom-0 h-20"
                        style={{
                          background: `linear-gradient(to top, ${previewSolidBackground} 30%, transparent 100%)`,
                        }}
                      />
                    </div>
                  )}

                  {/* Content */}
                  <div className="px-6 pb-6" style={{ paddingTop: "16px" }}>
                    <div className="text-center">
                      <h2
                        className="font-extrabold leading-tight mb-1"
                        style={{
                          fontSize: "1.375rem",
                          letterSpacing: "-0.02em",
                        }}
                      >
                        {previewModal.titulo}
                      </h2>
                      {previewModal.subtitulo && (
                        <p
                          className="font-semibold mb-2"
                          style={{ fontSize: "0.95rem", opacity: 0.85 }}
                        >
                          {previewModal.subtitulo}
                        </p>
                      )}
                      {previewModal.descricao && (
                        <p
                          className="mb-5 leading-relaxed"
                          style={{ fontSize: "0.875rem", opacity: 0.72 }}
                        >
                          {previewModal.descricao}
                        </p>
                      )}
                    </div>

                    {/* CTA */}
                    <button
                      className="preview-cta w-full flex items-center justify-center gap-2 rounded-2xl font-bold"
                      style={{
                        background: cfg.ctaBg,
                        color: cfg.ctaText,
                        padding: "14px 20px",
                        fontSize: "0.95rem",
                        minHeight: "52px",
                        boxShadow: `0 4px 20px ${cfg.glowColor}`,
                      }}
                    >
                      <ShoppingBag size={18} strokeWidth={2.5} />
                      Pedir agora pelo WhatsApp
                    </button>

                    <button
                      onClick={() => setPreviewModal(null)}
                      className="w-full text-center mt-3 text-xs"
                      style={{ opacity: 0.45 }}
                    >
                      Agora não
                    </button>
                  </div>

                  {/* Close button */}
                  <button
                    onClick={() => setPreviewModal(null)}
                    className="absolute top-3 right-3 z-20 flex items-center justify-center rounded-full"
                    style={{
                      width: 32,
                      height: 32,
                      background: "rgba(0,0,0,0.35)",
                      backdropFilter: "blur(6px)",
                    }}
                  >
                    <X size={16} color="white" strokeWidth={2.5} />
                  </button>

                  {/* Badge prioridade */}
                  <div
                    className="preview-badge absolute top-3 left-3 z-20 flex items-center gap-1 rounded-full px-3 py-1"
                    style={{
                      background: cfg.badgeBg,
                      color: cfg.badgeText,
                      fontSize: "0.7rem",
                      fontWeight: 800,
                      letterSpacing: "0.06em",
                      boxShadow: `0 2px 12px ${cfg.glowColor}`,
                    }}
                  >
                    {cfg.emoji} {cfg.label}
                  </div>
                </div>
              </div>
            </>
          );
        })()}
    </div>
  );
}
