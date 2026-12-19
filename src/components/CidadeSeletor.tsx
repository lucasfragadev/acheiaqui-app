import { useEffect, useId, useRef } from "react";
import { Check, ChevronRight, MapPin, X } from "lucide-react";
import type { Cidade } from "../types/database";

type CidadeSeletorProps = {
  cidades: Cidade[];
  atual: Cidade | null;
  onEscolher: (cidade: Cidade) => void;
  /** Without onFechar, the choice is mandatory (first visit) */
  onFechar?: () => void;
};

export function CidadeSeletor({
  cidades,
  atual,
  onEscolher,
  onFechar,
}: CidadeSeletorProps) {
  const titleId = useId();
  const primeiroBotaoRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    primeiroBotaoRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!onFechar) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onFechar();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onFechar]);

  return (
    <div className="fixed inset-0 z-[96] flex items-end justify-center bg-black/60 px-4 py-4 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-2xl border border-gold-subtle/40 bg-brand-shadow p-5 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-base/15 text-gold-base">
            <MapPin size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-bold text-content-primary">
              Onde você está?
            </h2>
            <p className="mt-1 text-sm text-content-subtitle">
              Escolha a sua cidade
            </p>
          </div>
          {onFechar && (
            <button
              type="button"
              onClick={onFechar}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-content-muted transition-colors hover:bg-brand-base/70 hover:text-content-primary"
              aria-label="Fechar"
            >
              <X size={17} />
            </button>
          )}
        </div>

        <ul className="mt-5 space-y-3">
          {cidades.map((cidade, index) => {
            const escolhida = cidade.id === atual?.id;
            return (
              <li key={cidade.id}>
                <button
                  ref={index === 0 ? primeiroBotaoRef : undefined}
                  type="button"
                  onClick={() => onEscolher(cidade)}
                  aria-current={escolhida ? "true" : undefined}
                  className={`flex h-14 w-full items-center justify-between rounded-xl border px-4 text-left font-semibold transition-colors ${
                    escolhida
                      ? "border-gold-base bg-gold-base/15 text-gold-highlight"
                      : "border-gold-subtle/40 bg-brand-base/70 text-content-primary hover:border-gold-base"
                  }`}
                >
                  <span>
                    {cidade.nome} - {cidade.uf}
                  </span>
                  {escolhida ? (
                    <Check size={18} className="text-gold-base" />
                  ) : (
                    <ChevronRight size={18} className="text-content-muted" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
