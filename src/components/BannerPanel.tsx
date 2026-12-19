import { useState, useEffect } from "react";
import { useFeedback } from "../contexts/FeedbackContext";
import { useQueryClient } from "@tanstack/react-query";
import {
  Upload,
  Save,
  Trash2,
  Eye,
  Edit,
  Plus,
  List,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { getSafePublicImageUrl } from "../lib/publicImages";
import {
  bannersQueryKeys,
  deleteBanner,
  getBanners,
  saveBanner,
} from "../services/bannersService";
import { uploadPublicImage } from "../services/publicImageService";
import { bannerFormSchema, getValidationMessage } from "../lib/validation";
import { CidadeEtiqueta, CidadeFiltro, CidadeSelect } from "./CidadeCampos";

interface Banner {
  id: string;
  titulo: string | null;
  subtitulo: string | null;
  imagem: string;
  imagem_fundo: string;
  link_url: string | null;
  ordem: number;
  ativo: boolean;
  created_at: string;
  cidade_id: string;
}

interface ImageValidation {
  isValid: boolean;
  message: string;
  type: "error" | "warning" | "success";
}

export function BannerPanel() {
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  // The Home reads the active banners from the React Query cache
  const invalidarBannersAtivos = () =>
    queryClient.invalidateQueries({ queryKey: bannersQueryKeys.root });
  const [view, setView] = useState<"list" | "create" | "edit">("list");
  const [banners, setBanners] = useState<Banner[]>([]);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [loading, setLoading] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [mobileImageFile, setMobileImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [mobileImagePreview, setMobileImagePreview] = useState<string>("");
  const [imageValidation, setImageValidation] =
    useState<ImageValidation | null>(null);
  const [mobileImageValidation, setMobileImageValidation] =
    useState<ImageValidation | null>(null);

  const [filtroCidade, setFiltroCidade] = useState("");
  const [formData, setFormData] = useState({
    cidade_id: "",
    titulo: "",
    subtitulo: "",
    link_url: "",
    ordem: 1,
    ativo: true,
  });

  useEffect(() => {
    loadBanners();
  }, []);

  const loadBanners = async () => {
    try {
      setBanners(await getBanners());
    } catch (error) {
      console.error("Erro ao carregar banners:", error);
    }
  };

  const resetForm = () => {
    setFormData({
      cidade_id: "",
      titulo: "",
      subtitulo: "",
      link_url: "",
      ordem: 1,
      ativo: true,
    });
    setImageFile(null);
    setMobileImageFile(null);
    setImagePreview("");
    setMobileImagePreview("");
    setImageValidation(null);
    setMobileImageValidation(null);
    setEditingBanner(null);
  };

  const handleEdit = (banner: Banner) => {
    setEditingBanner(banner);
    setFormData({
      cidade_id: banner.cidade_id,
      titulo: banner.titulo || "",
      subtitulo: banner.subtitulo || "",
      link_url: banner.link_url || "",
      ordem: banner.ordem,
      ativo: banner.ativo,
    });
    const desktopImage = getSafePublicImageUrl(banner.imagem, "banners") ?? "";
    const mobileImage =
      getSafePublicImageUrl(banner.imagem_fundo, "banners") || desktopImage;
    setImagePreview(desktopImage);
    setMobileImagePreview(mobileImage);
    setImageValidation({
      isValid: true,
      message: "Imagem web atual carregada",
      type: "success",
    });
    setMobileImageValidation({
      isValid: true,
      message: "Imagem mobile atual carregada",
      type: "success",
    });
    setView("edit");
  };

  const handleDelete = async (bannerId: string) => {
    const confirmado = await feedback.confirm({
      title: "Excluir banner",
      description: "Tem certeza que deseja excluir este banner?",
      confirmLabel: "Excluir",
    });
    if (!confirmado) return;

    try {
      await deleteBanner(bannerId);
      invalidarBannersAtivos();

      feedback.success("Banner excluído com sucesso!");
      loadBanners();
    } catch (error) {
      console.error("Erro ao excluir banner:", error);
      feedback.error("Erro ao excluir banner");
    }
  };

  const validateImage = (file: File): ImageValidation => {
    const maxSize = 4 * 1024 * 1024; // 4MB
    const idealSize = 500 * 1024; // 500KB
    const allowedTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/avif",
    ];

    // Verificar tipo
    if (!allowedTypes.includes(file.type)) {
      return {
        isValid: false,
        message: "❌ Formato não suportado. Use JPEG, PNG, WebP ou AVIF",
        type: "error",
      };
    }

    // Verificar tamanho
    if (file.size > maxSize) {
      return {
        isValid: false,
        message: `❌ Arquivo muito grande (${(file.size / 1024 / 1024).toFixed(1)}MB). Máximo: 2MB`,
        type: "error",
      };
    }

    if (file.size > idealSize) {
      return {
        isValid: true,
        message: `⚠️ Arquivo grande (${(file.size / 1024).toFixed(0)}KB). Recomendado: até 500KB`,
        type: "warning",
      };
    }

    return {
      isValid: true,
      message: `✅ Imagem otimizada (${(file.size / 1024).toFixed(0)}KB)`,
      type: "success",
    };
  };

  const resizeImage = (
    file: File,
    maxWidth: number = 1200,
    maxHeight: number = 600,
    quality: number = 0.8,
  ): Promise<File> => {
    return new Promise((resolve) => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d")!;
      const img = new Image();

      img.onload = () => {
        // Calculate new dimensions keeping the aspect ratio
        let { width, height } = img;

        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        if (height > maxHeight) {
          width = (width * maxHeight) / height;
          height = maxHeight;
        }

        canvas.width = width;
        canvas.height = height;

        // Draw the resized image
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to blob
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const resizedFile = new File([blob], file.name, {
                type: "image/jpeg",
                lastModified: Date.now(),
              });
              resolve(resizedFile);
            } else {
              resolve(file);
            }
          },
          "image/jpeg",
          quality,
        );
      };

      img.src = URL.createObjectURL(file);
    });
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate the original image
    const validation = validateImage(file);
    setImageValidation(validation);

    if (!validation.isValid) {
      setImageFile(null);
      setImagePreview("");
      return;
    }

    try {
      // Resize if necessary
      let processedFile = file;

      if (file.size > 500 * 1024 || validation.type === "warning") {
        processedFile = await resizeImage(file, 1920, 560);
        const newValidation = validateImage(processedFile);
        setImageValidation({
          ...newValidation,
          message: `✅ Imagem otimizada automaticamente (${(processedFile.size / 1024).toFixed(0)}KB)`,
        });
      }

      setImageFile(processedFile);

      // Gerar preview
      const reader = new FileReader();
      reader.onload = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(processedFile);
    } catch (error) {
      console.error("Erro ao processar imagem:", error);
      setImageValidation({
        isValid: false,
        message: "❌ Erro ao processar imagem",
        type: "error",
      });
    }
  };

  const handleMobileImageChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImage(file);
    setMobileImageValidation(validation);

    if (!validation.isValid) {
      setMobileImageFile(null);
      setMobileImagePreview("");
      return;
    }

    try {
      let processedFile = file;

      if (file.size > 500 * 1024 || validation.type === "warning") {
        processedFile = await resizeImage(file, 1080, 600);
        const newValidation = validateImage(processedFile);
        setMobileImageValidation({
          ...newValidation,
          message: `Imagem mobile otimizada automaticamente (${(processedFile.size / 1024).toFixed(0)}KB)`,
        });
      }

      setMobileImageFile(processedFile);

      const reader = new FileReader();
      reader.onload = () => setMobileImagePreview(reader.result as string);
      reader.readAsDataURL(processedFile);
    } catch (error) {
      console.error("Erro ao processar imagem mobile:", error);
      setMobileImageValidation({
        isValid: false,
        message: "Erro ao processar imagem mobile",
        type: "error",
      });
    }
  };

  const uploadImage = async (
    file: File | null,
    prefix = "banner",
  ): Promise<string | null> => {
    if (!file) return null;

    try {
      return await uploadPublicImage(file, "banners", prefix);
    } catch (error) {
      console.error("Erro ao fazer upload:", error);
      return null;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!imagePreview) {
      feedback.error("Selecione uma imagem para o banner");
      return;
    }

    if (imageValidation && !imageValidation.isValid) {
      feedback.error("Corrija os problemas da imagem antes de continuar");
      return;
    }

    if (mobileImageValidation && !mobileImageValidation.isValid) {
      feedback.error("Corrija os problemas da imagem mobile antes de continuar");
      return;
    }

    const parsedForm = bannerFormSchema.safeParse(formData);
    if (!parsedForm.success) {
      feedback.error(`${getValidationMessage(parsedForm.error)}`);
      return;
    }
    const bannerInput = parsedForm.data;

    setLoading(true);

    try {
      let imageUrl = imagePreview;
      let mobileImageUrl = mobileImagePreview || imagePreview;

      // If there is a new image file, upload it
      if (imageFile) {
        const uploadedUrl = await uploadImage(imageFile, "banner-web");
        if (!uploadedUrl) {
          throw new Error("Falha no upload da imagem");
        }
        imageUrl = uploadedUrl;
      }

      if (mobileImageFile) {
        const uploadedMobileUrl = await uploadImage(
          mobileImageFile,
          "banner-mobile",
        );
        if (!uploadedMobileUrl) {
          throw new Error("Falha no upload da imagem mobile");
        }
        mobileImageUrl = uploadedMobileUrl;
      }

      const bannerData = {
        cidade_id: bannerInput.cidade_id,
        titulo: bannerInput.titulo,
        subtitulo: bannerInput.subtitulo,
        imagem: imageUrl,
        imagem_fundo: mobileImageUrl,
        link_url: bannerInput.link_url,
        ordem: bannerInput.ordem,
        ativo: bannerInput.ativo,
      };

      await saveBanner(bannerData, editingBanner?.id);
      invalidarBannersAtivos();
      feedback.success(
        editingBanner
          ? "Banner atualizado com sucesso!"
          : "Banner criado com sucesso!",
      );

      resetForm();
      setView("list");
      loadBanners();
    } catch (error) {
      console.error("Erro:", error);
      feedback.error(`Erro ao ${editingBanner ? "atualizar" : "criar"} banner`);
    } finally {
      setLoading(false);
    }
  };

  const bannersFiltrados = filtroCidade
    ? banners.filter((banner) => banner.cidade_id === filtroCidade)
    : banners;

  const renderBannerList = () => (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-content-primary flex items-center gap-2">
          <List className="w-6 h-6" />
          Banners Existentes ({bannersFiltrados.length})
        </h2>
        <CidadeFiltro value={filtroCidade} onChange={setFiltroCidade} />
        <button
          onClick={() => {
            resetForm();
            setView("create");
          }}
          className="bg-gold-base/20 hover:bg-gold-base/30 text-gold-base px-4 py-2 rounded-lg flex items-center gap-2 transition-colors border border-gold-base/30"
        >
          <Plus className="w-4 h-4" />
          Novo Banner
        </button>
      </div>

      {banners.length === 0 ? (
        <div className="bg-brand-shadow/60 backdrop-blur-sm p-8 rounded-lg text-center border border-gold-subtle shadow-brand-lg">
          <div className="text-content-muted mb-4">
            <Eye className="w-12 h-12 mx-auto mb-2" />
            <p>Nenhum banner encontrado</p>
          </div>
          <button
            onClick={() => {
              resetForm();
              setView("create");
            }}
            className="bg-gold-base/20 hover:bg-gold-base/30 text-gold-base px-6 py-3 rounded-lg flex items-center gap-2 mx-auto transition-colors border border-gold-base/30"
          >
            <Plus className="w-4 h-4" />
            Criar Primeiro Banner
          </button>
        </div>
      ) : bannersFiltrados.length === 0 ? (
        <p className="text-center text-content-muted">
          Nenhum banner nesta cidade.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {bannersFiltrados.map((banner) => {
            const bannerImageUrl = getSafePublicImageUrl(
              banner.imagem,
              "banners",
            );

            return (
              <div
                key={banner.id}
                className="bg-brand-shadow/60 backdrop-blur-sm rounded-lg overflow-hidden border border-gold-subtle shadow-brand-lg"
              >
              <div className="relative">
                {bannerImageUrl ? (
                  <img
                    src={bannerImageUrl}
                    alt={banner.titulo || "Banner"}
                    width={400}
                    height={128}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-32 object-cover"
                  />
                ) : (
                  <div className="flex h-32 items-center justify-center bg-brand-base text-sm font-semibold text-content-muted">
                    Imagem invalida
                  </div>
                )}
                <div className="absolute top-2 right-2 flex gap-1">
                  <span
                    className={`px-2 py-1 text-xs rounded-full border ${
                      banner.ativo
                        ? "bg-status-open/20 text-status-open border-status-open/40"
                        : "bg-status-closed/20 text-status-closed border-status-closed/40"
                    }`}
                  >
                    {banner.ativo ? "Ativo" : "Inativo"}
                  </span>
                </div>
                <div className="absolute bottom-2 left-2 flex gap-1">
                  <span className="bg-brand-shadow/80 text-content-primary px-2 py-1 text-xs rounded border border-gold-subtle/30">
                    Ordem: {banner.ordem}
                  </span>
                  <CidadeEtiqueta cidadeId={banner.cidade_id} />
                </div>
              </div>

              <div className="p-4">
                <h3 className="text-content-primary font-medium mb-1">
                  {banner.titulo || "Sem título"}
                </h3>
                <p className="text-content-muted text-sm mb-3">
                  {banner.subtitulo || "Sem subtítulo"}
                </p>

                {banner.link_url && (
                  <p className="text-gold-base text-xs mb-3 truncate">
                    🔗 {banner.link_url}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(banner)}
                    className="flex-1 bg-gold-base/20 hover:bg-gold-base/30 text-gold-base px-3 py-2 rounded text-sm flex items-center justify-center gap-1 transition-colors border border-gold-base/30"
                  >
                    <Edit className="w-3 h-3" />
                    Editar
                  </button>
                  <button
                    onClick={() => handleDelete(banner.id)}
                    className="bg-status-closed/20 hover:bg-status-closed/30 text-status-closed px-3 py-2 rounded text-sm flex items-center justify-center transition-colors border border-status-closed/40"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderBannerForm = () => (
    <div className="max-w-6xl mx-auto">
      {/* Optimization Guide */}
      <div className="bg-gold-base/10 border border-gold-base/30 rounded-lg p-4 mb-6">
        <h3 className="text-gold-base font-medium mb-2 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          📸 Guia para Imagens Perfeitas
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="text-content-subtitle">
            <strong>Dimensões Ideais:</strong>
            <br />
            • Web: 1920x560px
            <br />• Mobile/PWA: 1080x600px
          </div>
          <div className="text-content-subtitle">
            <strong>Formato & Tamanho:</strong>
            <br />
            • JPEG, PNG, WebP ou AVIF
            <br />• Máximo: 2MB | Ideal: 500KB
          </div>
          <div className="text-content-subtitle">
            <strong>Dicas de Qualidade:</strong>
            <br />
            • Use imagens nítidas
            <br />• Evite texto muito pequeno
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-brand-shadow/60 backdrop-blur-sm p-6 rounded-lg border border-gold-subtle shadow-brand-lg">
              <label className="block text-content-primary font-medium mb-3">
                📸 Imagem do Banner *
              </label>

              {imagePreview ? (
                <div className="relative">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    width={600}
                    height={192}
                    loading="lazy"
                    decoding="async"
                    className="w-full aspect-[31/9] object-cover rounded-lg border border-gold-subtle/30"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview("");
                      setImageValidation(null);
                    }}
                    className="absolute top-2 right-2 p-1 bg-status-closed text-content-primary rounded-full hover:bg-status-closed/80 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex min-h-40 aspect-[31/9] w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-gold-subtle/50 cursor-pointer transition-colors hover:border-gold-base">
                  <Upload className="w-8 h-8 text-content-muted mb-2" />
                  <span className="text-content-muted">
                    Clique para fazer upload
                  </span>
                  <span className="text-content-muted text-sm mt-1">
                    Ideal: 1920x560px | Máx: 2MB
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp,image/avif"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
              )}

              {/* Image Validation */}
              {imageValidation && (
                <div
                  className={`mt-3 p-3 rounded-lg border flex items-center gap-2 ${
                    imageValidation.type === "error"
                      ? "bg-status-closed/20 border-status-closed/40 text-status-closed"
                      : imageValidation.type === "warning"
                        ? "bg-gold-deep/20 border-gold-deep/40 text-gold-deep"
                        : "bg-status-open/20 border-status-open/40 text-status-open"
                  }`}
                >
                  {imageValidation.type === "error" && (
                    <AlertCircle className="w-4 h-4" />
                  )}
                  {imageValidation.type === "warning" && (
                    <AlertCircle className="w-4 h-4" />
                  )}
                  {imageValidation.type === "success" && (
                    <CheckCircle className="w-4 h-4" />
                  )}
                  <span className="text-sm">{imageValidation.message}</span>
                </div>
              )}
            </div>

            <div className="bg-brand-shadow/60 backdrop-blur-sm p-6 rounded-lg border border-gold-subtle shadow-brand-lg">
              <label className="block text-content-primary font-medium mb-3">
                Imagem mobile/PWA
              </label>

              {mobileImagePreview ? (
                <div className="relative">
                  <img
                    src={mobileImagePreview}
                    alt="Preview mobile"
                    width={600}
                    height={333}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-48 object-cover rounded-lg border border-gold-subtle/30"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setMobileImageFile(null);
                      setMobileImagePreview("");
                      setMobileImageValidation(null);
                    }}
                    className="absolute top-2 right-2 p-1 bg-status-closed text-content-primary rounded-full hover:bg-status-closed/80 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-gold-subtle/50 border-dashed rounded-lg cursor-pointer hover:border-gold-base transition-colors">
                  <Upload className="w-8 h-8 text-content-muted mb-2" />
                  <span className="text-content-muted">
                    Clique para fazer upload mobile
                  </span>
                  <span className="text-content-muted text-sm mt-1">
                    Ideal: 1080x600px | se vazio, usa a imagem web
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp,image/avif"
                    onChange={handleMobileImageChange}
                    className="hidden"
                  />
                </label>
              )}

              {mobileImageValidation && (
                <div
                  className={`mt-3 p-3 rounded-lg border flex items-center gap-2 ${
                    mobileImageValidation.type === "error"
                      ? "bg-status-closed/20 border-status-closed/40 text-status-closed"
                      : mobileImageValidation.type === "warning"
                        ? "bg-gold-deep/20 border-gold-deep/40 text-gold-deep"
                        : "bg-status-open/20 border-status-open/40 text-status-open"
                  }`}
                >
                  {mobileImageValidation.type === "success" ? (
                    <CheckCircle className="w-4 h-4" />
                  ) : (
                    <AlertCircle className="w-4 h-4" />
                  )}
                  <span className="text-sm">
                    {mobileImageValidation.message}
                  </span>
                </div>
              )}
            </div>

            <div className="bg-brand-shadow/60 backdrop-blur-sm p-6 rounded-lg space-y-4 border border-gold-subtle shadow-brand-lg">
              <h3 className="text-content-primary font-medium text-lg mb-4">
                📝 Informações do Banner
              </h3>

              <div>
                <label
                  htmlFor="banner-cidade"
                  className="block text-content-subtitle text-sm mb-2"
                >
                  Cidade *
                </label>
                <CidadeSelect
                  id="banner-cidade"
                  value={formData.cidade_id}
                  onChange={(cidadeId) =>
                    setFormData({ ...formData, cidade_id: cidadeId })
                  }
                  className="w-full p-3 bg-brand-shadow text-content-primary rounded-lg border border-gold-subtle/30 focus:border-gold-base focus:outline-none focus:ring-1 focus:ring-gold-base/50 transition-colors"
                />
              </div>

              <div>
                <label className="block text-content-subtitle text-sm mb-2">
                  Título (opcional)
                </label>
                <input
                  type="text"
                  value={formData.titulo}
                  onChange={(e) =>
                    setFormData({ ...formData, titulo: e.target.value })
                  }
                  className="w-full p-3 bg-brand-shadow text-content-primary rounded-lg border border-gold-subtle/30 focus:border-gold-base focus:outline-none focus:ring-1 focus:ring-gold-base/50 transition-colors"
                  placeholder="Ex: Promoção Especial"
                />
              </div>

              <div>
                <label className="block text-content-subtitle text-sm mb-2">
                  Subtítulo (opcional)
                </label>
                <input
                  type="text"
                  value={formData.subtitulo}
                  onChange={(e) =>
                    setFormData({ ...formData, subtitulo: e.target.value })
                  }
                  className="w-full p-3 bg-brand-shadow text-content-primary rounded-lg border border-gold-subtle/30 focus:border-gold-base focus:outline-none focus:ring-1 focus:ring-gold-base/50 transition-colors"
                  placeholder="Ex: Até 50% de desconto"
                />
              </div>

              <div>
                <label className="block text-content-subtitle text-sm mb-2">
                  Link de Direcionamento (opcional)
                </label>
                <input
                  type="url"
                  value={formData.link_url}
                  onChange={(e) =>
                    setFormData({ ...formData, link_url: e.target.value })
                  }
                  className="w-full p-3 bg-brand-shadow text-content-primary rounded-lg border border-gold-subtle/30 focus:border-gold-base focus:outline-none focus:ring-1 focus:ring-gold-base/50 transition-colors"
                  placeholder="https://exemplo.com ou deixe vazio"
                />
                <p className="text-content-muted text-xs mt-1">
                  Se preenchido, o banner será clicável
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-content-subtitle text-sm mb-2">
                    Ordem de Exibição
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.ordem}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        ordem: parseInt(e.target.value),
                      })
                    }
                    className="w-full p-3 bg-brand-shadow text-content-primary rounded-lg border border-gold-subtle/30 focus:border-gold-base focus:outline-none focus:ring-1 focus:ring-gold-base/50 transition-colors"
                  />
                  <p className="text-content-muted text-xs mt-1">
                    Menor número = maior prioridade
                  </p>
                </div>

                <div>
                  <label className="block text-content-subtitle text-sm mb-2">
                    Status
                  </label>
                  <select
                    value={formData.ativo ? "ativo" : "inativo"}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        ativo: e.target.value === "ativo",
                      })
                    }
                    className="w-full p-3 bg-brand-shadow text-content-primary rounded-lg border border-gold-subtle/30 focus:border-gold-base focus:outline-none focus:ring-1 focus:ring-gold-base/50 transition-colors"
                  >
                    <option value="ativo">✅ Ativo</option>
                    <option value="inativo">❌ Inativo</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setView("list");
                }}
                className="flex-1 bg-brand-shadow hover:bg-brand-shadow/80 text-content-subtitle font-medium py-3 px-6 rounded-lg transition-colors border border-gold-subtle/30"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={
                  loading ||
                  Boolean(imageValidation && !imageValidation.isValid) ||
                  Boolean(mobileImageValidation && !mobileImageValidation.isValid)
                }
                className="flex-1 bg-gold-gradient hover:shadow-gold disabled:bg-brand-shadow text-brand-shadow font-medium py-3 px-6 rounded-lg transition-all flex items-center justify-center gap-2 border border-gold-base"
              >
                {loading ? (
                  <>⏳ {editingBanner ? "Atualizando" : "Criando"}...</>
                ) : (
                  <>
                    <Save className="w-5 h-5" />
                    {editingBanner ? "Atualizar Banner" : "Criar Banner"}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        <div>
          <div className="bg-brand-shadow/60 backdrop-blur-sm p-6 rounded-lg sticky top-4 border border-gold-subtle shadow-brand-lg">
            <h3 className="text-content-primary font-medium text-lg mb-4 flex items-center gap-2">
              <Eye className="w-5 h-5" />
              Preview do Banner
            </h3>

            <div className="bg-brand-shadow rounded-lg overflow-hidden border border-gold-subtle/30">
              {imagePreview ? (
                <div className="relative">
                  <img
                    src={imagePreview}
                    alt="Preview do banner"
                    width={600}
                    height={174}
                    loading="lazy"
                    decoding="async"
                    className="w-full aspect-[31/9] object-cover"
                  />

                  {/* Subtler overlay only if there is text */}
                  {(formData.titulo || formData.subtitulo) && (
                    <div className="absolute inset-0 bg-gradient-to-r from-brand-shadow/60 via-brand-shadow/20 to-transparent flex flex-col justify-center items-center text-center p-4">
                      {formData.titulo && (
                        <h2 className="text-content-primary text-xl font-bold mb-2 drop-shadow-lg">
                          {formData.titulo}
                        </h2>
                      )}
                      {formData.subtitulo && (
                        <p className="text-content-subtitle text-sm drop-shadow-lg">
                          {formData.subtitulo}
                        </p>
                      )}
                      {formData.link_url && (
                        <div className="mt-3 px-4 py-2 bg-gold-gradient text-brand-shadow text-sm rounded-lg">
                          Clicável
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex aspect-[31/9] items-center justify-center text-content-muted">
                  📸 Selecione uma imagem para ver o preview
                </div>
              )}
            </div>

            <div className="mt-4 bg-brand-shadow rounded-lg overflow-hidden border border-gold-subtle/30">
              <div className="px-3 py-2 text-xs font-medium text-content-muted">
                Preview mobile/PWA
              </div>
              {mobileImagePreview || imagePreview ? (
                <img
                  src={mobileImagePreview || imagePreview}
                  alt="Preview mobile do banner"
                  width={600}
                  height={333}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-48 object-cover"
                />
              ) : (
                <div className="h-32 flex items-center justify-center text-content-muted">
                  Sem imagem mobile
                </div>
              )}
            </div>

            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-content-muted">
                <span>Título:</span>
                <span className="text-content-primary">
                  {formData.titulo || "Não definido"}
                </span>
              </div>
              <div className="flex justify-between text-content-muted">
                <span>Subtítulo:</span>
                <span className="text-content-primary">
                  {formData.subtitulo || "Nenhum"}
                </span>
              </div>
              <div className="flex justify-between text-content-muted">
                <span>Link:</span>
                <span className="text-content-primary">
                  {formData.link_url ? "✅ Sim" : "❌ Não"}
                </span>
              </div>
              <div className="flex justify-between text-content-muted">
                <span>Ordem:</span>
                <span className="text-content-primary">{formData.ordem}</span>
              </div>
              <div className="flex justify-between text-content-muted">
                <span>Status:</span>
                <span
                  className={formData.ativo ? "text-status-open" : "text-status-closed"}
                >
                  {formData.ativo ? "✅ Ativo" : "❌ Inativo"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-content-primary">
        🎨{" "}
        {view === "list"
          ? "Gerenciar Banners"
          : view === "edit"
            ? "Editar Banner"
            : "Criar Novo Banner"}
      </h2>

      {view === "list" ? renderBannerList() : renderBannerForm()}
    </div>
  );
}
