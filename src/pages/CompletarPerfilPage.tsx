import { useEffect, useState } from "react";
import { ArrowLeft, AlertCircle, CreditCard, Phone, UserCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import type { PostgrestError } from "@supabase/supabase-js";
import { completeUserProfile } from "../services/perfilService";
import { PageTransition } from "../components/transitions/PageTransition";

function formatPhone(value: string) {
  const numbers = value.replace(/\D/g, "").slice(0, 11);
  if (numbers.length <= 10) {
    return numbers.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3").trim();
  }
  return numbers.replace(/(\d{2})(\d{5})(\d{0,4})/, "($1) $2-$3").trim();
}

function formatCpf(value: string) {
  const numbers = value.replace(/\D/g, "").slice(0, 11);
  return numbers.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/, "$1.$2.$3-$4");
}

export function CompletarPerfilPage() {
  const navigate = useNavigate();
  const { logout, perfilCompleto, refreshUsuario, usuario } = useAuth();
  const [telefone, setTelefone] = useState("");
  const [cpf, setCpf] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (perfilCompleto) {
      navigate("/", { replace: true });
    }
  }, [navigate, perfilCompleto]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    const telefoneDigits = telefone.replace(/\D/g, "");
    const cpfDigits = cpf.replace(/\D/g, "");

    if (!/^[0-9]{10,11}$/.test(telefoneDigits)) {
      setError("Informe um telefone válido com DDD.");
      return;
    }

    setLoading(true);
    try {
      await completeUserProfile({
        telefone: telefoneDigits,
        cpf: cpfDigits || null,
      });
    } catch (error) {
      const rpcError = error as PostgrestError;
      const message = rpcError.message.toLowerCase();
      if (rpcError.code === "23505" && message.includes("cpf")) {
        setError("Este CPF já está vinculado a outra conta.");
      } else if (rpcError.code === "23505") {
        setError("Este telefone já está vinculado a outra conta.");
      } else if (message.includes("invalid cpf")) {
        setError("CPF inválido. Verifique os dígitos.");
      } else if (message.includes("profile is already complete")) {
        await refreshUsuario();
        navigate("/", { replace: true });
        return;
      } else {
        setError("Não foi possível salvar seus dados. Tente novamente.");
      }
      setLoading(false);
      return;
    }

    await refreshUsuario();
    setLoading(false);
    navigate("/", { replace: true });
  };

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
              onClick={() => navigate("/")}
              className="rounded-full p-2 -ml-2 transition-colors hover:bg-brand-shadow/50"
              type="button"
            >
              <ArrowLeft className="h-5 w-5 text-content-primary" />
            </button>
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-content-primary">
                <UserCheck className="h-5 w-5 text-gold-base" />
                Complete seu perfil
              </h1>
              <p className="mt-0.5 text-sm text-content-muted">
                Informe seu telefone para continuar.
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-md px-4">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-gold-subtle bg-brand-shadow/60 p-6"
          >
            <p className="mb-6 text-sm text-content-subtitle">
              {usuario?.nome ? `${usuario.nome.split(" ")[0]}, p` : "P"}ara
              proteger sua conta, precisamos confirmar um telefone com DDD.
            </p>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="completar-telefone"
                  className="mb-2 block text-sm font-medium text-content-primary"
                >
                  Telefone
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gold-base/60" />
                  <input
                    id="completar-telefone"
                    inputMode="numeric"
                    onChange={(event) => setTelefone(formatPhone(event.target.value))}
                    placeholder="(75) 99999-9999"
                    required
                    type="tel"
                    value={telefone}
                    className="w-full rounded-lg border border-gold-subtle bg-brand-base py-3 pl-10 pr-4 text-content-primary outline-none placeholder:text-content-muted focus:border-gold-base focus:ring-2 focus:ring-gold-base/30"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="completar-cpf"
                  className="mb-2 block text-sm font-medium text-content-primary"
                >
                  CPF <span className="text-xs text-content-muted">(opcional)</span>
                </label>
                <div className="relative">
                  <CreditCard className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gold-base/60" />
                  <input
                    id="completar-cpf"
                    inputMode="numeric"
                    maxLength={14}
                    onChange={(event) => setCpf(formatCpf(event.target.value))}
                    placeholder="000.000.000-00"
                    type="text"
                    value={cpf}
                    className="w-full rounded-lg border border-gold-subtle bg-brand-base py-3 pl-10 pr-4 text-content-primary outline-none placeholder:text-content-muted focus:border-gold-base focus:ring-2 focus:ring-gold-base/30"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-status-closed/30 bg-status-closed/10 p-3 text-status-closed">
                <AlertCircle className="h-5 w-5 flex-shrink-0" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            <button
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-gold-gradient px-4 py-3 font-semibold text-brand-shadow transition-all hover:shadow-gold disabled:cursor-not-allowed disabled:opacity-50"
              disabled={loading}
              type="submit"
            >
              {loading ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-brand-shadow border-t-transparent" />
                  Salvando...
                </>
              ) : (
                "Salvar e continuar"
              )}
            </button>

            <button
              className="mt-4 w-full text-sm font-medium text-gold-base transition-colors hover:text-gold-highlight"
              onClick={logout}
              type="button"
            >
              Sair desta conta
            </button>
          </form>
        </div>
      </div>
    </PageTransition>
  );
}
