import { ChevronDown, MapPin } from "lucide-react";
import { useCidadeAtual } from "../contexts/CidadeContext";

export function HeroSection() {
  const { cidade, cidadesAtivas, abrirSeletor } = useCidadeAtual();
  const podeTrocar = cidade && cidadesAtivas.length > 1;

  return (
    <div className="home-hero bg-brand-gradient py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div>
          {podeTrocar && (
            <button
              type="button"
              onClick={abrirSeletor}
              className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-base/40 px-4 py-2 text-sm font-medium text-gold-highlight transition-colors hover:border-gold-base hover:text-gold-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-base"
              aria-label={`Cidade: ${cidade.nome}. Trocar de cidade`}
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {cidade.nome}
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <h2 className="text-2xl sm:text-3xl font-bold text-content-primary mb-4">
            O melhor de sua cidade,
            <span className="block text-gold-base">perto de você!</span>
          </h2>
          <p className="text-base text-content-subtitle max-w-2xl mx-auto">
            Descubra os melhores comércios e serviços da sua cidade
          </p>
        </div>
      </div>
    </div>
  );
}
