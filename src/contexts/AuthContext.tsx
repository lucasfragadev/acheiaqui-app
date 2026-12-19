import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  ReactNode,
} from "react";
import { queryClient } from "../lib/queryClient";
import { clearStoredCarts } from "../lib/menuCart";
import { clearStoredOrderLinks } from "../lib/orderUtils";
import type { UserBusiness } from "../types/database";
import { CAPTCHA_ERROR_MESSAGE, isCaptchaError } from "../lib/captcha";

async function getSupabaseClient() {
  const { supabase } = await import("../lib/supabase");
  return supabase;
}

interface Usuario {
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  foto_perfil: string | null;
  perfil_completo: boolean;
  created_at: string;
  businesses?: UserBusiness[];
  isAdmin?: boolean;
}

interface AuthContextType {
  usuario: Usuario | null;
  loading: boolean;
  login: (
    email: string,
    senha: string,
    captchaToken?: string,
  ) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  isBusinessOwner: boolean;
  isAdmin: boolean;
  perfilCompleto: boolean;
  refreshUsuario: () => Promise<void>;
  refreshUserBusinesses: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);

  const carregarUsuario = useCallback(async (id: string) => {
    try {
      const supabase = await getSupabaseClient();

      const [userResult, businessResult, adminResult] = await Promise.all([
        supabase
          .from("usuarios")
          .select(
            "id, nome, email, telefone, foto_perfil, perfil_completo, created_at",
          )
          .eq("id", id)
          .eq("ativo", true)
          .single(),
        supabase.rpc("get_user_businesses", { user_id_param: id }),
        supabase
          .from("admins")
          .select("id")
          .eq("user_id", id)
          .eq("ativo", true)
          .maybeSingle(),
      ]);

      if (userResult.error || !userResult.data) {
        setUsuario(null);
        return;
      }

      setUsuario({
        ...userResult.data,
        businesses: !businessResult.error ? (businessResult.data ?? []) : [],
        isAdmin: !adminResult.error && !!adminResult.data,
      });
    } catch {
      setUsuario(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | undefined;

    getSupabaseClient().then((supabase) => {
      if (!active) return;

      // Restores the existing session
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (!active) return;

        if (session) carregarUsuario(session.user.id);
        else setLoading(false);
      });

      // Listens for session changes (login, logout, expiry)
      const {
        data: { subscription: authSubscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (session) carregarUsuario(session.user.id);
        else {
          // Only clears when a session ends; with no session when opening the app
          // there is no user data in the cache, and clearing would redo the public queries.
          if (event === "SIGNED_OUT") queryClient.clear();
          setUsuario(null);
          setLoading(false);
        }
      });

      subscription = authSubscription;
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [carregarUsuario]);

  // Use useCallback to avoid recreating the function
  const refreshUserBusinesses = useCallback(async () => {
    const usuarioId = usuario?.id;
    if (!usuarioId) return;

    try {
      const supabase = await getSupabaseClient();
      const { data: businessData, error } = await supabase.rpc(
        "get_user_businesses",
        { user_id_param: usuarioId },
      );

      if (!error) {
        setUsuario((prev) =>
          prev
            ? {
                ...prev,
                businesses: businessData || [],
              }
            : null,
        );
      }
    } catch {
      // Error handled silently
    }
  }, [usuario?.id]); // Depends only on the user ID

  const refreshUsuario = useCallback(async () => {
    const supabase = await getSupabaseClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    await carregarUsuario(session.user.id);
  }, [carregarUsuario]);

  const login = useCallback(async (
    email: string,
    senha: string,
    captchaToken?: string,
  ): Promise<{ success: boolean; error?: string }> => {
    setLoading(true);
    const supabase = await getSupabaseClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.toLowerCase().trim(),
      password: senha,
      options: { captchaToken },
    });

    if (error) {
      setLoading(false);
      if (isCaptchaError(error)) {
        return { success: false, error: CAPTCHA_ERROR_MESSAGE };
      }
      const errorMessage = error.message.toLowerCase();
      if (
        errorMessage.includes("email not confirmed") ||
        errorMessage.includes("email_not_confirmed") ||
        errorMessage.includes("not confirmed")
      ) {
        return {
          success: false,
          error:
            "E-mail ainda não confirmado. Reenvie o link de confirmação para ativar sua conta.",
        };
      }
      if (error.message.includes("Invalid login credentials")) {
        return { success: false, error: "E-mail ou senha incorretos." };
      }
      return { success: false, error: "Erro ao fazer login. Tente novamente." };
    }

    // onAuthStateChange takes care of setting the user
    return { success: true };
  }, []);

  const loginWithGoogle = useCallback(async (): Promise<{
    success: boolean;
    error?: string;
  }> => {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });

    if (error) {
      return {
        success: false,
        error: "Erro ao iniciar login com Google. Tente novamente.",
      };
    }

    return { success: true };
  }, []);

  const logout = useCallback(async () => {
    const supabase = await getSupabaseClient();
    clearStoredOrderLinks();
    clearStoredCarts();
    queryClient.clear();
    await supabase.auth.signOut();
    // onAuthStateChange takes care of clearing the state
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({
      usuario,
      loading,
      login,
      loginWithGoogle,
      logout,
      isAuthenticated: !!usuario,
      isBusinessOwner: !!(usuario?.businesses && usuario.businesses.length > 0),
      isAdmin: !!usuario?.isAdmin,
      perfilCompleto: usuario?.perfil_completo ?? true,
      refreshUsuario,
      refreshUserBusinesses,
    }),
    [
      usuario,
      loading,
      login,
      loginWithGoogle,
      logout,
      refreshUsuario,
      refreshUserBusinesses,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth deve ser usado dentro de um AuthProvider");
  }
  return context;
}
