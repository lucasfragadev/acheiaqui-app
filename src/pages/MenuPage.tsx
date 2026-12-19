import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import {
  Store,
  Wrench,
  LogIn,
  UserPlus,
  LogOut,
  MessageCircle,
  Instagram,
  Building2,
  ArrowLeft,
  HelpCircle,
} from "lucide-react";
import { PageTransition } from "../components/transitions/PageTransition";
import { BottomBar } from "../components/BottomBar";
import {
  buildCityInstagramUrl,
  buildCityWhatsappUrl,
  cityConfig,
} from "../config/city";
import { useCidadeAtual } from "../contexts/CidadeContext";

export function MenuPage() {
  const navigate = useNavigate();
  const { cidade } = useCidadeAtual();
  const { usuario, isAuthenticated, isBusinessOwner, logout } = useAuth();

  const totalPendingReviews =
    usuario?.businesses?.reduce(
      (total, business) => total + business.pending_reviews_count,
      0,
    ) || 0;

  return (
    <PageTransition>
      <div className="min-h-screen bg-brand-gradient pb-20">
        <div
          className="sticky top-0 z-40 px-4 py-5"
          style={{
            background: "linear-gradient(to bottom, #011C40 80%, transparent)",
          }}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="p-2 -ml-2 rounded-full hover:bg-brand-shadow/50 transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-content-primary" />
            </button>
            <img
              src="/logos/acheiaqui_logo_desktop.svg"
              alt={cityConfig.appName}
              className="h-10 w-auto"
            />
          </div>
        </div>

        <div className="max-w-2xl mx-auto px-4">
          {isAuthenticated && usuario && (
            <div className="pb-4 border-b border-gold-subtle mb-4">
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

          <div className="mb-6">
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
                className="w-full flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-[0.98] transition-all duration-200 text-left"
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gold-gradient">
                  <Store className="w-5 h-5 text-brand-shadow" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-content-primary">
                    Sou Lojista
                  </p>
                  <p className="text-xs text-content-muted">
                    Cadastre seu comércio
                  </p>
                </div>
              </button>

              <button
                onClick={() =>
                  window.open(
                    "https://forms.gle/NBkuWimUZiv1w46Q9",
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
                className="w-full flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-[0.98] transition-all duration-200 text-left"
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gold-highlight/20">
                  <Wrench className="w-5 h-5 text-gold-highlight" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-content-primary">
                    Prestador de Serviços
                  </p>
                  <p className="text-xs text-content-muted">
                    Ofereça seus serviços
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className="mb-6">
            <h3 className="text-sm font-semibold text-content-muted uppercase mb-3">
              Conta
            </h3>
            <div className="space-y-2">
              {isAuthenticated ? (
                <>
                  <button
                    onClick={() => navigate("/perfil")}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-[0.98] transition-all duration-200 text-left"
                  >
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gold-gradient">
                      <UserPlus className="w-5 h-5 text-brand-shadow" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-content-primary">
                        Meu Perfil
                      </p>
                      <p className="text-xs text-content-muted">
                        Editar informações
                      </p>
                    </div>
                  </button>

                  {isBusinessOwner && (
                    <button
                      onClick={() => navigate("/meus-negocios")}
                      className="w-full flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-[0.98] transition-all duration-200 text-left"
                    >
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gold-gradient">
                        <Building2 className="w-5 h-5 text-brand-shadow" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-content-primary">
                          Meus Negócios
                        </p>
                        <p className="text-xs text-content-muted">
                          Gerenciar comércios
                        </p>
                      </div>
                      {totalPendingReviews > 0 && (
                        <span className="bg-gold-base text-brand-shadow text-xs rounded-full w-5 h-5 flex items-center justify-center">
                          {totalPendingReviews}
                        </span>
                      )}
                    </button>
                  )}

                  <button
                    onClick={logout}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl border border-status-closed/30 bg-status-closed/5 hover:bg-status-closed/10 active:scale-[0.98] transition-all duration-200 text-left"
                  >
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-status-closed/10">
                      <LogOut className="w-5 h-5 text-status-closed" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-status-closed">
                        Sair
                      </p>
                      <p className="text-xs text-content-muted">Fazer logout</p>
                    </div>
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => navigate("/login")}
                    className="w-full flex items-center gap-3 p-4 bg-gold-gradient text-brand-shadow hover:shadow-gold rounded-2xl font-semibold transition-all duration-200"
                  >
                    <LogIn className="w-5 h-5" />
                    <span>Entrar</span>
                  </button>
                  <button
                    onClick={() => navigate("/cadastro")}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-[0.98] transition-all duration-200 text-left"
                  >
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-brand-shadow">
                      <UserPlus className="w-5 h-5 text-content-subtitle" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-content-primary">
                        Criar Conta
                      </p>
                      <p className="text-xs text-content-muted">
                        Cadastre-se no app
                      </p>
                    </div>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mb-6">
            <h3 className="text-sm font-semibold text-content-muted uppercase mb-3">
              Sobre
            </h3>
            <button
              onClick={() => navigate("/como-funciona")}
              className="w-full flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-[0.98] transition-all duration-200 text-left"
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gold-base/10">
                <HelpCircle className="w-5 h-5 text-gold-base" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-content-primary">
                  Como funciona
                </p>
                <p className="text-xs text-content-muted">
                  Entenda o app e os planos
                </p>
              </div>
            </button>
          </div>

          <div className="pt-4 border-t border-gold-subtle">
            <div className="flex justify-center gap-4 mb-4">
              <a
                href={buildCityWhatsappUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center w-12 h-12 bg-status-open/10 hover:bg-status-open/20 rounded-full transition-colors"
              >
                <MessageCircle className="w-6 h-6 text-status-open" />
              </a>
              <a
                href={buildCityInstagramUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center w-12 h-12 bg-gold-base/10 hover:bg-gold-base/20 rounded-full transition-colors"
              >
                <Instagram className="w-6 h-6 text-gold-base" />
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
      </div>

      <BottomBar />
    </PageTransition>
  );
}
