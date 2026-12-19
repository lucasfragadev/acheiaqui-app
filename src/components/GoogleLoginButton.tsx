import { useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { rememberAuthRedirect } from "../lib/authRedirect";

interface GoogleLoginButtonProps {
  onError?: (message: string) => void;
}

export function GoogleLoginButton({ onError }: GoogleLoginButtonProps) {
  const { loginWithGoogle } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    // On the /login and /cadastro pages the ?redirect applies; in the login and
    // signup windows, it goes back to the page where the person was.
    const isAuthPage =
      location.pathname === "/login" || location.pathname === "/cadastro";
    rememberAuthRedirect(
      searchParams.get("redirect") ??
        (isAuthPage ? null : `${location.pathname}${location.search}`),
    );
    const result = await loginWithGoogle();
    if (!result.success) {
      rememberAuthRedirect(null);
      onError?.(result.error || "Erro ao iniciar login com Google.");
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className="flex w-full items-center justify-center gap-3 rounded-lg border border-gold-subtle bg-content-primary px-4 py-3 font-semibold text-brand-shadow transition-colors hover:bg-content-subtitle disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading ? (
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-brand-shadow border-t-transparent" />
      ) : (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
          <path
            fill="#FFC107"
            d="M43.6 20.5H42V20H24v8h11.3C33.7 32.9 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34.5 6.5 29.5 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z"
          />
          <path
            fill="#FF3D00"
            d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34.5 6.5 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
          />
          <path
            fill="#4CAF50"
            d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.3 35.3 26.8 36 24 36c-5.2 0-9.6-3-11.3-7.4L6 33.8C9.4 39.7 16.2 44 24 44z"
          />
          <path
            fill="#1976D2"
            d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.3 4-4.2 5.3l6.2 5.2C43 35 44 30 44 24c0-1.2-.1-2.4-.4-3.5z"
          />
        </svg>
      )}
      {loading ? "Conectando..." : "Continuar com Google"}
    </button>
  );
}
