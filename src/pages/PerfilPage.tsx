import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Phone,
  CreditCard,
  MapPin,
  Briefcase,
  Calendar,
  Camera,
  Save,
  Edit3,
  Bell,
  Gift,
  LogOut,
  Building2,
  ReceiptText,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { getPerfil, updatePerfil } from "../services/perfilService";
import { useAuth } from "../contexts/AuthContext";
import { getValidationMessage, profileFormSchema } from "../lib/validation";
import { PageTransition } from "../components/transitions/PageTransition";
import { BottomBar } from "../components/BottomBar";

const LoginForm = lazy(() =>
  import("../components/LoginForm").then((m) => ({ default: m.LoginForm })),
);
const CadastroForm = lazy(() =>
  import("../components/CadastroForm").then((m) => ({
    default: m.CadastroForm,
  })),
);

interface Usuario {
  id: string;
  nome: string;
  email: string;
  cpf?: string | null;
  telefone?: string | null;
  data_nascimento?: string | null;
  genero?: string | null;
  endereco?: string | null;
  bairro?: string | null;
  cep?: string | null;
  profissao?: string | null;
  bio?: string | null;
  foto_perfil?: string | null;
  preferencias_notificacao?: boolean;
  aceita_promocoes?: boolean;
  created_at: string;
}

export function PerfilPage() {
  const navigate = useNavigate();
  const { usuario, isAuthenticated, isBusinessOwner, logout } = useAuth();
  const [perfilUsuario, setPerfilUsuario] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showLogin, setShowLogin] = useState(false);
  const [showCadastro, setShowCadastro] = useState(false);

  const [formData, setFormData] = useState({
    data_nascimento: "",
    genero: "",
    endereco: "",
    bairro: "",
    cep: "",
    profissao: "",
    bio: "",
    preferencias_notificacao: true,
    aceita_promocoes: true,
  });

  const fetchUsuario = useCallback(async () => {
    const usuarioId = usuario?.id;
    if (!usuarioId) return;
    try {
      setLoading(true);
      const data = await getPerfil(usuarioId);

      setPerfilUsuario(data);
      setFormData({
        data_nascimento: data.data_nascimento || "",
        genero: data.genero || "",
        endereco: data.endereco || "",
        bairro: data.bairro || "",
        cep: data.cep || "",
        profissao: data.profissao || "",
        bio: data.bio || "",
        preferencias_notificacao: data.preferencias_notificacao ?? true,
        aceita_promocoes: data.aceita_promocoes ?? true,
      });
    } catch {
      setError("Erro ao carregar perfil");
    } finally {
      setLoading(false);
    }
  }, [usuario?.id]);

  useEffect(() => {
    if (isAuthenticated && usuario?.id) {
      fetchUsuario();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, usuario?.id, fetchUsuario]);

  const formatCEP = (value: string) => {
    const numbers = value.replace(/\D/g, "");
    return numbers.replace(/(\d{5})(\d{3})/, "$1-$2");
  };

  const formatCPF = (cpf: string | null | undefined): string => {
    if (!cpf) return "Não informado";
    const numbers = cpf.replace(/\D/g, "");
    if (numbers.length !== 11) return cpf;
    return numbers.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  };

  const formatTelefone = (telefone: string | null | undefined): string => {
    if (!telefone) return "Não informado";
    const numbers = telefone.replace(/\D/g, "");
    if (numbers.length === 11) {
      return numbers.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
    } else if (numbers.length === 10) {
      return numbers.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
    }
    return telefone;
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    let formattedValue = value;
    if (field === "cep" && typeof value === "string") {
      formattedValue = formatCEP(value);
    }
    setFormData((prev) => ({
      ...prev,
      [field]: formattedValue,
    }));
  };

  const handleSave = async () => {
    if (!usuario) return;
    const parsedProfile = profileFormSchema.safeParse(formData);
    if (!parsedProfile.success) {
      setError(getValidationMessage(parsedProfile.error));
      return;
    }
    const profileInput = parsedProfile.data;

    try {
      setSaving(true);
      setError("");

      await updatePerfil(usuario.id, {
        data_nascimento: profileInput.data_nascimento,
        genero: profileInput.genero,
        endereco: profileInput.endereco,
        bairro: profileInput.bairro,
        cep: profileInput.cep,
        profissao: profileInput.profissao,
        bio: profileInput.bio,
        preferencias_notificacao: profileInput.preferencias_notificacao,
        aceita_promocoes: profileInput.aceita_promocoes,
      });

      setSuccess("Perfil atualizado com sucesso!");
      setEditing(false);
      fetchUsuario();
      setTimeout(() => setSuccess(""), 3000);
    } catch {
      setError("Erro ao salvar perfil");
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <PageTransition>
        <div className="min-h-screen bg-brand-gradient pb-20">
          <div
            className="sticky top-0 z-40 px-4 h-20 flex items-center"
            style={{
              background:
                "linear-gradient(to bottom, #011C40 90%, transparent)",
            }}
          >
            <h1 className="text-xl font-bold text-content-primary flex items-center gap-2">
              <User className="w-5 h-5 text-gold-base" />
              Meu Perfil
            </h1>
          </div>

          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center"
              style={{
                background: "rgba(217,194,129,0.10)",
                border: "1px solid rgba(217,194,129,0.20)",
              }}
            >
              <User className="w-10 h-10 text-gold-base/40" />
            </div>
            <p className="text-content-primary text-lg font-semibold text-center">
              Faça login para ver seu perfil
            </p>
            <p className="text-content-muted text-sm text-center">
              Acesse suas informações, favoritos e preferências
            </p>
            <button onClick={() => setShowLogin(true)} className="btn-gold">
              Fazer Login
            </button>
          </div>
        </div>
        <BottomBar />

        <Suspense fallback={null}>
          {showLogin && (
            <LoginForm
              onClose={() => setShowLogin(false)}
              onSwitchToCadastro={() => {
                setShowLogin(false);
                setShowCadastro(true);
              }}
            />
          )}
          {showCadastro && (
            <CadastroForm
              onClose={() => setShowCadastro(false)}
            />
          )}
        </Suspense>
      </PageTransition>
    );
  }

  if (loading) {
    return (
      <PageTransition>
        <div className="min-h-screen bg-brand-gradient pb-20">
          <div
            className="sticky top-0 z-40 px-4 h-20 flex items-center"
            style={{
              background:
                "linear-gradient(to bottom, #011C40 90%, transparent)",
            }}
          >
            <h1 className="text-xl font-bold text-content-primary flex items-center gap-2">
              <User className="w-5 h-5 text-gold-base" />
              Meu Perfil
            </h1>
          </div>
          <div className="flex justify-center py-20">
            <div className="w-10 h-10 border-4 border-gold-base border-t-transparent rounded-full animate-spin" />
          </div>
        </div>
        <BottomBar />
      </PageTransition>
    );
  }

  if (!perfilUsuario) {
    return (
      <PageTransition>
        <div className="min-h-screen bg-brand-gradient pb-20">
          <div className="flex justify-center py-20">
            <p className="text-content-subtitle">Usuário não encontrado</p>
          </div>
        </div>
        <BottomBar />
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="min-h-screen bg-brand-gradient pb-20">
        <div
          className="sticky top-0 z-40 px-4 h-20 flex items-center justify-between"
          style={{
            background: "linear-gradient(to bottom, #011C40 90%, transparent)",
          }}
        >
          <h1 className="text-xl font-bold text-content-primary flex items-center gap-2">
            <User className="w-5 h-5 text-gold-base" />
            Meu Perfil
          </h1>
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="flex items-center gap-2 px-3 py-2 text-gold-base hover:bg-gold-base/10 rounded-lg transition-colors text-sm font-medium"
            >
              <Edit3 className="w-4 h-4" />
              Editar
            </button>
          )}
        </div>

        <div className="max-w-2xl mx-auto px-4 pt-2">
          {error && (
            <div className="mb-4 p-3 bg-status-closed/10 border border-status-closed/30 rounded-lg text-status-closed text-sm">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 bg-status-open/10 border border-status-open/30 rounded-lg text-status-open text-sm">
              {success}
            </div>
          )}

          <div className="text-center mb-6">
            <div className="relative inline-block">
              <div className="w-24 h-24 bg-gold-gradient rounded-full flex items-center justify-center text-brand-shadow text-2xl font-bold overflow-hidden">
                {perfilUsuario.foto_perfil ? (
                  <img
                    src={perfilUsuario.foto_perfil}
                    alt="Perfil"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  perfilUsuario.nome.charAt(0).toUpperCase()
                )}
              </div>
              {editing && (
                <button className="absolute bottom-0 right-0 w-8 h-8 bg-gold-base text-brand-shadow rounded-full flex items-center justify-center hover:bg-gold-deep transition-colors">
                  <Camera className="w-4 h-4" />
                </button>
              )}
            </div>
            <h3 className="mt-3 text-xl font-semibold text-content-primary">
              {perfilUsuario.nome}
            </h3>
            <p className="text-content-subtitle">{perfilUsuario.email}</p>
          </div>

          <div className="mb-6">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-3 p-3 bg-brand-shadow/50 rounded-lg border border-gold-subtle/30">
                <CreditCard className="w-5 h-5 text-gold-base" />
                <div>
                  <p className="text-sm text-content-muted">CPF</p>
                  <p className="font-medium text-content-primary text-sm">
                    {formatCPF(perfilUsuario.cpf)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 bg-brand-shadow/50 rounded-lg border border-gold-subtle/30">
                <Phone className="w-5 h-5 text-status-open" />
                <div>
                  <p className="text-sm text-content-muted">Telefone</p>
                  <p className="font-medium text-content-primary text-sm">
                    {formatTelefone(perfilUsuario.telefone)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-content-primary mb-2">
                  Data de Nascimento
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
                  <input
                    type="date"
                    value={formData.data_nascimento}
                    onChange={(e) =>
                      handleInputChange("data_nascimento", e.target.value)
                    }
                    disabled={!editing}
                    className="w-full pl-10 pr-4 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary disabled:bg-brand-shadow/60 disabled:text-content-muted"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-content-primary mb-2">
                  Gênero
                </label>
                <select
                  value={formData.genero}
                  onChange={(e) => handleInputChange("genero", e.target.value)}
                  disabled={!editing}
                  className="w-full px-4 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary disabled:bg-brand-shadow/60 disabled:text-content-muted"
                >
                  <option value="">Selecione</option>
                  <option value="masculino">Masculino</option>
                  <option value="feminino">Feminino</option>
                  <option value="outro">Outro</option>
                  <option value="prefiro_nao_informar">
                    Prefiro não informar
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-content-primary mb-2">
                Endereço
              </label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
                <input
                  type="text"
                  value={formData.endereco}
                  onChange={(e) =>
                    handleInputChange("endereco", e.target.value)
                  }
                  disabled={!editing}
                  placeholder="Rua, número, complemento"
                  className="w-full pl-10 pr-4 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary placeholder:text-content-muted disabled:bg-brand-shadow/60 disabled:text-content-muted"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-content-primary mb-2">
                  Bairro
                </label>
                <input
                  type="text"
                  value={formData.bairro}
                  onChange={(e) => handleInputChange("bairro", e.target.value)}
                  disabled={!editing}
                  placeholder="Seu bairro"
                  className="w-full px-4 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary placeholder:text-content-muted disabled:bg-brand-shadow/60 disabled:text-content-muted"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-content-primary mb-2">
                  CEP
                </label>
                <input
                  type="text"
                  value={formData.cep}
                  onChange={(e) => handleInputChange("cep", e.target.value)}
                  disabled={!editing}
                  placeholder="00000-000"
                  maxLength={9}
                  className="w-full px-4 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary placeholder:text-content-muted disabled:bg-brand-shadow/60 disabled:text-content-muted"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-content-primary mb-2">
                Profissão
              </label>
              <div className="relative">
                <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
                <input
                  type="text"
                  value={formData.profissao}
                  onChange={(e) =>
                    handleInputChange("profissao", e.target.value)
                  }
                  disabled={!editing}
                  placeholder="Sua profissão"
                  className="w-full pl-10 pr-4 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary placeholder:text-content-muted disabled:bg-brand-shadow/60 disabled:text-content-muted"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-content-primary mb-2">
                Sobre você
              </label>
              <textarea
                value={formData.bio}
                onChange={(e) => handleInputChange("bio", e.target.value)}
                disabled={!editing}
                placeholder="Conte um pouco sobre você..."
                rows={3}
                className="w-full px-4 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary placeholder:text-content-muted disabled:bg-brand-shadow/60 disabled:text-content-muted resize-none"
              />
            </div>

            <div>
              <h5 className="text-md font-semibold text-content-primary mb-3">
                Preferências
              </h5>
              <div className="space-y-3">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={formData.preferencias_notificacao}
                    onChange={(e) =>
                      handleInputChange(
                        "preferencias_notificacao",
                        e.target.checked,
                      )
                    }
                    disabled={!editing}
                    className="w-5 h-5 text-gold-base bg-brand-shadow border-gold-subtle rounded focus:ring-gold-base/30 disabled:opacity-50"
                  />
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-gold-base" />
                    <span className="text-sm text-content-subtitle">
                      Receber notificações
                    </span>
                  </div>
                </label>

                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={formData.aceita_promocoes}
                    onChange={(e) =>
                      handleInputChange("aceita_promocoes", e.target.checked)
                    }
                    disabled={!editing}
                    className="w-5 h-5 text-gold-base bg-brand-shadow border-gold-subtle rounded focus:ring-gold-base/30 disabled:opacity-50"
                  />
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-gold-highlight" />
                    <span className="text-sm text-content-subtitle">
                      Receber ofertas e promoções
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {editing && (
            <div className="flex gap-3 mt-6 pt-6 border-t border-gold-subtle">
              <button
                onClick={() => {
                  setEditing(false);
                  fetchUsuario();
                }}
                className="flex-1 py-3 px-4 border border-gold-subtle rounded-lg font-medium text-content-subtitle hover:bg-brand-shadow/50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-3 px-4 bg-gold-gradient text-brand-shadow rounded-lg font-medium hover:shadow-gold disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
              >
                {saving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-brand-shadow border-t-transparent rounded-full animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Salvar
                  </>
                )}
              </button>
            </div>
          )}

          <div className="mt-6 pt-6 border-t border-gold-subtle space-y-3">
            <button
              onClick={() => navigate("/meus-pedidos")}
              className="w-full flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-[0.98] transition-all duration-200 text-left"
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gold-gradient">
                <ReceiptText className="w-5 h-5 text-brand-shadow" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-content-primary">
                  Meus pedidos
                </p>
                <p className="text-xs text-content-muted">
                  Acompanhar pedidos feitos neste aparelho
                </p>
              </div>
            </button>

            {isBusinessOwner && (
              <button
                onClick={() => navigate("/meus-negocios")}
                className="w-full flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-[0.98] transition-all duration-200 text-left"
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gold-gradient">
                  <Building2 className="w-5 h-5 text-brand-shadow" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-content-primary">
                    Meus Negócios
                  </p>
                  <p className="text-xs text-content-muted">
                    Gerenciar seus comércios
                  </p>
                </div>
              </button>
            )}

            <button
              onClick={logout}
              className="w-full flex items-center gap-3 p-4 rounded-2xl border border-status-closed/30 bg-status-closed/5 hover:bg-status-closed/10 active:scale-[0.98] transition-all duration-200 text-left"
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-status-closed/10">
                <LogOut className="w-5 h-5 text-status-closed" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-status-closed">
                  Sair da conta
                </p>
                <p className="text-xs text-content-muted">
                  Fazer logout do app
                </p>
              </div>
            </button>

            <button
              onClick={() => navigate("/termos-de-uso")}
              className="w-full flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-[0.98] transition-all duration-200 text-left"
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-brand-light">
                <FileText className="w-5 h-5 text-gold-base" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-content-primary">
                  Termos de uso
                </p>
                <p className="text-xs text-content-muted">
                  Condições para usar a plataforma
                </p>
              </div>
            </button>

            <button
              onClick={() => navigate("/politica-de-privacidade")}
              className="w-full flex items-center gap-3 p-4 rounded-2xl border border-gold-subtle bg-brand-shadow/60 hover:border-gold-base hover:bg-brand-shadow active:scale-[0.98] transition-all duration-200 text-left"
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-brand-light">
                <ShieldCheck className="w-5 h-5 text-gold-base" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-content-primary">
                  Política de privacidade
                </p>
                <p className="text-xs text-content-muted">
                  Como seus dados são tratados
                </p>
              </div>
            </button>
          </div>

          <div className="mt-6 pt-6 border-t border-gold-subtle text-center text-sm text-content-muted pb-8">
            Membro desde{" "}
            {new Date(perfilUsuario.created_at).toLocaleDateString("pt-BR")}
          </div>
        </div>
      </div>

      <BottomBar />
    </PageTransition>
  );
}
