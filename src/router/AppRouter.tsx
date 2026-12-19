import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "../contexts/AuthContext";
import { useAuth } from "../contexts/AuthContext";
import { PwaInstallBanner } from "../components/PwaInstallBanner";
import { CookieBanner } from "../components/CookieBanner";
import { OfflineBanner } from "../components/OfflineBanner";
import { ErrorBoundary } from "../components/ErrorBoundary";

const HomePage = lazy(() =>
  import("../pages/HomePage").then(({ HomePage }) => ({ default: HomePage })),
);
const MeusNegociosPage = lazy(() =>
  import("../pages/MeusNegociosPage").then(({ MeusNegociosPage }) => ({
    default: MeusNegociosPage,
  })),
);
const AdminPage = lazy(() =>
  import("../pages/AdminPage").then(({ AdminPage }) => ({ default: AdminPage })),
);
const ResetarSenha = lazy(() =>
  import("../pages/ResetarSenha").then(({ ResetarSenha }) => ({
    default: ResetarSenha,
  })),
);
const ComercioPage = lazy(() =>
  import("../pages/ComercioPage").then(({ ComercioPage }) => ({
    default: ComercioPage,
  })),
);
const BuscarPage = lazy(() =>
  import("../pages/BuscarPage").then(({ BuscarPage }) => ({
    default: BuscarPage,
  })),
);
const FavoritosPage = lazy(() =>
  import("../pages/FavoritosPage").then(({ FavoritosPage }) => ({
    default: FavoritosPage,
  })),
);
const PerfilPage = lazy(() =>
  import("../pages/PerfilPage").then(({ PerfilPage }) => ({
    default: PerfilPage,
  })),
);
const CategoriasPage = lazy(() =>
  import("../pages/CategoriasPage").then(({ CategoriasPage }) => ({
    default: CategoriasPage,
  })),
);
const CategoriaPage = lazy(() =>
  import("../pages/CategoriaPage").then(({ CategoriaPage }) => ({
    default: CategoriaPage,
  })),
);
const MenuPage = lazy(() =>
  import("../pages/MenuPage").then(({ MenuPage }) => ({ default: MenuPage })),
);
const LoginPage = lazy(() =>
  import("../pages/LoginPage").then(({ LoginPage }) => ({ default: LoginPage })),
);
const CadastroPage = lazy(() =>
  import("../pages/CadastroPage").then(({ CadastroPage }) => ({
    default: CadastroPage,
  })),
);
const AuthCallbackPage = lazy(() =>
  import("../pages/AuthCallbackPage").then(({ AuthCallbackPage }) => ({
    default: AuthCallbackPage,
  })),
);
const CompletarPerfilPage = lazy(() =>
  import("../pages/CompletarPerfilPage").then(({ CompletarPerfilPage }) => ({
    default: CompletarPerfilPage,
  })),
);
const MenuOrderPage = lazy(() =>
  import("../pages/MenuOrderPage").then(({ MenuOrderPage }) => ({
    default: MenuOrderPage,
  })),
);
const OrderTrackingPage = lazy(() =>
  import("../pages/OrderTrackingPage").then(({ OrderTrackingPage }) => ({
    default: OrderTrackingPage,
  })),
);
const MeusPedidosPage = lazy(() =>
  import("../pages/MeusPedidosPage").then(({ MeusPedidosPage }) => ({
    default: MeusPedidosPage,
  })),
);
const AnunciePage = lazy(() => import("../pages/AnunciePage"));
const ComoFuncionaPage = lazy(() => import("../pages/ComoFuncionaPage"));
const TermosDeUso = lazy(() =>
  import("../pages/TermosDeUso").then(({ TermosDeUso }) => ({
    default: TermosDeUso,
  })),
);
const PoliticaDePrivacidade = lazy(() =>
  import("../pages/PoliticaDePrivacidade").then(
    ({ PoliticaDePrivacidade }) => ({
      default: PoliticaDePrivacidade,
    }),
  ),
);

function PageLoader() {
  return (
    <div className="min-h-screen bg-brand-base flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-gold-base border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function renderPage(children: ReactNode) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </ErrorBoundary>
  );
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading)
    return (
      <PageLoader />
    );
  if (!isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function ProfileCompleteRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading, perfilCompleto } = useAuth();
  if (loading)
    return (
      <PageLoader />
    );
  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (!perfilCompleto) return <Navigate to="/completar-perfil" replace />;
  return <>{children}</>;
}

function BusinessOwnerRoute({ children }: { children: ReactNode }) {
  const { isBusinessOwner, loading, perfilCompleto } = useAuth();
  if (loading)
    return (
      <PageLoader />
    );
  if (!perfilCompleto) return <Navigate to="/completar-perfil" replace />;
  if (!isBusinessOwner) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={renderPage(<HomePage />)} />
      <Route path="/resetar-senha" element={renderPage(<ResetarSenha />)} />
      <Route path="/buscar" element={renderPage(<BuscarPage />)} />
      <Route path="/categorias" element={renderPage(<CategoriasPage />)} />
      <Route path="/categoria/:nome" element={renderPage(<CategoriaPage />)} />
      <Route path="/menu" element={renderPage(<MenuPage />)} />
      <Route path="/login" element={renderPage(<LoginPage />)} />
      <Route path="/cadastro" element={renderPage(<CadastroPage />)} />
      <Route path="/auth/callback" element={renderPage(<AuthCallbackPage />)} />
      <Route path="/comercio/:slug" element={renderPage(<ComercioPage />)} />
      <Route path="/cardapio/:slug" element={renderPage(<MenuOrderPage />)} />
      <Route
        path="/pedido/:orderId"
        element={renderPage(<OrderTrackingPage />)}
      />
      <Route path="/anuncie" element={renderPage(<AnunciePage />)} />
      <Route path="/como-funciona" element={renderPage(<ComoFuncionaPage />)} />
      <Route path="/termos-de-uso" element={renderPage(<TermosDeUso />)} />
      <Route
        path="/politica-de-privacidade"
        element={renderPage(<PoliticaDePrivacidade />)}
      />

      {/* Protegidas */}
      <Route
        path="/completar-perfil"
        element={
          <ProtectedRoute>
            {renderPage(<CompletarPerfilPage />)}
          </ProtectedRoute>
        }
      />
      <Route
        path="/favoritos"
        element={
          <ProfileCompleteRoute>
            {renderPage(<FavoritosPage />)}
          </ProfileCompleteRoute>
        }
      />
      <Route
        path="/perfil"
        element={
          <ProfileCompleteRoute>
            {renderPage(<PerfilPage />)}
          </ProfileCompleteRoute>
        }
      />
      <Route
        path="/meus-pedidos"
        element={
          <ProfileCompleteRoute>
            {renderPage(<MeusPedidosPage />)}
          </ProfileCompleteRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            {renderPage(<AdminPage />)}
          </ProtectedRoute>
        }
      />
      <Route
        path="/meus-negocios"
        element={
          <ProtectedRoute>
            <BusinessOwnerRoute>
              {renderPage(<MeusNegociosPage />)}
            </BusinessOwnerRoute>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function AppRouter() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <OfflineBanner />
          <AppRoutes />
          <PwaInstallBanner />
          <CookieBanner />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
