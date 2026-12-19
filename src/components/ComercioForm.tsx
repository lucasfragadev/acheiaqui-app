import { useState } from "react";
import { useFeedback } from "../contexts/FeedbackContext";
import { useQueryClient } from "@tanstack/react-query";
import {
  Save,
  Upload,
  Trash2,
  MapPin,
  Search,
  ExternalLink,
} from "lucide-react";
import { validatePublicImageFile } from "../lib/publicImages";
import { commerceFormSchema, getValidationMessage } from "../lib/validation";
import {
  geocodeAddress,
  getGoogleGeocodingErrorMessage,
} from "../lib/googleGeocoding";
import type { Comercio } from "../types/database";
import {
  comerciosQueryKeys,
  createComercio,
  updateComercio,
} from "../services/comerciosService";
import { uploadPublicImage } from "../services/publicImageService";
import { useCidade } from "../hooks/useCidades";
import { CidadeSelect } from "./CidadeCampos";

interface ComercioFormProps {
  // Without a business: creates a new one. With a business: edits that one.
  comercio?: Comercio;
  onSaved: (comercio: Comercio) => void;
  onCancel?: () => void;
}

const MAX_IMAGES = 5;

const categorias = [
  "Academias",
  "Agropecuária",
  "Alimentação",
  "Automotivo",
  "Bazar",
  "Bebidas",
  "Beleza",
  "Casa",
  "Comunicação",
  "Construção",
  "Decoração",
  "Delivery",
  "Educação",
  "Eletrônicos",
  "Eventos",
  "Farmácia",
  "Fitness",
  "Fretes",
  "Imóveis",
  "Influencer",
  "Informática",
  "Lazer",
  "Mídia",
  "Moda",
  "Mototáxi",
  "Pet",
  "Saúde",
  "Serviços",
  "Serviços Essenciais",
  "Supermercado",
  "Variedades",
  "Vestuário",
  "Outros",
];

const sectionClassName =
  "bg-brand-base/60 backdrop-blur-sm border border-gold-subtle p-6 rounded-lg";
const inputClassName =
  "w-full p-3 bg-brand-shadow text-content-primary rounded-lg border border-gold-subtle focus:border-gold-base focus:ring-2 focus:ring-gold-base/20 outline-none placeholder:text-content-muted";
const labelClassName = "block text-content-subtitle text-sm mb-2";

// Basic validation for coordinates in Brazil
const validarCoordenadas = (lat: string, lng: string) => {
  const latitude = parseFloat(lat);
  const longitude = parseFloat(lng);

  if (isNaN(latitude) || isNaN(longitude)) return false;
  if (latitude < -35 || latitude > 5) return false;
  if (longitude < -75 || longitude > -30) return false;

  return true;
};

const getImagensAtuais = (comercio?: Comercio) => {
  if (!comercio) return [];

  const images: string[] = [];
  if (comercio.imagem_url) images.push(comercio.imagem_url);
  if (comercio.imagens_extras) {
    try {
      const extras = JSON.parse(comercio.imagens_extras);
      if (Array.isArray(extras)) {
        images.push(
          ...extras.filter((extra): extra is string => typeof extra === "string"),
        );
      }
    } catch (error) {
      console.error("Erro ao parsear imagens extras:", error);
    }
  }
  return images;
};

// No try/catch: if an image fails, nothing is saved and the error reaches the submit.
const uploadImages = (files: File[]): Promise<string[]> =>
  Promise.all(files.map((file) => uploadPublicImage(file, "comercios")));

export function ComercioForm({ comercio, onSaved, onCancel }: ComercioFormProps) {
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const isEditing = Boolean(comercio);
  const [loading, setLoading] = useState(false);
  const [geocodingLoading, setGeocodingLoading] = useState(false);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [existingImages, setExistingImages] = useState(() =>
    getImagensAtuais(comercio),
  );

  const [formData, setFormData] = useState({
    nome: comercio?.nome || "",
    categoria: comercio?.categoria || "",
    // Empty on create: the admin chooses the city
    cidade_id: comercio?.cidade_id || "",
    descricao: comercio?.descricao || "",
    endereco: comercio?.endereco || "",
    bairro: comercio?.bairro || "",
    telefone: comercio?.telefone || "",
    whatsapp: comercio?.whatsapp || "",
    horario: comercio?.horario || "",
    website: comercio?.website || "",
    instagram: comercio?.instagram || "",
    tags: comercio?.tags || "",
  });

  const [coordenadas, setCoordenadas] = useState({
    latitude: comercio?.latitude ? comercio.latitude.toString() : "",
    longitude: comercio?.longitude ? comercio.longitude.toString() : "",
  });

  const [statusPremium, setStatusPremium] = useState({
    destaque: comercio?.destaque || false,
    tipo_destaque: comercio?.tipo_destaque || "",
    expira_em: comercio?.destaque_expira_em || "",
  });
  const [menuEnabled, setMenuEnabled] = useState(
    comercio?.menu_enabled || false,
  );

  const cidade = useCidade(formData.cidade_id);

  const totalImages = existingImages.length + imageFiles.length;

  const buscarCoordenadas = async () => {
    // The Google search is restricted to the business's city
    if (!cidade) {
      feedback.error("Escolha a cidade antes de buscar as coordenadas");
      return;
    }

    if (!formData.endereco && !formData.bairro) {
      feedback.error(
        "Preencha pelo menos o endereço ou bairro para buscar as coordenadas",
      );
      return;
    }

    setGeocodingLoading(true);

    try {
      const enderecoCompleto = [
        formData.endereco,
        formData.bairro,
        cidade.nome,
        cidade.uf,
        "Brasil",
      ]
        .filter(Boolean)
        .join(", ");

      const resultado = await geocodeAddress(enderecoCompleto, cidade);

      if (resultado) {
        setCoordenadas({
          latitude: resultado.latitude.toFixed(8),
          longitude: resultado.longitude.toFixed(8),
        });

        feedback.success(
          `Coordenadas encontradas!\nLatitude: ${resultado.latitude}\nLongitude: ${resultado.longitude}\nLocal: ${resultado.formattedAddress}`,
        );
      } else {
        feedback.error(
          "Não foi possível encontrar as coordenadas para este endereço. Tente ser mais específico ou digite manualmente.",
        );
      }
    } catch (error) {
      console.error("Erro ao buscar coordenadas:", error);
      feedback.error(getGoogleGeocodingErrorMessage(error));
    } finally {
      setGeocodingLoading(false);
    }
  };

  const gerarLinkMaps = () =>
    `https://www.google.com/maps?q=${coordenadas.latitude},${coordenadas.longitude}`;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    if (files.some((file) => validatePublicImageFile(file))) {
      feedback.error("Use imagens JPEG, PNG, WebP ou AVIF com no máximo 2MB");
      return;
    }

    if (totalImages + files.length > MAX_IMAGES) {
      feedback.error(`Máximo de ${MAX_IMAGES} imagens permitidas`);
      return;
    }

    setImageFiles((prev) => [...prev, ...files]);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        setImagePreviews((prev) => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeExistingImage = (index: number) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== index));
  };

  const removeNewImage = (index: number) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let latitude = null;
    let longitude = null;

    if (coordenadas.latitude && coordenadas.longitude) {
      if (!validarCoordenadas(coordenadas.latitude, coordenadas.longitude)) {
        feedback.error("Coordenadas inválidas. Verifique os valores inseridos.");
        return;
      }
      latitude = parseFloat(coordenadas.latitude);
      longitude = parseFloat(coordenadas.longitude);
    }

    const parsedForm = commerceFormSchema.safeParse({
      ...formData,
      latitude,
      longitude,
    });
    if (!parsedForm.success) {
      feedback.error(`${getValidationMessage(parsedForm.error)}`);
      return;
    }
    const comercioInput = parsedForm.data;

    setLoading(true);

    let newImageUrls: string[];
    try {
      newImageUrls = await uploadImages(imageFiles);
    } catch (error) {
      console.error("Erro ao fazer upload:", error);
      feedback.error(
        "Não foi possível enviar as imagens. Nada foi salvo; tente de novo.",
      );
      setLoading(false);
      return;
    }

    // First image as the main one, the rest as extras
    const allImages = [...existingImages, ...newImageUrls];
    const campos = {
      ...comercioInput,
      imagem_url: allImages[0] || null,
      imagens_extras:
        allImages.length > 1 ? JSON.stringify(allImages.slice(1)) : null,
      destaque: statusPremium.destaque,
      tipo_destaque: statusPremium.tipo_destaque || null,
      destaque_expira_em: statusPremium.expira_em || null,
    };

    try {
      if (comercio) {
        const camposEdicao = {
          ...campos,
          menu_enabled: menuEnabled,
          has_menu: menuEnabled
            ? comercio.menu_enabled && comercio.has_menu
            : false,
        };
        await updateComercio(comercio.id, camposEdicao);

        queryClient.invalidateQueries({ queryKey: comerciosQueryKeys.root });
        feedback.success("Comércio atualizado com sucesso!");
        onSaved({ ...comercio, ...camposEdicao });
      } else {
        const data = await createComercio({
          ...campos,
          ativo: true,
          rating_media: 0,
          total_avaliacoes: 0,
          diretorio_google: null,
        });

        queryClient.invalidateQueries({ queryKey: comerciosQueryKeys.root });
        feedback.success("Comércio criado com sucesso!");
        onSaved(data);
      }
    } catch (error) {
      console.error("Erro:", error);
      feedback.error(
        isEditing
          ? "Erro ao atualizar comércio"
          : "Erro ao criar comércio",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Imagens */}
      <div className={sectionClassName}>
        <label className="block text-content-primary font-medium mb-3">
          📸 Imagens do Comércio (até {MAX_IMAGES} fotos)
        </label>

        {existingImages.length > 0 && (
          <div className="mb-4">
            <h4 className="text-content-subtitle text-sm mb-2">
              Imagens atuais:
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {existingImages.map((image, index) => (
                <div key={`existing-${index}`} className="relative">
                  <img
                    src={image}
                    alt={`Existente ${index + 1}`}
                    width={400}
                    height={128}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-32 object-cover rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => removeExistingImage(index)}
                    aria-label="Remover imagem"
                    className="absolute top-2 right-2 p-1 bg-status-closed text-content-primary rounded-full hover:bg-status-closed/80"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  {index === 0 && (
                    <div className="absolute bottom-2 left-2 bg-gold-base text-brand-shadow text-xs px-2 py-1 rounded">
                      Principal
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {imagePreviews.length > 0 && (
          <div className="mb-4">
            {isEditing && (
              <h4 className="text-content-subtitle text-sm mb-2">
                Novas imagens:
              </h4>
            )}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {imagePreviews.map((preview, index) => {
                const isPrincipal = existingImages.length === 0 && index === 0;
                return (
                  <div key={`new-${index}`} className="relative">
                    <img
                      src={preview}
                      alt={`Nova ${index + 1}`}
                      width={400}
                      height={128}
                      loading="lazy"
                      decoding="async"
                      className={`w-full h-32 object-cover rounded-lg ${
                        isEditing ? "border-2 border-status-open" : ""
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => removeNewImage(index)}
                      aria-label="Remover imagem"
                      className="absolute top-2 right-2 p-1 bg-status-closed text-content-primary rounded-full hover:bg-status-closed/80"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {isPrincipal ? (
                      <div className="absolute bottom-2 left-2 bg-gold-base text-brand-shadow text-xs px-2 py-1 rounded">
                        Principal
                      </div>
                    ) : (
                      isEditing && (
                        <div className="absolute bottom-2 left-2 bg-status-open text-brand-shadow text-xs px-2 py-1 rounded">
                          Nova
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {totalImages < MAX_IMAGES && (
          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gold-subtle border-dashed rounded-lg cursor-pointer hover:border-gold-base">
            <Upload className="w-6 h-6 text-gold-base mb-2" />
            <span className="text-content-subtitle text-sm">
              {totalImages === 0
                ? "Adicionar imagens"
                : `Adicionar mais imagens (${MAX_IMAGES - totalImages} restantes)`}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp,image/avif"
              multiple
              onChange={handleImageChange}
              className="hidden"
            />
          </label>
        )}
      </div>

      {/* Basic Information */}
      <div className={`${sectionClassName} space-y-4`}>
        <h3 className="text-content-primary font-medium text-lg mb-4">
          📋 Informações Básicas
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="comercio-nome" className={labelClassName}>
              Nome *
            </label>
            <input
              id="comercio-nome"
              type="text"
              required
              value={formData.nome}
              onChange={(e) =>
                setFormData({ ...formData, nome: e.target.value })
              }
              className={inputClassName}
              placeholder="Ex: Pizzaria Bella Massa"
            />
          </div>

          <div>
            <label htmlFor="comercio-categoria" className={labelClassName}>
              Categoria *
            </label>
            <select
              id="comercio-categoria"
              required
              value={formData.categoria}
              onChange={(e) =>
                setFormData({ ...formData, categoria: e.target.value })
              }
              className={inputClassName}
            >
              <option value="">Selecione...</option>
              {categorias.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="comercio-descricao" className={labelClassName}>
            Descrição
          </label>
          <textarea
            id="comercio-descricao"
            value={formData.descricao}
            onChange={(e) =>
              setFormData({ ...formData, descricao: e.target.value })
            }
            rows={3}
            className={inputClassName}
            placeholder="Descreva o comércio..."
          />
        </div>
      </div>

      {/* Location with Coordinates */}
      <div className={`${sectionClassName} space-y-4`}>
        <h3 className="text-content-primary font-medium text-lg mb-4">
          📍 Localização & Coordenadas
        </h3>

        <div>
          <label htmlFor="comercio-cidade" className={labelClassName}>
            Cidade *
          </label>
          <CidadeSelect
            id="comercio-cidade"
            value={formData.cidade_id}
            onChange={(cidadeId) =>
              setFormData({ ...formData, cidade_id: cidadeId })
            }
            className={inputClassName}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="comercio-endereco" className={labelClassName}>
              Endereço
            </label>
            <input
              id="comercio-endereco"
              type="text"
              value={formData.endereco}
              onChange={(e) =>
                setFormData({ ...formData, endereco: e.target.value })
              }
              className={inputClassName}
              placeholder="Ex: Rua Principal, 123"
            />
          </div>

          <div>
            <label htmlFor="comercio-bairro" className={labelClassName}>
              Bairro
            </label>
            <input
              id="comercio-bairro"
              type="text"
              value={formData.bairro}
              onChange={(e) =>
                setFormData({ ...formData, bairro: e.target.value })
              }
              className={inputClassName}
              placeholder="Ex: Centro"
            />
          </div>
        </div>

        <div className="border-t border-gold-subtle/40 pt-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-content-subtitle font-medium">
              🗺️ Coordenadas GPS
            </h4>
            <button
              type="button"
              onClick={buscarCoordenadas}
              disabled={geocodingLoading}
              className="flex items-center gap-2 px-3 py-2 bg-gold-base hover:bg-gold-deep disabled:bg-brand-shadow/60 text-brand-shadow hover:text-content-primary disabled:text-content-muted text-sm rounded-lg transition-colors"
            >
              {geocodingLoading ? (
                <>⏳ Buscando...</>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  Buscar Automaticamente
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="comercio-latitude" className={labelClassName}>
                Latitude
              </label>
              <input
                id="comercio-latitude"
                type="text"
                value={coordenadas.latitude}
                onChange={(e) =>
                  setCoordenadas({ ...coordenadas, latitude: e.target.value })
                }
                className={inputClassName}
                placeholder="Ex: -12.213467"
              />
            </div>

            <div>
              <label htmlFor="comercio-longitude" className={labelClassName}>
                Longitude
              </label>
              <input
                id="comercio-longitude"
                type="text"
                value={coordenadas.longitude}
                onChange={(e) =>
                  setCoordenadas({ ...coordenadas, longitude: e.target.value })
                }
                className={inputClassName}
                placeholder="Ex: -38.203659"
              />
            </div>
          </div>

          {coordenadas.latitude &&
            coordenadas.longitude &&
            validarCoordenadas(coordenadas.latitude, coordenadas.longitude) && (
              <div className="mt-3 p-3 bg-status-open/10 border border-status-open/30 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-status-open" />
                    <span className="text-status-open text-sm">
                      ✅ Coordenadas válidas
                    </span>
                  </div>
                  <a
                    href={gerarLinkMaps()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-gold-base hover:text-gold-highlight text-sm"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Ver no Google Maps
                  </a>
                </div>
              </div>
            )}

          {isEditing && !coordenadas.latitude && !coordenadas.longitude && (
            <div className="mt-3 p-3 bg-gold-deep/10 border border-gold-deep/30 rounded-lg">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-gold-highlight" />
                <span className="text-gold-highlight text-sm">
                  ⚠️ Este comércio ainda não possui coordenadas GPS
                </span>
              </div>
            </div>
          )}

          <p className="text-content-muted text-xs mt-2">
            💡 Dica: Preencha o endereço e clique em "Buscar Automaticamente"
            ou digite as coordenadas manualmente
          </p>
        </div>
      </div>

      {/* Contato */}
      <div className={`${sectionClassName} space-y-4`}>
        <h3 className="text-content-primary font-medium text-lg mb-4">
          📞 Contato
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="comercio-telefone" className={labelClassName}>
              Telefone
            </label>
            <input
              id="comercio-telefone"
              type="text"
              value={formData.telefone}
              onChange={(e) =>
                setFormData({ ...formData, telefone: e.target.value })
              }
              className={inputClassName}
              placeholder="(75) 99999-9999"
            />
          </div>

          <div>
            <label htmlFor="comercio-whatsapp" className={labelClassName}>
              WhatsApp
            </label>
            <input
              id="comercio-whatsapp"
              type="text"
              value={formData.whatsapp}
              onChange={(e) =>
                setFormData({ ...formData, whatsapp: e.target.value })
              }
              className={inputClassName}
              placeholder="(75) 99999-9999"
            />
          </div>
        </div>

        <div>
          <label htmlFor="comercio-horario" className={labelClassName}>
            Horário de Funcionamento
          </label>
          <textarea
            id="comercio-horario"
            value={formData.horario}
            onChange={(e) =>
              setFormData({ ...formData, horario: e.target.value })
            }
            rows={4}
            placeholder={
              "Domingo: 14h às 22h\nSegunda a Quinta: 10h às 21h30min\nSexta-feira: 10h às 22h\nSábado: 14h às 22h30min"
            }
            className={`${inputClassName} resize-none`}
          />
          <p className="text-content-muted text-xs mt-1">
            Digite um horário por linha
          </p>
        </div>
      </div>

      {/* Redes Sociais */}
      <div className={`${sectionClassName} space-y-4`}>
        <h3 className="text-content-primary font-medium text-lg mb-4">
          🌐 Redes Sociais
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="comercio-website" className={labelClassName}>
              Website
            </label>
            <input
              id="comercio-website"
              type="url"
              value={formData.website}
              onChange={(e) =>
                setFormData({ ...formData, website: e.target.value })
              }
              className={inputClassName}
              placeholder="https://..."
            />
          </div>

          <div>
            <label htmlFor="comercio-instagram" className={labelClassName}>
              Instagram
            </label>
            <input
              id="comercio-instagram"
              type="text"
              value={formData.instagram}
              onChange={(e) =>
                setFormData({ ...formData, instagram: e.target.value })
              }
              className={inputClassName}
              placeholder="@usuario"
            />
          </div>
        </div>
      </div>

      {/* Destaque */}
      <div className={`${sectionClassName} space-y-4`}>
        <h3 className="text-content-primary font-medium text-lg mb-4">
          Destaque do negócio
        </h3>

        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-content-primary">
            <input
              type="checkbox"
              checked={statusPremium.destaque}
              onChange={(e) =>
                setStatusPremium({
                  ...statusPremium,
                  destaque: e.target.checked,
                  tipo_destaque: e.target.checked
                    ? statusPremium.tipo_destaque || "premium"
                    : "",
                })
              }
              className="w-4 h-4 text-gold-base bg-brand-shadow border-gold-subtle rounded focus:ring-gold-base/30"
            />
            Ativar destaque
          </label>
        </div>

        {statusPremium.destaque && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-6">
            <div>
              <label htmlFor="comercio-tipo-destaque" className={labelClassName}>
                Tipo de Destaque
              </label>
              <select
                id="comercio-tipo-destaque"
                value={statusPremium.tipo_destaque}
                onChange={(e) =>
                  setStatusPremium({
                    ...statusPremium,
                    tipo_destaque: e.target.value,
                  })
                }
                className={inputClassName}
              >
                <option value="premium">Exclusivo</option>
                <option value="geral">Destaque</option>
                <option value="categoria">Bem avaliado</option>
              </select>
            </div>

            <div>
              <label htmlFor="comercio-expira-em" className={labelClassName}>
                Expira em
              </label>
              <input
                id="comercio-expira-em"
                type="date"
                value={statusPremium.expira_em}
                onChange={(e) =>
                  setStatusPremium({
                    ...statusPremium,
                    expira_em: e.target.value,
                  })
                }
                className={inputClassName}
              />
            </div>
          </div>
        )}
      </div>

      {/* Menu: unlocked only after the business exists */}
      {isEditing && (
        <div className={`${sectionClassName} space-y-3`}>
          <h3 className="text-content-primary font-medium text-lg">
            Cardápio digital
          </h3>
          <label className="flex items-start gap-3 text-content-primary">
            <input
              type="checkbox"
              checked={menuEnabled}
              onChange={(e) => setMenuEnabled(e.target.checked)}
              className="mt-1 w-4 h-4 text-gold-base bg-brand-shadow border-gold-subtle rounded focus:ring-gold-base/30"
            />
            <span>
              <span className="block font-medium">Liberar Cardápio</span>
              <span className="block text-sm text-content-subtitle">
                Autoriza este estabelecimento a gerenciar e publicar o cardápio.
                Ao bloquear, o cardápio ativo será pausado.
              </span>
            </span>
          </label>
        </div>
      )}

      {/* Tags */}
      <div className={sectionClassName}>
        <label htmlFor="comercio-tags" className={labelClassName}>
          🏷️ Tags (separadas por vírgula)
        </label>
        <input
          id="comercio-tags"
          type="text"
          value={formData.tags}
          onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
          className={inputClassName}
          placeholder="pizza, delivery, italiana, massa"
        />
      </div>

      {/* Buttons */}
      <div className="flex gap-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 bg-brand-shadow/60 hover:bg-brand-shadow text-content-subtitle font-medium py-4 px-6 rounded-lg transition-colors border border-gold-subtle"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={loading}
          className="flex-1 bg-gold-gradient hover:shadow-gold disabled:bg-brand-shadow/60 text-brand-shadow disabled:text-content-muted font-medium py-4 px-6 rounded-lg transition-all flex items-center justify-center gap-2"
        >
          {loading ? (
            <>⏳ Salvando...</>
          ) : (
            <>
              <Save className="w-5 h-5" />
              {isEditing ? "Salvar Alterações" : "Criar Comércio"}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
