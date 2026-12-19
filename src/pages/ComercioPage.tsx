import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  X,
  MapPin,
  Clock,
  MessageCircle,
  Share2,
  Globe,
  Instagram,
  Heart,
  ShoppingBag,
} from "lucide-react";
import { RatingStars } from "../components/RatingStars";
import { ReviewsSection } from "../components/ReviewsSection";
import { ImageCarousel } from "../components/ImageCarousel";
import { WhatsAppLogo } from "../components/WhatsAppLogo";
import { isAberto } from "../lib/horarios";
import { useFavoritosAuth } from "../hooks/useFavoritosAuth";
import { useAuth } from "../contexts/AuthContext";
import { useReviewsByComercio } from "../hooks/useReviews";
import { useComercioPorSlug } from "../hooks/useComercios";
import { getSafePublicImageUrl } from "../lib/publicImages";
import {
  buildWhatsappPhoneUrl,
  buildWhatsappShareUrl,
  getInstagramUrl,
  getSafeExternalUrl,
} from "../lib/safeUrls";
import { cityConfig } from "../config/city";

const CadastroForm = lazy(() =>
  import("../components/CadastroForm").then((module) => ({
    default: module.CadastroForm,
  })),
);

const LoginForm = lazy(() =>
  import("../components/LoginForm").then((module) => ({
    default: module.LoginForm,
  })),
);

const websiteLabel: Record<string, string> = {
  Alimentação: "Pedir Agora",
  Delivery: "Pedir Agora",
  Supermercado: "Pedir Agora",
  Bebidas: "Pedir Agora",
  Farmácia: "Pedir Agora",
  Academias: "Quero Treinar",
  Fitness: "Quero Treinar",
  Beleza: "Agendar Horário",
  Saúde: "Agendar Consulta",
  Pet: "Agendar Serviço",
  Eventos: "Ver Evento",
  Imóveis: "Ver Imóveis",
  Mototáxi: "Solicitar Corrida",
  Fretes: "Solicitar Frete",
  Influencer: "Me Seguir",
  Mídia: "Ver Conteúdo",
  Educação: "Quero me Matricular",
  Lazer: "Quero Reservar",
  Informática: "Solicitar Suporte",
  Comunicação: "Falar Conosco",
  Construção: "Solicitar Orçamento",
  Decoração: "Solicitar Orçamento",
  Automotivo: "Solicitar Orçamento",
  Agropecuária: "Ver Produtos",
  Bazar: "Ver Produtos",
  Casa: "Ver Produtos",
  Eletrônicos: "Ver Produtos",
  Moda: "Ver Produtos",
  Vestuário: "Ver Produtos",
  Variedades: "Ver Produtos",
  Serviços: "Solicitar Serviço",
  "Serviços Essenciais": "Solicitar Serviço",
  Outros: "Acessar",
};

export function ComercioPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reviewsRef = useRef<HTMLDivElement>(null);
  const { isAuthenticated } = useAuth();
  const { isFavorito, toggleFavorito } = useFavoritosAuth();

  const { data: comercio = null, isLoading: loading } =
    useComercioPorSlug(slug);
  const [showCadastro, setShowCadastro] = useState(false);
  const [showLogin, setShowLogin] = useState(false);

  const { data: reviews = [] } = useReviewsByComercio(
    comercio?.id,
    Boolean(comercio),
  );

  useEffect(() => {
    if (!loading && comercio && searchParams.get("avaliar") === "1") {
      window.setTimeout(() => {
        reviewsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 150);
    }
  }, [comercio, loading, searchParams]);

  const handleWhatsApp = () => {
    if (!comercio) return;
    const phone = comercio.whatsapp || comercio.telefone;
    if (phone) {
      const mensagem = `Olá, *${comercio.nome}*! \n\nEncontrei vocês pelo *${cityConfig.appName}* e gostaria de mais informações.`;
      const whatsappUrl = buildWhatsappPhoneUrl(phone, mensagem);
      if (whatsappUrl) {
        window.open(whatsappUrl, "_blank", "noopener,noreferrer");
      }
    }
  };

  const handleShare = () => {
    if (!comercio) return;
    const url = `${window.location.origin}/comercio/${comercio.slug}`;
    const mensagem =
      `🛍️ *${comercio.nome}*\n` +
      `📂 ${comercio.categoria}\n` +
      `📍 ${comercio.endereco}\n\n` +
      `Encontrei esse comércio pelo *${cityConfig.appName}* e achei que você ia gostar!`;

    if (navigator.share) {
      navigator.share({
        title: `${comercio.nome} — ${cityConfig.appName}`,
        text: mensagem,
        url,
      });
    } else {
      const shareUrl = buildWhatsappShareUrl(`${mensagem}\n👉 ${url}`);
      window.open(shareUrl, "_blank", "noopener,noreferrer");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-base flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-gold-base border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!comercio) {
    return (
      <div className="min-h-screen bg-brand-base flex flex-col items-center justify-center gap-4">
        <p className="text-content-subtitle text-lg">
          Comércio não encontrado.
        </p>
        <button
          onClick={() => navigate("/")}
          className="text-gold-base hover:text-gold-highlight underline"
        >
          Voltar para o início
        </button>
      </div>
    );
  }

  const aberto = isAberto(comercio.horario);
  const labelWebsite = websiteLabel[comercio.categoria] ?? "Acessar";
  const websiteUrl = getSafeExternalUrl(comercio.website);
  const instagramUrl = getInstagramUrl(comercio.instagram);
  const comercioImageUrl = getSafePublicImageUrl(
    comercio.imagem_url,
    "comercios",
  );
  const images: string[] = [];
  if (comercioImageUrl) images.push(comercioImageUrl);
  if (comercio.imagens_extras) {
    try {
      const extras = JSON.parse(comercio.imagens_extras);
      if (Array.isArray(extras)) {
        extras.forEach((extra) => {
          if (typeof extra !== "string") return;
          const safeExtra = getSafePublicImageUrl(extra, "comercios");
          if (safeExtra) images.push(safeExtra);
        });
      }
    } catch {
      // Keeps only the main image when the extras field comes back invalid.
    }
  }

  return (
    <div className="min-h-screen bg-brand-base">
      <div className="sticky top-0 bg-brand-shadow z-10 border-b border-gold-subtle shadow-brand px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => navigate("/")}
          className="p-2 hover:bg-brand-base/50 rounded-full transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-content-subtitle" />
        </button>

        <h1 className="flex-1 truncate text-lg font-bold text-gold-base">
          Detalhes
        </h1>

        <button
          onClick={() => navigate("/")}
          className="p-2 hover:bg-brand-base/50 rounded-full transition-colors"
          aria-label="Fechar"
        >
          <X className="w-5 h-5 text-content-subtitle" />
        </button>
      </div>

      <div className="mx-auto max-w-2xl space-y-6 px-4 py-5">
        <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl bg-brand-shadow shadow-brand">
          {images.length > 1 ? (
            <ImageCarousel
              images={images}
              alt={comercio.nome}
              className="h-full w-full object-cover"
            />
          ) : images.length === 1 ? (
            <img
              src={images[0]}
              alt={comercio.nome}
              className="h-full w-full object-cover"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-base to-brand-shadow">
              <span className="text-8xl text-gold-base/30">
                {comercio.nome.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-6 items-center rounded-full border border-gold-subtle bg-brand-shadow px-3 text-[11px] font-semibold leading-none text-gold-highlight">
                {comercio.categoria}
              </span>

              {aberto ? (
                <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-status-open/30 bg-status-open/15 px-3 text-[11px] font-semibold leading-none text-status-open">
                  <span className="block h-1.5 w-1.5 rounded-full bg-status-open" />
                  Aberto
                </span>
              ) : (
                <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-gold-subtle/30 bg-brand-shadow/60 px-3 text-[11px] font-semibold leading-none text-content-muted">
                  <span className="block h-1.5 w-1.5 rounded-full bg-status-closed" />
                  Fechado
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={() =>
                  isAuthenticated
                    ? toggleFavorito(comercio.id)
                    : setShowLogin(true)
                }
                className="flex h-9 w-9 items-center justify-center rounded-full border border-gold-subtle/40 bg-brand-shadow/60 text-gold-base transition-colors hover:border-gold-base hover:bg-brand-shadow"
                aria-label={
                  isFavorito(comercio.id)
                    ? "Remover dos favoritos"
                    : "Adicionar aos favoritos"
                }
              >
                <Heart
                  className={`h-[18px] w-[18px] ${
                    isFavorito(comercio.id)
                      ? "fill-gold-base text-gold-base"
                      : "text-gold-base"
                  }`}
                />
              </button>
              <button
                onClick={handleShare}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-gold-subtle/40 bg-brand-shadow/60 text-gold-base transition-colors hover:border-gold-base hover:bg-brand-shadow"
                aria-label="Compartilhar"
              >
                <Share2 className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>

          <h2 className="text-2xl font-extrabold text-gold-base">
            {comercio.nome}
          </h2>

          {comercio.total_avaliacoes > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <RatingStars rating={comercio.rating_media} size="md" />
              <span className="text-sm font-semibold text-content-primary">
                {comercio.rating_media.toFixed(1)} ({comercio.total_avaliacoes}{" "}
                {comercio.total_avaliacoes === 1 ? "avaliação" : "avaliações"})
              </span>
            </div>
          )}

          {comercio.descricao && (
            <p className="rounded-2xl border border-gold-subtle/20 bg-brand-shadow/35 p-5 text-sm italic leading-7 text-content-primary shadow-brand">
              {comercio.descricao}
            </p>
          )}
        </div>

        <div className="space-y-3">
          {comercio.endereco && (
            <div className="flex items-start gap-3 rounded-2xl border border-gold-subtle/20 bg-brand-shadow/45 p-4">
              <MapPin className="w-5 h-5 text-gold-base mt-0.5 flex-shrink-0" />
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-gold-highlight">
                  Endereço
                </p>
                <p className="text-content-subtitle">{comercio.endereco}</p>
                {comercio.bairro && (
                  <p className="text-sm text-content-muted mt-1">
                    {comercio.bairro}
                  </p>
                )}
              </div>
            </div>
          )}

          {comercio.telefone && (
            <div className="flex items-start gap-3 rounded-2xl border border-gold-subtle/20 bg-brand-shadow/45 p-4">
              <MessageCircle className="w-5 h-5 text-status-open mt-0.5 flex-shrink-0" />
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-gold-highlight">
                  Telefone
                </p>
                <p className="text-content-subtitle">{comercio.telefone}</p>
              </div>
            </div>
          )}

          {comercio.horario && (
            <div className="flex items-start gap-3 rounded-2xl border border-gold-subtle/20 bg-brand-shadow/45 p-4">
              <Clock
                className={`w-5 h-5 mt-0.5 flex-shrink-0 ${
                  aberto ? "text-status-open" : "text-gold-base"
                }`}
              />
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-gold-highlight">
                  Horário
                </p>
                <div className="text-content-subtitle space-y-0.5">
                  {comercio.horario.split("\n").map((linha, i) => (
                    <p key={i}>{linha.trim()}</p>
                  ))}
                </div>
                <p
                  className={`mt-1 text-sm font-medium ${
                    aberto ? "text-status-open" : "text-content-muted"
                  }`}
                >
                  {aberto ? "Aberto agora" : "Fechado agora"}
                </p>
              </div>
            </div>
          )}

        </div>

        <div className="space-y-3">
          {comercio.menu_enabled && comercio.has_menu && comercio.slug && (
            <button
              onClick={() => navigate(`/cardapio/${comercio.slug}`)}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-gold-gradient px-6 py-3.5 text-sm font-bold text-brand-shadow shadow-gold-sm transition-all hover:shadow-gold"
            >
              <ShoppingBag className="w-5 h-5" /> Cardápio
            </button>
          )}

          {websiteUrl && (
            <a
              href={websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-gold-subtle/30 bg-brand-shadow/50 px-6 py-3.5 text-center text-sm font-bold text-content-primary transition-colors hover:border-gold-subtle hover:bg-brand-shadow"
            >
              <Globe className="h-5 w-5 shrink-0 text-gold-base" />
              <span className="min-w-0 truncate">{labelWebsite}</span>
            </a>
          )}

          {instagramUrl && (
            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-gold-subtle/30 bg-brand-shadow/50 px-6 py-3.5 text-center text-sm font-bold text-content-primary transition-colors hover:border-gold-subtle hover:bg-brand-shadow"
            >
              <Instagram className="h-5 w-5 shrink-0 text-gold-base" />
              <span>Instagram</span>
            </a>
          )}

          {(comercio.whatsapp || comercio.telefone) && (
            <button
              onClick={handleWhatsApp}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-gold-subtle/30 bg-brand-shadow/50 px-6 py-3.5 text-sm font-bold text-content-primary transition-colors hover:border-gold-subtle hover:bg-brand-shadow"
            >
              <WhatsAppLogo className="h-5 w-5 shrink-0 text-gold-base" />
              WhatsApp
            </button>
          )}
        </div>

        <div
          ref={reviewsRef}
          className="scroll-mt-20 border-t border-gold-subtle pt-6"
        >
          <ReviewsSection
            comercio={comercio}
            reviews={reviews}
            onLoginRequired={() => setShowLogin(true)}
          />
        </div>
      </div>

      <Suspense fallback={null}>
        {showCadastro && (
          <CadastroForm
            onClose={() => setShowCadastro(false)}
          />
        )}

        {showLogin && (
          <LoginForm
            onClose={() => setShowLogin(false)}
            onSwitchToCadastro={() => {
              setShowLogin(false);
              setShowCadastro(true);
            }}
          />
        )}
      </Suspense>
    </div>
  );
}
