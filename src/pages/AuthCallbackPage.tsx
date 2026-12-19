import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { readAuthRedirect, rememberAuthRedirect } from "../lib/authRedirect";

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { isAuthenticated, loading, perfilCompleto } = useAuth();
  const [redirect] = useState(readAuthRedirect);

  useEffect(() => {
    if (loading) return;

    rememberAuthRedirect(null);

    if (!isAuthenticated) {
      navigate("/login", { replace: true });
      return;
    }

    navigate(perfilCompleto ? redirect : "/completar-perfil", { replace: true });
  }, [isAuthenticated, loading, navigate, perfilCompleto, redirect]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-base">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-gold-base border-t-transparent" />
    </div>
  );
}
