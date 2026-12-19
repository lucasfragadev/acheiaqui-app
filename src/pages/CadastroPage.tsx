import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getSafeInternalRedirect } from "../lib/safeUrls";
import { PageTransition } from "../components/transitions/PageTransition";
import { CadastroFormContent } from "../components/CadastroFormContent";

export function CadastroPage() {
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
            <h1 className="text-xl font-bold text-content-primary flex items-center gap-2">
              Criar Conta
            </h1>
          </div>
        </div>

        <div className="max-w-md mx-auto px-4">
          <CadastroFormContent
            onSignedUp={() =>
              navigate(getSafeInternalRedirect(searchParams.get("redirect")))
            }
          />

          <div className="mt-6 pt-6 border-t border-gold-subtle text-center">
            <p className="text-content-muted text-sm">
              Já tem conta?{" "}
              <button
                onClick={() => navigate(`/login${location.search}`)}
                className="text-gold-base hover:underline font-medium"
              >
                Fazer login
              </button>
            </p>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
