import { useMemo, useState, useEffect, useRef, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X, ArrowLeft } from "lucide-react";
import { ComercioCard } from "../components/ComercioCard";
import { useFavoritosAuth } from "../hooks/useFavoritosAuth";
import { useAuth } from "../contexts/AuthContext";
import { useDebounce } from "../hooks/useDebounce";
import { useComerciosAtivos } from "../hooks/useComercios";
import { comercioCorrespondeABusca } from "../lib/buscaComercio";

const LoginForm = lazy(() =>
  import("../components/LoginForm").then((m) => ({ default: m.LoginForm })),
);
const CadastroForm = lazy(() =>
  import("../components/CadastroForm").then((m) => ({
    default: m.CadastroForm,
  })),
);

export function BuscarPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { isFavorito, toggleFavorito } = useFavoritosAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebounce(searchTerm, 400);
  const { data: comerciosAtivos = [], isLoading: loading } =
    useComerciosAtivos();
  const comercios = useMemo(
    () =>
      debouncedSearch.trim()
        ? comerciosAtivos.filter((comercio) =>
            comercioCorrespondeABusca(comercio, debouncedSearch),
          )
        : [],
    [comerciosAtivos, debouncedSearch],
  );
  const [showLogin, setShowLogin] = useState(false);
  const [showCadastro, setShowCadastro] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focuses the field automatically when entering the page
  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, []);

  // Shows loading immediately when typing (before the debounce)
  const isTyping =
    searchTerm !== debouncedSearch && searchTerm.trim().length > 0;

  return (
    <>
      {/* Page without bottom bar — full screen for search */}
      <div
        className="min-h-screen flex flex-col"
        style={{
          background: "linear-gradient(135deg, #01377C 0%, #011C40 100%)",
        }}
      >
        {/* Header with the search field */}
        <div
          className="sticky top-0 z-40 px-4 pt-4 pb-3"
          style={{
            background: "linear-gradient(to bottom, #011C40 85%, transparent)",
          }}
        >
          <div className="flex items-center gap-3 max-w-2xl mx-auto">
            {/* Back button */}
            <button
              onClick={() => navigate(-1)}
              className="flex-shrink-0 p-2 rounded-full transition-colors"
              style={{ color: "rgba(255,255,255,0.60)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#D9C281")}
              onMouseLeave={(e) =>
                (e.currentTarget.style.color = "rgba(255,255,255,0.60)")
              }
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            {/* Custom search field with automatic focus */}
            <div className="relative flex-1">
              <Search
                className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none transition-colors"
                style={{
                  color: searchTerm ? "#D9C281" : "rgba(217,194,129,0.50)",
                }}
              />
              <input
                ref={inputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar comércios..."
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="w-full pl-12 pr-10 py-3.5 rounded-2xl outline-none text-base font-medium transition-all duration-200"
                style={{
                  background: "rgba(1,28,64,0.80)",
                  border: searchTerm
                    ? "1.5px solid rgba(217,194,129,0.70)"
                    : "1.5px solid rgba(217,194,129,0.25)",
                  color: "#F8F8F2",
                  caretColor: "#D9C281",
                }}
                onFocus={(e) => {
                  e.target.style.border = "1.5px solid rgba(217,194,129,0.70)";
                  e.target.style.boxShadow = "0 0 0 3px rgba(217,194,129,0.08)";
                }}
                onBlur={(e) => {
                  if (!searchTerm) {
                    e.target.style.border =
                      "1.5px solid rgba(217,194,129,0.25)";
                    e.target.style.boxShadow = "none";
                  }
                }}
              />
              {/* Clear button */}
              {searchTerm && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    inputRef.current?.focus();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full transition-colors"
                  style={{ color: "rgba(255,255,255,0.40)" }}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Page body */}
        <div className="flex-1 max-w-7xl w-full mx-auto px-4 pt-2">
          {/* State: empty — clean screen */}
          {!searchTerm.trim() && (
            <div className="flex flex-col items-center justify-center py-32 gap-3 select-none">
              <Search
                className="w-12 h-12 mb-2"
                style={{ color: "rgba(217,194,129,0.15)" }}
              />
              <p
                className="text-base font-medium"
                style={{ color: "rgba(248,248,242,0.40)" }}
              >
                Digite para buscar
              </p>
              <p
                className="text-sm"
                style={{ color: "rgba(248,248,242,0.25)" }}
              >
                Ex: pizza, farmácia, salão...
              </p>
            </div>
          )}

          {/* State: loading (debounce in progress or fetch) */}
          {searchTerm.trim() && (isTyping || loading) && (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <div
                className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
                style={{
                  borderColor: "rgba(217,194,129,0.40)",
                  borderTopColor: "transparent",
                }}
              />
              <p
                className="text-sm"
                style={{ color: "rgba(217,194,129,0.50)" }}
              >
                Buscando...
              </p>
            </div>
          )}

          {/* State: no results */}
          {!isTyping &&
            !loading &&
            searchTerm.trim() &&
            debouncedSearch.trim() &&
            comercios.length === 0 && (
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <p
                  className="text-base font-medium text-center"
                  style={{ color: "rgba(248,248,242,0.50)" }}
                >
                  Nenhum resultado para
                </p>
                <p className="text-lg font-bold" style={{ color: "#D9C281" }}>
                  "{searchTerm}"
                </p>
                <p
                  className="text-sm mt-1"
                  style={{ color: "rgba(248,248,242,0.30)" }}
                >
                  Tente outro termo
                </p>
              </div>
            )}

          {/* Estado: resultados */}
          {!isTyping && !loading && comercios.length > 0 && (
            <>
              <p
                className="text-xs font-medium mb-3 mt-1"
                style={{ color: "rgba(217,194,129,0.60)" }}
              >
                {comercios.length} resultado{comercios.length !== 1 ? "s" : ""}{" "}
                para "{debouncedSearch}"
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 pb-8">
                {comercios.map((comercio) => (
                  <ComercioCard
                    key={comercio.id}
                    comercio={comercio}
                    onClick={() => navigate(`/comercio/${comercio.slug}`)}
                    isFavorito={isFavorito(comercio.id)}
                    onToggleFavorito={() => {
                      if (!isAuthenticated) {
                        setShowLogin(true);
                        return;
                      }
                      toggleFavorito(comercio.id);
                    }}
                    reviews={[]}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modals — no BottomBar on this page */}
      <Suspense fallback={null}>
        {showLogin && (
          <LoginForm
            onClose={() => setShowLogin(false)}
            onSwitchToCadastro={() => {
              setShowLogin(false);
              setShowCadastro(true);
            }}
          />
        )}
        {showCadastro && (
          <CadastroForm
            onClose={() => setShowCadastro(false)}
          />
        )}
      </Suspense>
    </>
  );
}
