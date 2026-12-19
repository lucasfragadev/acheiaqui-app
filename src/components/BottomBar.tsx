import { Home, Search, Grid3X3, Heart, ReceiptText } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

const tabs = [
  { label: "Início", icon: Home, path: "/" },
  { label: "Buscar", icon: Search, path: "/buscar" },
  { label: "Categorias", icon: Grid3X3, path: "/categorias" },
  { label: "Pedidos", icon: ReceiptText, path: "/meus-pedidos" },
  { label: "Favoritos", icon: Heart, path: "/favoritos" },
];

// Routes where the bottom bar does NOT appear
const HIDDEN_ROUTES = ["/buscar", "/comercio", "/admin", "/cardapio", "/pedido"];

export function BottomBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;

  // Hidden on /buscar and detail routes
  const isHidden = HIDDEN_ROUTES.some(
    (route) => currentPath === route || currentPath.startsWith(route + "/"),
  );

  if (isHidden) return null;

  return (
    <nav
      className="app-bottom-bar fixed bottom-0 left-0 right-0 z-50 transition-transform duration-300"
      style={{
        background: "linear-gradient(to top, #011C40 85%, #01377C)",
        borderTop: "1px solid rgba(217,194,129,0.20)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentPath === tab.path;

          return (
            <button
              key={tab.label}
              onClick={() => navigate(tab.path)}
              className="relative flex flex-col items-center justify-center gap-1 flex-1 h-full transition-all duration-200 active:scale-95"
            >
              <Icon
                size={22}
                style={{
                  color: isActive ? "#D9C281" : "rgba(255,255,255,0.40)",
                }}
              />
              <span
                className="text-[10px] font-medium"
                style={{
                  color: isActive ? "#D9C281" : "rgba(255,255,255,0.40)",
                }}
              >
                {tab.label}
              </span>
              {isActive && (
                <span
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-[2px] rounded-full"
                  style={{ background: "#D9C281" }}
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
