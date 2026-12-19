import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  lazy,
  Suspense,
} from "react";
import { Store, Heart, MapPin, Clock, Search } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { ComercioCard } from "../components/ComercioCard";
import { NearbySection } from "../components/NearbySection";
import { BannerCarousel } from "../components/BannerCarousel";
import { useFavoritosAuth } from "../hooks/useFavoritosAuth";
import { useDebounce } from "../hooks/useDebounce";
import { useAuth } from "../contexts/AuthContext";
import { filtrarAbertosAgora, isAberto } from "../lib/horarios";
import { usePrefetch } from "../hooks/usePrefetch";
import { useBannersAtivos, useModalPublicitario } from "../hooks/useHomeData";
import { useComerciosAtivos } from "../hooks/useComercios";
import { comercioCorrespondeABusca } from "../lib/buscaComercio";
import type { Comercio } from "../types/database";
import { Header } from "../components/Header";
import { HeroSection } from "../components/HeroSection";
import { useCidadeAtual } from "../contexts/CidadeContext";
import { Footer } from "../components/Footer";
import { PageTransition } from "../components/transitions/PageTransition";
import { BottomBar } from "../components/BottomBar";

const ComercioModal = lazy(() =>
  import("../components/ComercioModal").then((module) => ({
    default: module.ComercioModal,
  })),
);

const CadastroForm = lazy(() =>
  import("../components/CadastroForm").then((module) => ({
    default: module.CadastroForm,
  })),
);

const LoginForm = lazy(() =>
  import("../components/LoginForm").then((module) => ({
    default: module.LoginForm,
  })),
);

const ModalBoasVindas = lazy(() =>
  import("../components/ModalBoasVindas").then((module) => ({
    default: module.ModalBoasVindas,
  })),
);

const ModalPublicitario = lazy(() =>
  import("../components/ModalPublicitario").then((module) => ({
    default: module.ModalPublicitario,
  })),
);

export function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { prefetchReviews } = usePrefetch();

  const { data: comercios = [], isLoading: loading } = useComerciosAtivos();
  const { data: banners = [] } = useBannersAtivos();
  const { data: modalPublicitario = null } = useModalPublicitario();
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedComercio, setSelectedComercio] = useState<Comercio | null>(
    null,
  );
  const [showCadastro, setShowCadastro] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [viewMode, setViewMode] = useState<
    "all" | "favorites" | "nearby" | "aberto"
  >("all");

  const { favoritos, isFavorito, toggleFavorito } = useFavoritosAuth();
  // Only the favorites of the chosen city, as in the favorites list
  const totalFavoritosDaCidade = useMemo(() => {
    const ids = new Set(favoritos);
    return comercios.filter((comercio) => ids.has(comercio.id)).length;
  }, [comercios, favoritos]);

  const [showBoasVindas, setShowBoasVindas] = useState(false);
  const [showModalPublicitario, setShowModalPublicitario] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const view = params.get("view")?.toLowerCase().trim();
    const openViewAliases = new Set(["aberto", "aberto agora", "abertos"]);

    if (view && openViewAliases.has(view)) {
      setSelectedCategory("");
      setViewMode("aberto");
    }
  }, [location.search]);

  // The welcome waits for the city, so as not to open on top of its choice
  const { cidade } = useCidadeAtual();
  const cidadeConhecida = Boolean(cidade);

  useEffect(() => {
    if (!cidadeConhecida) return;
    const jaVisitou = localStorage.getItem("acheiaqui_ja_visitou");

    if (!jaVisitou) {
      const timer = setTimeout(() => setShowBoasVindas(true), 2000);
      return () => clearTimeout(timer);
    }
  }, [cidadeConhecida]);

  useEffect(() => {
    if (isAuthenticated && modalPublicitario) {
      const hoje = new Date().toDateString();
      const ultimaVez = localStorage.getItem(
        `modal_pub_${modalPublicitario.id}`,
      );

      if (ultimaVez !== hoje) {
        const timer = setTimeout(() => setShowModalPublicitario(true), 1000);
        return () => clearTimeout(timer);
      }
    }
  }, [isAuthenticated, modalPublicitario]);

  const categories = useMemo(() => {
    const uniqueCategories = new Set(comercios.map((c) => c.categoria));
    return Array.from(uniqueCategories).sort();
  }, [comercios]);

  const sessionSeed = useMemo(() => {
    const uuid = crypto.randomUUID();
    return parseInt(uuid.replace(/-/g, "").slice(0, 8), 16) / 0xffffffff;
  }, []);

  const filteredComercios = useMemo(() => {
    let filtered = comercios.filter((comercio) => {
      const matchesSearch = comercioCorrespondeABusca(
        comercio,
        debouncedSearchTerm,
      );

      const matchesCategory =
        selectedCategory === "" || comercio.categoria === selectedCategory;

      return matchesSearch && matchesCategory;
    });

    if (viewMode === "favorites") {
      filtered = filtered.filter((c) => isFavorito(c.id));
    } else if (viewMode === "aberto") {
      filtered = filtrarAbertosAgora(filtered);
    }

    const tipoOrder: Record<string, number> = {
      premium: 0,
      geral: 1,
      categoria: 2,
    };

    const sessionShuffle = (arr: Comercio[]) => {
      const indexed = arr.map((item, index) => ({
        item,
        sort: Math.sin(sessionSeed * (index + 1) * 9301 + 49297) * 10000,
      }));

      return indexed.sort((a, b) => a.sort - b.sort).map((x) => x.item);
    };

    const pagos = filtered.filter(
      (c) =>
        c.destaque &&
        c.tipo_destaque &&
        tipoOrder[c.tipo_destaque] !== undefined,
    );

    const organicos = filtered.filter(
      (c) => !c.destaque || tipoOrder[c.tipo_destaque as string] === undefined,
    );

    const pagosOrdenados = sessionShuffle(pagos).sort((a, b) => {
      const orderA = tipoOrder[a.tipo_destaque as string] ?? 99;
      const orderB = tipoOrder[b.tipo_destaque as string] ?? 99;
      return orderA - orderB;
    });

    const organicosOrdenados = sessionShuffle(organicos).sort((a, b) => {
      const aAberto = isAberto(a.horario);
      const bAberto = isAberto(b.horario);

      if (aAberto && !bAberto) return -1;
      if (!aAberto && bAberto) return 1;
      if (b.rating_media !== a.rating_media)
        return b.rating_media - a.rating_media;

      return 0;
    });

    return [
      ...pagosOrdenados.filter((c) => isAberto(c.horario)),
      ...organicosOrdenados.filter((c) => isAberto(c.horario)),
      ...pagosOrdenados.filter((c) => !isAberto(c.horario)),
      ...organicosOrdenados.filter((c) => !isAberto(c.horario)),
    ];
  }, [
    comercios,
    debouncedSearchTerm,
    selectedCategory,
    viewMode,
    isFavorito,
    sessionSeed,
  ]);

  useEffect(() => {
    filteredComercios.slice(0, 4).forEach((comercio) => {
      prefetchReviews(comercio.id);
    });
  }, [filteredComercios, prefetchReviews]);

  const handleFavoritosClick = useCallback(() => {
    if (!isAuthenticated) {
      setShowLogin(true);
      return;
    }

    setViewMode("favorites");
  }, [isAuthenticated]);

  const handleCardClick = useCallback(
    (comercio: Comercio) => {
      prefetchReviews(comercio.id);
      setSelectedComercio(comercio);
    },
    [prefetchReviews],
  );

  const handleToggleFavorito = useCallback(
    (comercioId: string) => {
      if (!isAuthenticated) {
        setShowLogin(true);
        return;
      }

      toggleFavorito(comercioId);
    },
    [isAuthenticated, toggleFavorito],
  );

  const handleModalToggleFavorito = useCallback(
    (comercioId: string) => {
      if (!isAuthenticated) {
        setShowLogin(true);
        return;
      }

      toggleFavorito(comercioId);
    },
    [isAuthenticated, toggleFavorito],
  );

  const cardElements = useMemo(() => {
    return filteredComercios.map((comercio) => (
      <ComercioCard
        key={comercio.id}
        comercio={comercio}
        onClick={() => handleCardClick(comercio)}
        isFavorito={isFavorito(comercio.id)}
        onToggleFavorito={() => handleToggleFavorito(comercio.id)}
        reviews={[]}
      />
    ));
  }, [filteredComercios, handleCardClick, handleToggleFavorito, isFavorito]);

  const handleCloseBoasVindas = () => {
    setShowBoasVindas(false);
    localStorage.setItem("acheiaqui_ja_visitou", "true");
  };

  const handleCloseModalPublicitario = () => {
    setShowModalPublicitario(false);

    if (modalPublicitario) {
      localStorage.setItem(
        `modal_pub_${modalPublicitario.id}`,
        new Date().toDateString(),
      );
    }
  };

  return (
    <>
      <PageTransition>
        <div className="home-page min-h-screen bg-brand-gradient pb-20">
          <Header />
          <HeroSection />

          <div className="home-banner-shell max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
            <BannerCarousel banners={banners} />
          </div>

          <div className="home-search-shell max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
            <div className="max-w-2xl mx-auto">
              <button
                onClick={() => navigate("/buscar")}
                className="w-full flex items-center gap-3 pl-4 pr-4 py-4 rounded-2xl text-left transition-all duration-200 active:scale-[0.98] lg:hidden"
                style={{
                  background: "rgba(1,28,64,0.80)",
                  border: "1.5px solid rgba(217,194,129,0.25)",
                }}
              >
                <Search
                  className="w-5 h-5 flex-shrink-0"
                  style={{ color: "rgba(217,194,129,0.50)" }}
                />
                <span
                  style={{ color: "rgba(168,155,122,0.80)" }}
                  className="text-base"
                >
                  Buscar comércios...
                </span>
              </button>
              <div
                className="hidden lg:flex w-full items-center gap-3 pl-4 pr-4 py-4 rounded-2xl"
                style={{
                  background: "rgba(1,28,64,0.80)",
                  border: "1.5px solid rgba(217,194,129,0.25)",
                }}
              >
                <Search
                  className="w-5 h-5 flex-shrink-0"
                  style={{ color: "rgba(217,194,129,0.50)" }}
                />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Buscar comércios..."
                  aria-label="Buscar comércios"
                  className="w-full bg-transparent text-base text-content-primary outline-none placeholder:text-content-muted"
                />
              </div>
            </div>
          </div>

          <div className="home-filter-shell max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="home-filter-list flex gap-2 mb-4 overflow-x-auto pb-2 scrollbar-hide">
              <button
                onClick={() => {
                  setViewMode("all");
                  setSelectedCategory("");
                }}
                className={`px-4 py-2 rounded-lg font-medium transition-colors flex-shrink-0 ${
                  viewMode === "all" && selectedCategory === ""
                    ? "bg-gold-gradient text-brand-shadow shadow-gold"
                    : "bg-brand-shadow/50 text-content-subtitle hover:bg-brand-shadow border border-gold-subtle hover:border-gold-strong"
                }`}
              >
                Todos
              </button>

              <button
                onClick={() => setViewMode("aberto")}
                className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 flex-shrink-0 ${
                  viewMode === "aberto"
                    ? "bg-status-open/20 text-status-open border border-status-open/50"
                    : "bg-brand-shadow/50 text-content-subtitle hover:bg-brand-shadow border border-gold-subtle hover:border-gold-strong"
                }`}
              >
                <Clock className="w-4 h-4" />
                Aberto Agora
              </button>

              <button
                onClick={handleFavoritosClick}
                className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 flex-shrink-0 ${
                  viewMode === "favorites"
                    ? "bg-gold-gradient text-brand-shadow shadow-gold"
                    : "bg-brand-shadow/50 text-content-subtitle hover:bg-brand-shadow border border-gold-subtle hover:border-gold-strong"
                }`}
              >
                <Heart className="w-4 h-4" />
                Favoritos
                {isAuthenticated && totalFavoritosDaCidade > 0 && (
                  <span className="bg-gold-base text-brand-shadow text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {totalFavoritosDaCidade}
                  </span>
                )}
              </button>

              <button
                onClick={() => setViewMode("nearby")}
                className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 flex-shrink-0 ${
                  viewMode === "nearby"
                    ? "bg-gold-gradient text-brand-shadow shadow-gold"
                    : "bg-brand-shadow/50 text-content-subtitle hover:bg-brand-shadow border border-gold-subtle hover:border-gold-strong"
                }`}
              >
                <MapPin className="w-4 h-4" />
                Próximos
              </button>

              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => {
                    setViewMode("all");
                    setSelectedCategory(
                      selectedCategory === category ? "" : category,
                    );
                  }}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors flex-shrink-0 ${
                    selectedCategory === category
                      ? "bg-gold-base text-brand-shadow"
                      : "bg-brand-shadow/50 text-content-subtitle hover:bg-brand-shadow border border-gold-subtle hover:border-gold-strong"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          <div className="home-results-shell max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <div className="w-12 h-12 border-4 border-gold-base border-t-transparent rounded-full animate-spin" />
              </div>
            ) : viewMode === "nearby" ? (
              <NearbySection
                comercios={comercios}
                onSelectComercio={setSelectedComercio}
              />
            ) : filteredComercios.length === 0 ? (
              <div className="text-center py-20">
                <Store className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-700 mb-2">
                  {viewMode === "favorites"
                    ? "Nenhum favorito ainda"
                    : "Nenhum comércio encontrado"}
                </h3>
                <p className="text-content-subtitle">
                  {viewMode === "favorites"
                    ? isAuthenticated
                      ? "Marque comércios como favorito para vê-los aqui"
                      : "Faça login para salvar seus favoritos"
                    : selectedCategory
                      ? "Tente ajustar sua busca ou filtros"
                      : cidade
                        ? `Ainda não há comércios em ${cidade.nome}. Em breve!`
                        : "Em breve, comércios da sua cidade aqui."}
                </p>
                {viewMode === "favorites" && !isAuthenticated && (
                  <button
                    onClick={() => setShowLogin(true)}
                    className="mt-4 btn-gold"
                  >
                    Fazer Login
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="mb-4 text-sm text-content-subtitle">
                  {filteredComercios.length}{" "}
                  {filteredComercios.length === 1 ? "comércio" : "comércios"}{" "}
                  {viewMode === "favorites"
                    ? "nos favoritos"
                    : selectedCategory
                      ? filteredComercios.length === 1
                        ? "encontrado"
                        : "encontrados"
                      : filteredComercios.length === 1
                        ? "disponível"
                        : "disponíveis"}
                </div>
                <div className="home-results-grid grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {cardElements}
                </div>
              </>
            )}
          </div>

          <Footer />
        </div>
      </PageTransition>

      <BottomBar />

      <Suspense fallback={null}>
        {selectedComercio && (
          <ComercioModal
            comercio={selectedComercio}
            onClose={() => setSelectedComercio(null)}
            isFavorito={isFavorito(selectedComercio.id)}
            onToggleFavorito={() =>
              handleModalToggleFavorito(selectedComercio.id)
            }
            onLoginRequired={() => setShowLogin(true)}
          />
        )}

        {showCadastro && (
          <CadastroForm
            onClose={() => setShowCadastro(false)}
          />
        )}

        {showLogin && (
          <LoginForm
            onClose={() => setShowLogin(false)}
            onSwitchToCadastro={() => {
              setShowLogin(false);
              setShowCadastro(true);
            }}
          />
        )}

        {showModalPublicitario && modalPublicitario && (
          <ModalPublicitario
            modal={modalPublicitario}
            isOpen={showModalPublicitario}
            onClose={handleCloseModalPublicitario}
          />
        )}

        {showBoasVindas && (
          <ModalBoasVindas
            isOpen={showBoasVindas}
            onClose={handleCloseBoasVindas}
          />
        )}
      </Suspense>
    </>
  );
}
