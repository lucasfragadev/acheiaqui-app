import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { LogIn, ArrowLeft } from "lucide-react";
import { getSafeInternalRedirect } from "../lib/safeUrls";
import { PageTransition } from "../components/transitions/PageTransition";
import { cityConfig } from "../config/city";
import { LoginFormContent } from "../components/LoginFormContent";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  return (
    <PageTransition>
      <div className="min-h-screen bg-brand-gradient pb-20">
        {/* Header */}
        <div
          className="sticky top-0 z-40 px-4 py-5"
          style={{
            background: "linear-gradient(to bottom, #011C40 80%, transparent)",
          }}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              aria-label="Voltar"
              className="p-2 -ml-2 rounded-full hover:bg-brand-shadow/50 transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-content-primary" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-content-primary flex items-center gap-2">
                <LogIn className="w-5 h-5 text-gold-base" />
                Entrar
              </h1>
              <p className="text-sm text-content-muted mt-0.5">
                Acesse sua conta {cityConfig.appName}
              </p>
            </div>
          </div>
        </div>

        <div className="max-w-md mx-auto px-4">
          <LoginFormContent
            onLoggedIn={() =>
              navigate(getSafeInternalRedirect(searchParams.get("redirect")))
            }
            // Keeps ?redirect for whoever creates an account from the login.
            onSwitchToCadastro={() => navigate(`/cadastro${location.search}`)}
          />
        </div>
      </div>
    </PageTransition>
  );
}
