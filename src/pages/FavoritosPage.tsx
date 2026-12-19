import { useMemo, useState, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { Heart } from "lucide-react";
import { ComercioCard } from "../components/ComercioCard";
import { BottomBar } from "../components/BottomBar";
import { useFavoritosAuth } from "../hooks/useFavoritosAuth";
import { useAuth } from "../contexts/AuthContext";
import { useComerciosAtivos } from "../hooks/useComercios";

const LoginForm = lazy(() =>
  import("../components/LoginForm").then((m) => ({ default: m.LoginForm })),
);
const CadastroForm = lazy(() =>
  import("../components/CadastroForm").then((m) => ({
    default: m.CadastroForm,
  })),
);

export function FavoritosPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { favoritos, isFavorito, toggleFavorito } = useFavoritosAuth();
  const { data: comerciosAtivos = [], isLoading: loading } =
    useComerciosAtivos();
  const comercios = useMemo(() => {
    if (!isAuthenticated) return [];
    const ids = new Set(favoritos);
    return comerciosAtivos.filter((comercio) => ids.has(comercio.id));
  }, [comerciosAtivos, favoritos, isAuthenticated]);
  const [showLogin, setShowLogin] = useState(false);
  const [showCadastro, setShowCadastro] = useState(false);

  return (
    <>
      <div className="min-h-screen bg-brand-gradient pb-24">
        <div
          className="sticky top-0 z-40 px-4 h-20 flex items-center"
          style={{
            background: "linear-gradient(to bottom, #011C40 90%, transparent)",
          }}
        >
          <h1 className="text-xl font-bold text-content-primary flex items-center gap-2">
            <Heart className="w-5 h-5 text-gold-base" />
            Meus Favoritos
          </h1>
        </div>

        <div className="max-w-7xl mx-auto px-4 pt-2">
          {!isAuthenticated ? (
            <div className="text-center py-20">
              <Heart className="w-16 h-16 text-gold-base/30 mx-auto mb-4" />
              <p className="text-content-primary text-lg font-semibold mb-2">
                Faça login para ver seus favoritos
              </p>
              <p className="text-content-muted text-sm mb-6">
                Salve os comércios que você mais gosta
              </p>
              <button onClick={() => setShowLogin(true)} className="btn-gold">
                Fazer Login
              </button>
            </div>
          ) : loading ? (
            <div className="flex justify-center py-20">
              <div className="w-10 h-10 border-4 border-gold-base border-t-transparent rounded-full animate-spin" />
            </div>
          ) : comercios.length === 0 ? (
            <div className="text-center py-20">
              <Heart className="w-16 h-16 text-gold-base/30 mx-auto mb-4" />
              <p className="text-content-primary text-lg font-semibold mb-2">
                Nenhum favorito ainda
              </p>
              <p className="text-content-muted text-sm mb-6">
                Explore os comércios e marque seus preferidos
              </p>
              <button onClick={() => navigate("/")} className="btn-gold">
                Explorar Comércios
              </button>
            </div>
          ) : (
            <>
              <p className="text-sm text-content-subtitle mb-4">
                {comercios.length} favorito{comercios.length !== 1 ? "s" : ""}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {comercios.map((comercio) => (
                  <ComercioCard
                    key={comercio.id}
                    comercio={comercio}
                    onClick={() => navigate(`/comercio/${comercio.slug}`)}
                    isFavorito={isFavorito(comercio.id)}
                    onToggleFavorito={() => toggleFavorito(comercio.id)}
                    reviews={[]}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <BottomBar />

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
