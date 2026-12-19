import { X, ShoppingBag } from "lucide-react";
import { useEffect, useRef } from "react";
import { registrarEventoModal } from "../services/metricasService";
import { useAuth } from "../contexts/AuthContext";
import { buildWhatsappUrl } from "../lib/safeUrls";
import { getSafeCssBackground, getSafeCssHexColor } from "../lib/safeCss";
import { getSafePublicImageUrl } from "../lib/publicImages";
import { cityConfig } from "../config/city";

interface ModalPublicitario {
  id: string;
  titulo: string;
  subtitulo?: string | null;
  descricao?: string | null;
  imagem_url?: string | null;
  link_destino?: string | null;
  cor_fundo: string;
  cor_texto: string;
  prioridade: number;
}

interface ModalPublicitarioProps {
  modal: ModalPublicitario;
  isOpen: boolean;
  onClose: () => void;
}

const visualizacoesCache = new Map<string, number>();

const PRIORIDADE_CONFIG = {
  3: {
    label: "OURO",
    emoji: "👑",
    badgeBg: "linear-gradient(135deg, #f59e0b, #d97706)",
    badgeText: "#000",
    glowColor: "rgba(245, 158, 11, 0.4)",
    ctaBg: "#f59e0b",
    ctaText: "#000",
  },
  2: {
    label: "PRATA",
    emoji: "🥈",
    badgeBg: "linear-gradient(135deg, #9ca3af, #6b7280)",
    badgeText: "#fff",
    glowColor: "rgba(156, 163, 175, 0.3)",
    ctaBg: "#6b7280",
    ctaText: "#fff",
  },
  1: {
    label: "BRONZE",
    emoji: "🥉",
    badgeBg: "linear-gradient(135deg, #f97316, #ea580c)",
    badgeText: "#fff",
    glowColor: "rgba(249, 115, 22, 0.3)",
    ctaBg: "#f97316",
    ctaText: "#fff",
  },
} as const;

export function ModalPublicitario({
  modal,
  isOpen,
  onClose,
}: ModalPublicitarioProps) {
  const { usuario } = useAuth();
  const visualizacaoRegistrada = useRef(false);

  useEffect(() => {
    if (isOpen && modal && !visualizacaoRegistrada.current) {
      const sessionId = `${Date.now()}-${Math.random()}`;
      const cacheKey = `${usuario?.id || "anonimo"}-${modal.id}`;
      const ultimaVisualizacao = visualizacoesCache.get(cacheKey);
      const agora = Date.now();
      const INTERVALO_MINIMO = 30 * 60 * 1000;

      if (
        !ultimaVisualizacao ||
        agora - ultimaVisualizacao > INTERVALO_MINIMO
      ) {
        registrarEventoModal({
          modalId: modal.id,
          tipoEvento: "visualizacao",
          usuarioId: usuario?.id,
          dadosExtras: {
            session_id: sessionId,
            primeira_visualizacao: !ultimaVisualizacao,
            tempo_desde_ultima: ultimaVisualizacao
              ? agora - ultimaVisualizacao
              : null,
          },
        });
        visualizacoesCache.set(cacheKey, agora);
        visualizacaoRegistrada.current = true;
      }
    }
    return () => {
      if (!isOpen) visualizacaoRegistrada.current = false;
    };
  }, [isOpen, modal, usuario]);

  if (!isOpen) return null;

  const prioridadeKey = modal.prioridade as keyof typeof PRIORIDADE_CONFIG;
  const config = PRIORIDADE_CONFIG[prioridadeKey] ?? PRIORIDADE_CONFIG[1];
  const modalBackground = getSafeCssBackground(modal.cor_fundo, "#3B82F6");
  const modalSolidBackground = getSafeCssHexColor(modal.cor_fundo, "#3B82F6");
  const modalTextColor = getSafeCssHexColor(modal.cor_texto, "#FFFFFF");
  const modalImageUrl = getSafePublicImageUrl(modal.imagem_url, "modals");

  const handleCTAClick = () => {
    registrarEventoModal({
      modalId: modal.id,
      tipoEvento: "clique",
      usuarioId: usuario?.id,
      dadosExtras: {
        link_destino: modal.link_destino ?? null,
        acao: "clique_cta",
      },
    });

    const mensagem =
      `Oi! Encontrei vocês pelo *${cityConfig.appName}*. Pode me atender, por gentileza?`;
    const whatsappUrl = buildWhatsappUrl(modal.link_destino, mensagem);

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    onClose();
  };

  const handleCloseOnly = (e: React.MouseEvent) => {
    e.stopPropagation();
    registrarEventoModal({
      modalId: modal.id,
      tipoEvento: "fechamento",
      usuarioId: usuario?.id,
      dadosExtras: { acao: "fechar_x" },
    });
    onClose();
  };

  return (
    <>
      <style>{`
        @keyframes modal-in {
          from { opacity: 0; transform: scale(0.92) translateY(16px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes overlay-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes badge-pop {
          0%   { transform: scale(0) rotate(-12deg); }
          70%  { transform: scale(1.15) rotate(3deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        .modal-overlay {
          animation: overlay-in 0.25s ease forwards;
        }
        .modal-card {
          animation: modal-in 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
        .badge-animate {
          animation: badge-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 0.3s both;
        }
        .cta-button {
          position: relative;
          overflow: hidden;
          transition: transform 0.15s ease, box-shadow 0.15s ease;
        }
        .cta-button:active {
          transform: scale(0.97);
        }
        .cta-button::after {
          content: '';
          position: absolute;
          inset: 0;
          background: rgba(255,255,255,0.18);
          opacity: 0;
          transition: opacity 0.2s ease;
        }
        .cta-button:hover::after {
          opacity: 1;
        }
        .close-btn {
          transition: background 0.15s ease, transform 0.15s ease;
        }
        .close-btn:hover {
          transform: scale(1.1);
        }
        .gradient-fade {
          background: linear-gradient(to top, var(--modal-bg) 55%, transparent 100%);
        }
      `}</style>

      {/* Overlay */}
      <div
        className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(4px)" }}
        onClick={handleCloseOnly}
      >
        {/* Card */}
        <div
          className="modal-card w-full max-w-sm rounded-3xl overflow-hidden"
          style={
            {
              background: modalBackground,
              color: modalTextColor,
              position: "relative",
              boxShadow: `0 24px 60px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.08), 0 0 40px ${config.glowColor}`,
            } as React.CSSProperties
          }
          onClick={(e) => e.stopPropagation()}
        >
          {/* Hero image with gradient fade */}
          {modalImageUrl && (
            <div className="relative h-48 overflow-hidden">
              <img
                src={modalImageUrl}
                alt={modal.titulo}
                className="w-full h-full object-cover"
                style={{ objectPosition: "center 30%" }}
              />
              {/* Gradient fade — only covers bottom 40% so title stays visible */}
              <div
                className="absolute inset-x-0 bottom-0 h-20"
                style={{
                  background: `linear-gradient(to top, ${modalSolidBackground} 30%, transparent 100%)`,
                }}
              />
            </div>
          )}

          {/* Content */}
          <div className="px-6 pb-6" style={{ paddingTop: "16px" }}>
            <div className="text-center">
              <h2
                className="font-extrabold leading-tight mb-1"
                style={{ fontSize: "1.375rem", letterSpacing: "-0.02em" }}
              >
                {modal.titulo}
              </h2>

              {modal.subtitulo && (
                <p
                  className="font-semibold mb-2"
                  style={{ fontSize: "0.95rem", opacity: 0.85 }}
                >
                  {modal.subtitulo}
                </p>
              )}

              {modal.descricao && (
                <p
                  className="mb-5 leading-relaxed"
                  style={{ fontSize: "0.875rem", opacity: 0.72 }}
                >
                  {modal.descricao}
                </p>
              )}
            </div>

            {/* CTA Button */}
            <button
              onClick={handleCTAClick}
              className="cta-button w-full flex items-center justify-center gap-2 rounded-2xl font-bold"
              style={{
                background: config.ctaBg,
                color: config.ctaText,
                padding: "14px 20px",
                fontSize: "0.95rem",
                letterSpacing: "0.01em",
                boxShadow: `0 4px 20px ${config.glowColor}`,
                minHeight: "52px",
              }}
            >
              <ShoppingBag size={18} strokeWidth={2.5} />
              Pedir agora pelo WhatsApp
            </button>

            {/* Dismiss link */}
            <button
              onClick={handleCloseOnly}
              className="w-full text-center mt-3 text-xs"
              style={{ opacity: 0.45 }}
            >
              Agora não
            </button>
          </div>

          {/* Close button — top right */}
          <button
            onClick={handleCloseOnly}
            className="close-btn absolute top-3 right-3 z-20 flex items-center justify-center rounded-full"
            style={{
              width: 32,
              height: 32,
              background: "rgba(0,0,0,0.35)",
              backdropFilter: "blur(6px)",
            }}
            aria-label="Fechar"
          >
            <X size={16} color="white" strokeWidth={2.5} />
          </button>

          {/* Priority badge — top left, animated */}
          <div
            className="badge-animate absolute top-3 left-3 z-20 flex items-center gap-1 rounded-full px-3 py-1"
            style={{
              background: config.badgeBg,
              color: config.badgeText,
              fontSize: "0.7rem",
              fontWeight: 800,
              letterSpacing: "0.06em",
              boxShadow: `0 2px 12px ${config.glowColor}`,
            }}
          >
            {config.emoji} {config.label}
          </div>
        </div>
      </div>
    </>
  );
}
