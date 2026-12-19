import { Menu } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { cityConfig } from "../config/city";

export function Header() {
  const navigate = useNavigate();
  const { usuario } = useAuth();

  return (
    <header className="sticky top-0 z-40 bg-brand-shadow border-b border-gold-subtle shadow-brand">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <button
            onClick={() => navigate("/menu")}
            className="p-3 hover:bg-brand-base/50 rounded-xl transition-colors duration-200 group"
          >
            <Menu className="w-6 h-6 text-content-subtitle group-hover:text-gold-highlight transition-colors" />
          </button>

          <div className="flex-1 flex justify-center">
            <img
              src="/logos/acheiaqui_logo_desktop.svg"
              alt={cityConfig.appName}
              className="h-12 w-auto"
            />
          </div>

          <div className="flex items-center gap-2">
            {usuario ? (
              <button
                onClick={() => navigate("/perfil")}
                className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-gold-base bg-brand-base text-lg font-semibold text-gold-highlight shadow-gold transition-transform duration-200 active:scale-95"
                aria-label="Abrir perfil"
                title="Abrir perfil"
              >
                {usuario.foto_perfil ? (
                  <img
                    src={usuario.foto_perfil}
                    alt={usuario.nome}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  usuario.nome.charAt(0).toUpperCase()
                )}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate("/login")}
                  className="px-4 py-2 bg-gold-gradient text-brand-shadow hover:shadow-gold rounded-xl transition-all duration-200 font-semibold"
                >
                  Entrar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
