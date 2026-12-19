import { useState, useRef } from "react";

interface ImageCarouselProps {
  images: string[];
  alt: string;
  className?: string;
}

export function ImageCarousel({
  images,
  alt,
  className = "",
}: ImageCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  if (images.length <= 1) {
    return (
      <img
        src={images[0]}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  const nextImage = () => setCurrentIndex((prev) => (prev + 1) % images.length);
  const prevImage = () =>
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  const goToImage = (index: number) => setCurrentIndex(index);

  const handleStart = (clientX: number) => {
    setIsDragging(true);
    setStartX(clientX);
    setDragOffset(0);
  };

  const handleMove = (clientX: number) => {
    if (!isDragging) return;
    const diff = clientX - startX;

    // Blocks at the edges
    if (currentIndex === 0 && diff > 0) return;
    if (currentIndex === images.length - 1 && diff < 0) return;

    setDragOffset(diff);
  };

  const handleEnd = () => {
    if (!isDragging) return;

    const threshold = 50;
    if (dragOffset > threshold) prevImage();
    else if (dragOffset < -threshold) nextImage();

    setIsDragging(false);
    setDragOffset(0);
  };

  const baseTranslate = -currentIndex * 100;
  const transformValue = isDragging
    ? `translateX(calc(${baseTranslate}% + ${dragOffset}px))`
    : `translateX(${baseTranslate}%)`;

  return (
    <div className="relative group h-full">
      <div
        ref={containerRef}
        className="relative w-full h-full overflow-hidden rounded-lg"
        onTouchStart={(e) => handleStart(e.touches[0].clientX)}
        onTouchMove={(e) => handleMove(e.touches[0].clientX)}
        onTouchEnd={handleEnd}
        style={{ touchAction: "pan-y" }}
      >
        <div
          className="flex h-full"
          style={{
            transform: transformValue,
            transition: isDragging ? "none" : "transform 0.3s ease-out",
          }}
        >
          {images.map((src, index) => (
            <div key={index} className="flex-shrink-0 w-full h-full">
              <img
                src={src}
                alt={`${alt} - ${index + 1}`}
                loading="lazy"
                decoding="async"
                className={`w-full h-full object-cover pointer-events-none select-none ${className}`}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Indicadores */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
        {images.map((_, index) => (
          <button
            key={index}
            onClick={(e) => {
              e.stopPropagation();
              goToImage(index);
            }}
            className={`w-2 h-2 rounded-full transition-colors duration-200 ${
              index === currentIndex
                ? "bg-gold-base shadow-gold-sm"
                : "bg-content-muted/60 hover:bg-gold-base/70"
            }`}
          />
        ))}
      </div>
    </div>
  );
}