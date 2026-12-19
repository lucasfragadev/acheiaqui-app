import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Grid3X3,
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
import { BottomBar } from "../components/BottomBar";
import { useComerciosAtivos } from "../hooks/useComercios";

// Mapping of categories to Lucide icons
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

export function CategoriasPage() {
  const navigate = useNavigate();
  const { data: comercios = [], isLoading: loading } = useComerciosAtivos();

  // Groups categories with counts
  const categorias = useMemo(() => {
    const map = new Map<string, number>();
    comercios.forEach((c) => {
      const cat = c.categoria?.trim();
      if (cat) map.set(cat, (map.get(cat) || 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([nome, count]) => ({
        nome,
        count,
        IconComponent: getCategoryIcon(nome),
      }));
  }, [comercios]);

  return (
    <>
      <div className="min-h-screen bg-brand-gradient pb-24">
        {/* Header */}
        <div
          className="sticky top-0 z-40 px-4 h-20 flex flex-col justify-center"
          style={{
            background: "linear-gradient(to bottom, #011C40 90%, transparent)",
          }}
        >
          <h1 className="text-xl font-bold text-content-primary flex items-center gap-2">
            <Grid3X3 className="w-5 h-5 text-gold-base" />
            Categorias
          </h1>
          {/* <p className="text-sm text-content-muted mt-0.5">
            Explore por tipo de comércio
          </p> */}
        </div>

        <div className="max-w-2xl mx-auto px-4 pt-2">
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="w-10 h-10 border-4 border-gold-base border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {categorias.map(({ nome, count, IconComponent }) => (
                <button
                  key={nome}
                  onClick={() =>
                    navigate(`/categoria/${encodeURIComponent(nome)}`)
                  }
                  className="flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-95 transition-all duration-200 text-left"
                >
                  <IconComponent className="w-7 h-7 text-gold-base flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-content-primary truncate">
                      {nome}
                    </p>
                    <p className="text-xs text-content-muted mt-0.5">
                      {count} {count === 1 ? "comércio" : "comércios"}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <BottomBar />
    </>
  );
}
