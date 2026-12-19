import { useState, useEffect, useRef, useMemo, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { isSafeHttpsUrl } from "../lib/safeUrls";
import { getSafeCssBackground, getSafeCssHexColor } from "../lib/safeCss";
import { getSafePublicImageUrl } from "../lib/publicImages";

interface Banner {
  id: string;
  titulo?: string | null;
  subtitulo?: string | null;
  imagem: string;
  link_url?: string | null;
  cor_fundo?: string | null;
  imagem_fundo?: string | null;
  cor_texto?: string | null;
  ativo: boolean;
  ordem?: number | null;
}

interface BannerCarouselProps {
  banners: Banner[];
}

function getInternalBannerPath(linkUrl: string) {
  if (linkUrl.startsWith("/")) return linkUrl;

  try {
    const url = new URL(linkUrl);
    const internalHosts = new Set([
      "acheiaqui.app.br",
      "www.acheiaqui.app.br",
      window.location.hostname,
    ]);

    if (!internalHosts.has(url.hostname)) return null;

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export function BannerCarousel({ banners }: BannerCarouselProps) {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [translateX, setTranslateX] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const bannersAtivos = useMemo(
    () => banners.filter((banner) => banner.ativo),
    [banners],
  );

  useEffect(() => {
    if (bannersAtivos.length <= 1 || isDragging) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % bannersAtivos.length);
    }, 3000);

    return () => clearInterval(interval);
  }, [bannersAtivos.length, isDragging]);

  if (bannersAtivos.length === 0) return null;

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % bannersAtivos.length);
  };

  const prevSlide = () => {
    setCurrentIndex(
      (prev) => (prev - 1 + bannersAtivos.length) % bannersAtivos.length,
    );
  };

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
  };

  const handleBannerClick = (banner: Banner) => {
    if (banner.link_url && !isDragging) {
      const internalPath = getInternalBannerPath(banner.link_url);

      if (internalPath) {
        navigate(internalPath);
        return;
      }

      if (!isSafeHttpsUrl(banner.link_url)) {
        console.warn("Unsafe banner URL blocked");
        return;
      }

      window.open(banner.link_url, "_blank", "noopener,noreferrer");
    }
  };

  const handleStart = (clientX: number) => {
    setIsDragging(true);
    setStartX(clientX);
    setTranslateX(0);
  };

  const handleMove = (clientX: number) => {
    if (!isDragging) return;
    const diff = clientX - startX;
    setTranslateX(diff);
  };

  const handleEnd = () => {
    if (!isDragging) return;

    const threshold = 50;

    if (translateX > threshold) {
      prevSlide();
    } else if (translateX < -threshold) {
      nextSlide();
    }

    setIsDragging(false);
    setTranslateX(0);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    handleStart(e.clientX);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    handleMove(e.clientX);
  };

  const handleMouseUp = () => {
    handleEnd();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    handleStart(e.touches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    handleMove(e.touches[0].clientX);
  };

  const handleTouchEnd = () => {
    handleEnd();
  };

  const currentBanner = bannersAtivos[currentIndex];
  const currentBannerImage = getSafePublicImageUrl(currentBanner.imagem, "banners");

  const getBackgroundStyle = (banner: Banner): CSSProperties => {
    const backgroundImage = getSafePublicImageUrl(
      banner.imagem_fundo,
      "banners",
    );

    if (backgroundImage) {
      return {
        backgroundImage: `url("${backgroundImage}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      };
    }

    return {
      background: getSafeCssBackground(banner.cor_fundo, "#01377C"),
    };
  };

  return (
    <div className="banner-carousel relative w-full mb-4">
      <div
        ref={containerRef}
        className="banner-carousel__viewport relative w-full h-40 sm:h-48 lg:!h-[320px] xl:!h-[360px] rounded-xl overflow-hidden shadow-brand border border-gold-subtle/30 cursor-grab active:cursor-grabbing select-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          transform: isDragging
            ? `translateX(${translateX}px)`
            : "translateX(0)",
          transition: isDragging ? "none" : "transform 0.3s ease",
        }}
      >
        <div
          className="banner-carousel__slide relative w-full h-full flex items-center px-4 sm:px-6"
          onClick={() => handleBannerClick(currentBanner)}
          style={{
            ...getBackgroundStyle(currentBanner),
            color: getSafeCssHexColor(currentBanner.cor_texto, "#F8F8F2"),
          }}
        >
          {currentBannerImage && (
            <picture className="banner-carousel__desktop-image hidden lg:block">
              <source media="(min-width: 1024px)" srcSet={currentBannerImage} />
              <img
                alt={currentBanner.titulo || "Banner promocional"}
                loading="eager"
                decoding="async"
              />
            </picture>
          )}

          {/* Subtler overlay only if there is text */}
          {(currentBanner.titulo || currentBanner.subtitulo) && (
            <div className="absolute inset-0 bg-gradient-to-r from-brand-shadow/40 via-brand-shadow/10 to-transparent pointer-events-none" />
          )}

          <div
            className="banner-carousel__content flex-1 z-10 pr-4"
            data-has-copy={Boolean(currentBanner.titulo || currentBanner.subtitulo)}
          >
            <h3 className="text-base sm:text-lg font-bold mb-1 leading-tight drop-shadow-lg">
              {currentBanner.titulo}
            </h3>
            {currentBanner.subtitulo && (
              <p className="text-xs sm:text-sm opacity-90 leading-tight drop-shadow-lg">
                {currentBanner.subtitulo}
              </p>
            )}
          </div>
        </div>
      </div>
      {bannersAtivos.length > 1 && (
        <>
          <div className="hidden sm:block">
            <button
              onClick={(e) => {
                e.stopPropagation();
                prevSlide();
              }}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-brand-shadow/60 hover:bg-brand-shadow/80 backdrop-blur-sm rounded-full flex items-center justify-center transition-colors border border-gold-subtle/40 z-10"
            >
              <ChevronLeft className="w-4 h-4 text-content-primary" />
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                nextSlide();
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-brand-shadow/60 hover:bg-brand-shadow/80 backdrop-blur-sm rounded-full flex items-center justify-center transition-colors border border-gold-subtle/40 z-10"
            >
              <ChevronRight className="w-4 h-4 text-content-primary" />
            </button>
          </div>

          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
            {bannersAtivos.map((banner, index) => (
              <button
                key={banner.id}
                onClick={(e) => {
                  e.stopPropagation();
                  goToSlide(index);
                }}
                className={`h-2 rounded-full transition-all ${
                  index === currentIndex
                    ? "bg-gold-base w-6 shadow-gold-sm"
                    : "bg-content-muted/60 hover:bg-gold-base/70 w-2"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
