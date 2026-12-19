import { Clock, MapPin, Search, Store, X } from "lucide-react";
import { cityConfig } from "../config/city";

interface ModalBoasVindasProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ModalBoasVindas({ isOpen, onClose }: ModalBoasVindasProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-brand-shadow/80 z-50 flex items-center justify-center p-4">
      <div className="bg-brand-base rounded-2xl max-w-md w-full shadow-brand-lg border border-gold-subtle transform transition-all duration-300 scale-100">
        <div className="relative p-6 text-center border-b border-gold-subtle">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 hover:bg-brand-shadow/50 rounded-full transition-colors"
            aria-label="Fechar boas-vindas"
          >
            <X className="w-5 h-5 text-content-subtitle" />
          </button>

          <div className="w-16 h-16 bg-gold-gradient rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-gold">
            <Store className="w-8 h-8 text-brand-shadow" />
          </div>

          <h2 className="text-2xl font-bold text-content-primary mb-2">
            Bem-vindo ao {cityConfig.appName}
          </h2>
          <p className="text-content-subtitle">
            Encontre comércios, serviços e cardápios perto de você.
          </p>
        </div>

        <div className="p-6">
          <div className="text-center mb-6">
            <h3 className="text-lg font-semibold text-content-primary mb-2">
              Use o app para:
            </h3>

            <div className="grid grid-cols-1 gap-3">
              <div className="flex items-start gap-3 p-3 bg-brand-shadow/50 border border-gold-subtle/30 rounded-lg text-left">
                <Search className="w-5 h-5 text-gold-base mt-0.5 shrink-0" />
                <span className="text-sm text-content-subtitle">
                  Buscar lojas, profissionais e categorias da cidade.
                </span>
              </div>
              <div className="flex items-start gap-3 p-3 bg-brand-shadow/50 border border-gold-subtle/30 rounded-lg text-left">
                <Clock className="w-5 h-5 text-gold-highlight mt-0.5 shrink-0" />
                <span className="text-sm text-content-subtitle">
                  Ver horários, contatos, localização e informações atualizadas.
                </span>
              </div>
              <div className="flex items-start gap-3 p-3 bg-brand-shadow/50 border border-gold-subtle/30 rounded-lg text-left">
                <MapPin className="w-5 h-5 text-gold-base mt-0.5 shrink-0" />
                <span className="text-sm text-content-subtitle">
                  Acessar cardápios e fazer pedidos quando o comércio oferecer.
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-full bg-gold-gradient text-brand-shadow font-semibold py-3 px-4 rounded-lg hover:shadow-gold transition-all duration-200"
          >
            Explorar comércios
          </button>
        </div>
      </div>
    </div>
  );
}
