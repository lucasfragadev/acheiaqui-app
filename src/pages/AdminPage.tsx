import { lazy, Suspense, useState } from "react";
import { useAuth } from "../contexts/AuthContext";

const AdminPanel = lazy(() =>
  import("../components/AdminPanel").then(({ AdminPanel }) => ({
    default: AdminPanel,
  })),
);
const AdminDashboard = lazy(() =>
  import("../components/AdminDashboard").then(({ AdminDashboard }) => ({
    default: AdminDashboard,
  })),
);

function AdminLoader() {
  return (
    <div className="min-h-screen bg-brand-shadow flex items-center justify-center">
      <div className="text-content-primary">Carregando painel...</div>
    </div>
  );
}

export function AdminPage() {
  // AuthContext already loads `isAdmin` together with the user (`admins` table)
  const { usuario, isAdmin, loading } = useAuth();
  const [currentView, setCurrentView] = useState<
    "dashboard" | "create-comercio"
  >("dashboard");

  const handleLogout = () => {
    window.location.href = "/";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-shadow flex items-center justify-center">
        <div className="text-content-primary">🔄 Verificando permissões...</div>
      </div>
    );
  }

  if (!usuario) {
    return (
      <div className="min-h-screen bg-brand-shadow flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-brand-base p-8 rounded-lg border border-gold-subtle shadow-brand-lg">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-content-primary mb-2">
              🔐 Acesso Administrativo
            </h1>
            <p className="text-content-subtitle text-sm">
              Faça login com sua conta de administrador
            </p>
          </div>
          <button
            onClick={() => (window.location.href = "/")}
            className="w-full bg-gold-gradient hover:shadow-gold text-brand-shadow font-medium py-3 px-4 rounded-lg transition-all"
          >
            🏠 Ir para Login Principal
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-brand-shadow flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-brand-base p-8 rounded-lg border border-gold-subtle shadow-brand-lg text-center">
          <h1 className="text-2xl font-bold text-status-closed mb-4">
            ❌ Acesso Negado
          </h1>
          <p className="text-content-subtitle mb-6">
            Você não tem permissões de administrador.
            <br />
            <span className="text-sm text-content-muted">Usuário: {usuario.email}</span>
          </p>
          <button
            onClick={handleLogout}
            className="w-full bg-status-closed/20 hover:bg-status-closed/30 text-status-closed font-medium py-3 px-4 rounded-lg transition-colors border border-status-closed/40"
          >
            🚪 Voltar ao App
          </button>
        </div>
      </div>
    );
  }

  if (currentView === "create-comercio") {
    return (
      <Suspense fallback={<AdminLoader />}>
        <AdminPanel onClose={() => setCurrentView("dashboard")} />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-brand-shadow">
      <div className="bg-brand-base border-b border-gold-subtle shadow-brand">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <h1 className="text-xl font-bold text-content-primary">
              🛠️ Painel Administrativo - {usuario.nome}
            </h1>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-status-closed/20 hover:bg-status-closed/30 text-status-closed rounded-lg font-medium transition-colors border border-status-closed/40"
            >
              🚪 Voltar ao App
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Suspense fallback={<AdminLoader />}>
          <AdminDashboard
            onCreateComercio={() => setCurrentView("create-comercio")}
          />
        </Suspense>
      </div>
    </div>
  );
}
