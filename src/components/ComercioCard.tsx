import React, { useMemo } from "react";
import { Heart, Star, MapPin, ShoppingBag } from "lucide-react";
import { isAberto } from "../lib/horarios";
import { getSafePublicImageUrl } from "../lib/publicImages";
import { DestaqueBadge } from "./DestaqueBadge";
import type { Comercio, Review } from "../types/database";

interface ComercioCardProps {
  comercio: Comercio;
  onClick: () => void;
  isFavorito?: boolean;
  onToggleFavorito?: () => void;
  reviews?: Review[];
}

export const ComercioCard = React.memo(function ComercioCard({
  comercio,
  onClick,
  isFavorito = false,
  onToggleFavorito,
  reviews = [],
}: ComercioCardProps) {
  const aberto = isAberto(comercio.horario);

  const averageRating = useMemo(
    () =>
      reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : comercio.rating_media || 0,
    [reviews, comercio.rating_media],
  );

  const totalReviews = reviews.length || comercio.total_avaliacoes || 0;
  const hasPublicMenu = comercio.menu_enabled && comercio.has_menu;
  const comercioImageUrl = getSafePublicImageUrl(
    comercio.imagem_url,
    "comercios",
  );

  const borderClass = comercio.destaque
    ? "border-gold-base"
    : "border-transparent";

  return (
    <div
      className={`rounded-2xl border-2 overflow-hidden cursor-pointer transition-all duration-200 hover:shadow-gold active:scale-[0.97] bg-brand-shadow ${borderClass}`}
      onClick={onClick}
      style={{ touchAction: "manipulation" }}
    >
      {/* STATIC IMAGE */}
      <div className="relative w-full aspect-[3/2] overflow-hidden">
        {comercioImageUrl ? (
          <img
            src={comercioImageUrl}
            alt={comercio.nome}
            className={`w-full h-full object-cover ${!aberto ? "grayscale brightness-75" : ""}`}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div
            className={`w-full h-full bg-gradient-to-br from-brand-base to-brand-shadow flex items-center justify-center ${!aberto ? "grayscale brightness-75" : ""}`}
          >
            <span className="text-5xl font-black text-gold-base/40">
              {comercio.nome.charAt(0).toUpperCase()}
            </span>
          </div>
        )}

        {/* Soft bottom gradient */}
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/20 to-transparent pointer-events-none" />

        {/* Highlight and status */}
        <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            {comercio.destaque && (
              <DestaqueBadge tipoDestaque={comercio.tipo_destaque} />
            )}
          </div>

          <span
            aria-label={aberto ? "Aberto" : "Fechado"}
            title={aberto ? "Aberto" : "Fechado"}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center"
          >
            <span
              className={`block h-2.5 w-2.5 rounded-full ${
                aberto ? "open-status-dot" : "bg-status-closed shadow-sm"
              }`}
            />
          </span>
        </div>

        {/* Favorite — bottom right corner */}
        {onToggleFavorito && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorito();
            }}
            style={{ touchAction: "manipulation" }}
            className="absolute bottom-2 right-2 w-7 h-7 bg-brand-shadow/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-md hover:scale-110 transition-transform"
          >
            <Heart
              className={`w-3.5 h-3.5 ${isFavorito ? "fill-gold-base text-gold-base" : "text-content-muted"}`}
            />
          </button>
        )}

        {hasPublicMenu && (
          <div className="absolute bottom-2 left-2 inline-flex h-6 items-center gap-1 rounded-full border border-[#b8121d]/60 bg-[#ea1d2c] px-2 text-[11px] font-semibold leading-none text-white shadow">
            <ShoppingBag className="h-3 w-3 shrink-0" />
            <span className="whitespace-nowrap">Cardápio</span>
          </div>
        )}
      </div>

      {/* INFO — slim bar at the bottom */}
      <div className="px-2.5 py-2 space-y-0.5">
        <h3
          className={`font-bold text-[13px] leading-snug line-clamp-1 ${!aberto ? "text-content-muted" : "text-content-primary"}`}
        >
          {comercio.nome}
        </h3>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            {totalReviews > 0 ? (
              <>
                <Star className="w-3 h-3 fill-gold-base text-gold-base" />
                <span className="text-[11px] font-semibold text-content-subtitle">
                  {averageRating.toFixed(1)}
                </span>
              </>
            ) : (
              <span className="text-[11px] text-gold-base font-medium">
                {comercio.categoria}
              </span>
            )}
          </div>

          {comercio.bairro && (
            <div
              className={`flex items-center gap-0.5 text-[11px] ${!aberto ? "text-content-muted/50" : "text-content-muted"}`}
            >
              <MapPin className="w-2.5 h-2.5" />
              <span className="truncate max-w-[80px]">{comercio.bairro}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
