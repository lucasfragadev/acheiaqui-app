import { useState, useMemo, useCallback, lazy, Suspense } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  SlidersHorizontal,
  UtensilsCrossed,
  Sandwich,
  Pizza,
  Croissant,
  Pill,
  HeartPulse,
  Sparkles,
  Scissors,
  Dumbbell,
  ShoppingCart,
  Laptop,
  Smartphone,
  Shirt,
  Footprints,
  Car,
  Wrench,
  GraduationCap,
  PawPrint,
  Stethoscope,
  Building2,
  Plane,
  Scale,
  BarChart3,
  Home,
  Building,
  HardHat,
  Camera,
  Music,
  Cross,
  Store,
  type LucideIcon,
} from "lucide-react";
import { SearchBar } from "../components/SearchBar";
import { ComercioCard } from "../components/ComercioCard";
import { useFavoritosAuth } from "../hooks/useFavoritosAuth";
import { useComerciosAtivos } from "../hooks/useComercios";
import { comercioCorrespondeABusca } from "../lib/buscaComercio";
import { useDebounce } from "../hooks/useDebounce";
import { useAuth } from "../contexts/AuthContext";
import { filtrarAbertosAgora, isAberto } from "../lib/horarios";
import { PageTransition } from "../components/transitions/PageTransition";
import { BottomBar } from "../components/BottomBar";
import type { Comercio } from "../types/database";

const categoryIcons: Record<string, LucideIcon> = {
  alimentacao: UtensilsCrossed,
  alimentação: UtensilsCrossed,
  restaurante: UtensilsCrossed,
  restaurantes: UtensilsCrossed,
  lanchonete: Sandwich,
  lanches: Sandwich,
  pizza: Pizza,
  pizzaria: Pizza,
  padaria: Croissant,
  padarias: Croissant,
  farmacia: Pill,
  farmácia: Pill,
  farmácias: Pill,
  saude: HeartPulse,
  saúde: HeartPulse,
  beleza: Sparkles,
  salao: Scissors,
  salão: Scissors,
  barbearia: Scissors,
  barbearias: Scissors,
  academia: Dumbbell,
  academias: Dumbbell,
  mercado: ShoppingCart,
  mercados: ShoppingCart,
  supermercado: ShoppingCart,
  informatica: Laptop,
  informática: Laptop,
  eletronicos: Smartphone,
  eletrônicos: Smartphone,
  moda: Shirt,
  roupa: Shirt,
  roupas: Shirt,
  calcados: Footprints,
  calçados: Footprints,
  automoveis: Car,
  automóveis: Car,
  auto: Car,
  oficina: Wrench,
  mecanica: Wrench,
  mecânica: Wrench,
  educacao: GraduationCap,
  educação: GraduationCap,
  escola: GraduationCap,
  pets: PawPrint,
  pet: PawPrint,
  veterinario: Stethoscope,
  veterinário: Stethoscope,
  hotel: Building2,
  hoteis: Building2,
  hotéis: Building2,
  pousada: Building2,
  turismo: Plane,
  juridico: Scale,
  jurídico: Scale,
  advocacia: Scale,
  contabilidade: BarChart3,
  contabil: BarChart3,
  contábil: BarChart3,
  imoveis: Home,
  imóveis: Home,
  imobiliaria: Building,
  imobiliária: Building,
  construcao: HardHat,
  construção: HardHat,
  limpeza: Sparkles,
  lavanderia: Shirt,
  fotografia: Camera,
  musica: Music,
  música: Music,
  igreja: Cross,
  religiao: Cross,
  religião: Cross,
};

function getCategoryIcon(categoria: string): LucideIcon {
  const key = categoria
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  for (const [k, v] of Object.entries(categoryIcons)) {
    const kNorm = k.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (key.includes(kNorm) || kNorm.includes(key)) return v;
  }

  return Store;
}

const ComercioModal = lazy(() =>
  import("../components/ComercioModal").then((module) => ({
    default: module.ComercioModal,
  })),
);

const LoginForm = lazy(() =>
  import("../components/LoginForm").then((module) => ({
    default: module.LoginForm,
  })),
);

export function CategoriaPage() {
  const { nome } = useParams<{ nome: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const { data: comerciosAtivos = [], isLoading: loading } =
    useComerciosAtivos();
  const comercios = useMemo(
    () => comerciosAtivos.filter((comercio) => comercio.categoria === nome),
    [comerciosAtivos, nome],
  );
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const [selectedComercio, setSelectedComercio] = useState<Comercio | null>(
    null,
  );
  const [showFavoritos, setShowFavoritos] = useState(false);
  const [showAbertos, setShowAbertos] = useState(false);
  const [showLogin, setShowLogin] = useState(false);

  const { isFavorito, toggleFavorito } = useFavoritosAuth();

  const handleCardClick = useCallback(
    (comercio: Comercio) => setSelectedComercio(comercio),
    [],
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

  const sessionSeed = useMemo(() => {
    const uuid = crypto.randomUUID();
    return parseInt(uuid.replace(/-/g, "").slice(0, 8), 16) / 0xffffffff;
  }, []);

  const filteredComercios = useMemo(() => {
    let filtered = comercios.filter((comercio) =>
      comercioCorrespondeABusca(comercio, debouncedSearchTerm),
    );

    if (showFavoritos) {
      filtered = filtered.filter((c) => isFavorito(c.id));
    } else if (showAbertos) {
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
    showFavoritos,
    showAbertos,
    isFavorito,
    sessionSeed,
  ]);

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

  const IconComponent = nome ? getCategoryIcon(nome) : Store;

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

            <div className="flex items-center gap-2">
              <IconComponent className="w-5 h-5 text-gold-base" />
              <h1 className="text-xl font-bold text-content-primary">{nome}</h1>
            </div>
          </div>

          <p className="text-sm text-content-muted mt-1 ml-10">
            {filteredComercios.length}{" "}
            {filteredComercios.length === 1 ? "comércio" : "comércios"}
          </p>
        </div>

        <div className="max-w-2xl mx-auto px-4 mb-4">
          <SearchBar
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder={`Buscar em ${nome}...`}
          />
        </div>

        <div className="max-w-2xl mx-auto px-4 mb-4">
          <div className="flex gap-2">
            <button
              onClick={() => {
                setShowFavoritos(false);
                setShowAbertos(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                !showFavoritos && !showAbertos
                  ? "bg-gold-gradient text-brand-shadow"
                  : "bg-brand-shadow/50 text-content-subtitle border border-gold-subtle"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Todos
            </button>

            <button
              onClick={() => {
                if (!isAuthenticated) {
                  setShowLogin(true);
                  return;
                }

                setShowFavoritos(!showFavoritos);
                setShowAbertos(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                showFavoritos
                  ? "bg-gold-gradient text-brand-shadow"
                  : "bg-brand-shadow/50 text-content-subtitle border border-gold-subtle"
              }`}
            >
              Favoritos
            </button>

            <button
              onClick={() => {
                setShowAbertos(!showAbertos);
                setShowFavoritos(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                showAbertos
                  ? "bg-status-open/20 text-status-open border border-status-open/50"
                  : "bg-brand-shadow/50 text-content-subtitle border border-gold-subtle"
              }`}
            >
              Abertos Agora
            </button>
          </div>
        </div>

        <div className="max-w-2xl mx-auto px-4">
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="w-10 h-10 border-4 border-gold-base border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filteredComercios.length === 0 ? (
            <div className="text-center py-20">
              <IconComponent className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-700 mb-2">
                Nenhum comércio encontrado
              </h3>
              <p className="text-content-subtitle">
                Tente ajustar sua busca ou filtros
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">{cardElements}</div>
          )}
        </div>
      </div>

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

        {showLogin && (
          <LoginForm
            onClose={() => setShowLogin(false)}
            onSwitchToCadastro={() => {
              setShowLogin(false);
            }}
          />
        )}
      </Suspense>
    </PageTransition>
  );
}
