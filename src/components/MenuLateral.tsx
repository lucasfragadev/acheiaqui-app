import {
  X,
  Store,
  Wrench,
  LogIn,
  UserPlus,
  LogOut,
  MessageCircle,
  Instagram,
  Building2,
  HelpCircle,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import {
  buildCityInstagramUrl,
  buildCityWhatsappUrl,
  cityConfig,
} from "../config/city";
import { useCidadeAtual } from "../contexts/CidadeContext";

interface MenuLateralProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginClick: () => void;
  onCadastroClick: () => void;
}

export function MenuLateral({
  isOpen,
  onClose,
  onLoginClick,
  onCadastroClick,
}: MenuLateralProps) {
  const navigate = useNavigate();
  const { cidade } = useCidadeAtual();
  const { usuario, isAuthenticated, isBusinessOwner, logout } = useAuth();

  const handleLoginClick = () => {
    onClose();
    onLoginClick();
  };

  const handleCadastroClick = () => {
    onClose();
    onCadastroClick();
  };

  const handleLogout = () => {
    logout();
    onClose();
  };

  const totalPendingReviews =
    usuario?.businesses?.reduce(
      (total, business) => total + business.pending_reviews_count,
      0,
    ) || 0;

  return (
    <>
      <div
        className={`fixed inset-0 bg-brand-shadow/80 z-40 transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />
      <div
        className={`fixed top-0 right-0 h-full w-full bg-brand-base shadow-brand-lg z-50 transform transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-gold-subtle">
          <div className="flex items-center">
            <img
              src="/logos/acheiaqui_logo_desktop.svg"
              alt={cityConfig.appName}
              className="h-12 w-auto"
              style={{
                clipPath: "none",
                WebkitClipPath: "none",
              }}
            />
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-brand-shadow/50 rounded-lg transition-colors duration-200"
          >
            <X className="w-5 h-5 text-content-subtitle" />
          </button>
        </div>

        <div className="p-4 space-y-6">
          {isAuthenticated && usuario && (
            <div className="pb-4 border-b border-gold-subtle">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gold-gradient rounded-full flex items-center justify-center">
                  <span className="text-brand-shadow font-bold text-lg">
                    {usuario.nome.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="font-semibold text-content-primary">
                    {usuario.nome}
                  </p>
                  <p className="text-sm text-content-subtitle">
                    {usuario.email}
                  </p>
                  {isBusinessOwner && (
                    <p className="text-xs text-gold-base font-medium">
                      Proprietário de negócio
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div>
            <h3 className="text-sm font-semibold text-content-muted uppercase mb-3">
              Para Negócios
            </h3>
            <div className="space-y-2">
              <button
                onClick={() =>
                  window.open(
                    "https://forms.gle/NBkuWimUZiv1w46Q9",
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
                className="w-full flex items-center gap-3 p-3 text-content-primary hover:bg-brand-shadow/50 rounded-lg text-left transition-colors duration-200"
              >
                <Store className="w-5 h-5 text-gold-base" />
                <span>Sou Lojista</span>
              </button>
              <button
                onClick={() =>
                  window.open(
                    "https://forms.gle/NBkuWimUZiv1w46Q9",
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
                className="w-full flex items-center gap-3 p-3 text-content-primary hover:bg-brand-shadow/50 rounded-lg text-left transition-colors duration-200"
              >
                <Wrench className="w-5 h-5 text-gold-highlight" />
                <span>Prestador de Serviços</span>
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-content-muted uppercase mb-3">
              Conta
            </h3>
            <div className="space-y-2">
              {isAuthenticated ? (
                <>
                  <button
                    onClick={() => {
                      onClose();
                      navigate("/perfil");
                    }}
                    className="w-full flex items-center gap-3 p-3 text-content-primary hover:bg-brand-shadow/50 rounded-lg text-left transition-colors duration-200"
                  >
                    <UserPlus className="w-5 h-5 text-gold-base" />
                    <span>Meu Perfil</span>
                  </button>

                  {isBusinessOwner && (
                    <button
                      onClick={() => {
                        onClose();
                        navigate("/meus-negocios");
                      }}
                      className="w-full flex items-center gap-3 p-3 text-content-primary hover:bg-brand-shadow/50 rounded-lg text-left transition-colors duration-200"
                    >
                      <Building2 className="w-5 h-5 text-gold-base" />
                      <span>Meus Negócios</span>
                      {totalPendingReviews > 0 && (
                        <span className="ml-auto bg-gold-base text-brand-shadow text-xs rounded-full w-5 h-5 flex items-center justify-center">
                          {totalPendingReviews}
                        </span>
                      )}
                    </button>
                  )}

                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 p-3 text-status-closed hover:bg-status-closed/10 rounded-lg text-left transition-colors duration-200"
                  >
                    <LogOut className="w-5 h-5" />
                    <span>Sair</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={handleLoginClick}
                    className="w-full flex items-center gap-3 p-3 bg-gold-gradient text-brand-shadow hover:shadow-gold rounded-lg text-left font-semibold transition-all duration-200"
                  >
                    <LogIn className="w-5 h-5" />
                    <span>Entrar</span>
                  </button>
                  <button
                    onClick={handleCadastroClick}
                    className="w-full flex items-center gap-3 p-3 text-content-primary hover:bg-brand-shadow/50 rounded-lg text-left transition-colors duration-200"
                  >
                    <UserPlus className="w-5 h-5 text-content-subtitle" />
                    <span>Criar Conta</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-content-muted uppercase mb-3">
              Sobre
            </h3>
            <button
              onClick={() => {
                onClose();
                navigate("/como-funciona");
              }}
              className="w-full flex items-center gap-3 p-3 text-content-primary hover:bg-brand-shadow/50 rounded-lg text-left transition-colors duration-200"
            >
              <HelpCircle className="w-5 h-5 text-gold-base" />
              <span>Como funciona</span>
            </button>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gold-subtle bg-brand-shadow/50">
          <div className="flex justify-center gap-4 mb-3">
            <a
              href={buildCityWhatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center w-10 h-10 bg-status-open/10 hover:bg-status-open/20 rounded-full transition-colors"
            >
              <MessageCircle className="w-5 h-5 text-status-open" />
            </a>
            <a
              href={buildCityInstagramUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center w-10 h-10 bg-gold-base/10 hover:bg-gold-base/20 rounded-full transition-colors"
            >
              <Instagram className="w-5 h-5 text-gold-base" />
            </a>
          </div>

          <div className="text-center">
            <p className="text-xs text-content-muted mb-1">
              © 2026 {cityConfig.appName} {cidade?.nome}
            </p>
            <p className="text-xs text-content-muted">
              Por{" "}
              <span className="font-medium text-content-subtitle">
                {cityConfig.appName} Team
              </span>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
