import { Instagram, MessageCircle, Home, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import {
  buildCityInstagramUrl,
  buildCityWhatsappUrl,
  cityConfig,
} from "../config/city";
import { useCidadeAtual } from "../contexts/CidadeContext";

export function Footer() {
  const { cidade } = useCidadeAtual();
  return (
    <footer className="bg-brand-shadow border-t border-gold-subtle mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div>
            <h3 className="text-lg font-bold text-content-primary mb-4">
              {cityConfig.appName} {cidade?.nome}
            </h3>
            <p className="text-content-subtitle text-sm mb-4">
              Conectando você aos melhores comércios e serviços{" "}
              {cidade ? `de ${cidade.nome}` : "da sua cidade"}. Descubra,
              favorite e apoie o comércio local.
            </p>
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="flex items-center gap-2 text-gold-base hover:text-gold-highlight transition-colors text-sm font-medium"
            >
              <Home className="w-4 h-4" />
              Voltar ao topo
            </button>
          </div>
          <div>
            <h4 className="font-semibold text-content-primary mb-4">
              Links Úteis
            </h4>
            <div className="space-y-2">
              <Link
                to="/como-funciona"
                className="block text-content-subtitle hover:text-content-primary text-sm transition-colors"
              >
                Como funciona
              </Link>
              <Link
                to="/anuncie"
                className="block text-content-subtitle hover:text-content-primary text-sm transition-colors"
              >
                Para comerciantes
              </Link>
              <Link
                to="/termos-de-uso"
                className="block text-content-subtitle hover:text-content-primary text-sm transition-colors"
              >
                Termos de uso
              </Link>
              <Link
                to="/politica-de-privacidade"
                className="block text-content-subtitle hover:text-content-primary text-sm transition-colors"
              >
                Política de privacidade
              </Link>
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-content-primary mb-4">
              Fale Conosco
            </h4>
            <div className="space-y-3">
              <a
                href={buildCityWhatsappUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 text-content-subtitle hover:text-status-open transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                <span className="text-sm">WhatsApp</span>
              </a>
              <a
                href={buildCityInstagramUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 text-content-subtitle hover:text-gold-highlight transition-colors"
              >
                <Instagram className="w-5 h-5" />
                <span className="text-sm">Instagram</span>
              </a>
              <a
                href={`mailto:${cityConfig.email}`}
                className="flex items-center gap-3 text-content-subtitle hover:text-gold-base transition-colors"
              >
                <Mail className="w-5 h-5" />
                <span className="text-sm">E-mail</span>
              </a>
            </div>
          </div>
        </div>
        <div className="border-t border-gold-subtle pt-6">
          <div className="text-center space-y-2">
            <p className="text-sm text-content-muted">
              © 2026 {cityConfig.appName} {cidade?.nome} - Todos os direitos
              reservados
            </p>
            <div className="mt-4 pt-4 border-t border-gold-subtle/40">
              <p className="text-xs text-content-muted">
                Desenvolvido por{" "}
                <span className="font-medium text-content-subtitle">
                  Equipe {cityConfig.appName}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
