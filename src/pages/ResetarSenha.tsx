import { useState, useEffect } from "react";
import { Lock, Eye, EyeOff, CheckCircle, AlertCircle } from "lucide-react";
import { supabase } from "../lib/supabase";

export function ResetarSenha() {
  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [showSenha, setShowSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sucesso, setSucesso] = useState(false);
  const [sessaoValida, setSessaoValida] = useState(false);

  useEffect(() => {
    supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setSessaoValida(true);
      }
    });
  }, []);

  const handleResetar = async () => {
    if (senha.length < 6) {
      setError("Senha deve ter pelo menos 6 caracteres");
      return;
    }
    if (!/(?=.*[A-Z])/.test(senha)) {
      setError("Inclua pelo menos uma letra maiúscula");
      return;
    }
    if (!/(?=.*\d)/.test(senha)) {
      setError("Inclua pelo menos um número");
      return;
    }
    if (senha !== confirmarSenha) {
      setError("Senhas não coincidem");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) {
      setError("Erro ao redefinir senha. O link pode ter expirado.");
    } else {
      setSucesso(true);
      setTimeout(() => {
        window.location.href = "/";
      }, 3000);
    }
    setLoading(false);
  };

  if (sucesso) {
    return (
      <div className="min-h-screen bg-brand-base flex items-center justify-center p-6">
        <div className="bg-brand-shadow/60 backdrop-blur-sm rounded-2xl p-8 max-w-md w-full text-center border border-gold-subtle shadow-brand-lg">
          <CheckCircle className="w-16 h-16 text-status-open mx-auto mb-4" />
          <h2 className="text-xl font-bold text-content-primary mb-2">
            Senha redefinida! 🎉
          </h2>
          <p className="text-content-subtitle text-sm">
            Redirecionando para o início...
          </p>
        </div>
      </div>
    );
  }

  if (!sessaoValida) {
    return (
      <div className="min-h-screen bg-brand-base flex items-center justify-center p-6">
        <div className="bg-brand-shadow/60 backdrop-blur-sm rounded-2xl p-8 max-w-md w-full text-center border border-gold-subtle shadow-brand-lg">
          <div className="w-8 h-8 border-4 border-gold-base border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-content-subtitle">Validando link...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-base flex items-center justify-center p-6">
      <div className="bg-brand-shadow/60 backdrop-blur-sm rounded-2xl p-8 max-w-md w-full border border-gold-subtle shadow-brand-lg">
        <h2 className="text-xl font-bold text-content-primary mb-2">Nova senha</h2>
        <p className="text-content-subtitle text-sm mb-6">
          Escolha uma senha forte para sua conta.
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-content-primary mb-2">
              Nova senha
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
              <input
                type={showSenha ? "text" : "password"}
                value={senha}
                onChange={(e) => {
                  setSenha(e.target.value);
                  setError("");
                }}
                className="w-full pl-10 pr-12 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary placeholder:text-content-muted"
                placeholder="Nova senha"
              />
              <button
                type="button"
                onClick={() => setShowSenha(!showSenha)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-content-muted hover:text-content-subtitle"
              >
                {showSenha ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-content-primary mb-2">
              Confirmar senha
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
              <input
                type="password"
                value={confirmarSenha}
                onChange={(e) => {
                  setConfirmarSenha(e.target.value);
                  setError("");
                }}
                className="w-full pl-10 pr-4 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary placeholder:text-content-muted"
                placeholder="Confirme a nova senha"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-status-closed/10 border border-status-closed/30 rounded-lg text-status-closed">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span className="text-sm">{error}</span>
            </div>
          )}

          <button
            onClick={handleResetar}
            disabled={loading}
            className="w-full py-3 bg-gold-gradient text-brand-shadow rounded-lg font-medium hover:shadow-gold disabled:opacity-50 transition-all"
          >
            {loading ? "Salvando..." : "Salvar nova senha"}
          </button>
        </div>
      </div>
    </div>
  );
}