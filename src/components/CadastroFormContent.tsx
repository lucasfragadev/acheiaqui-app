import { useState } from "react";
import { Link } from "react-router-dom";
import {
  User,
  Mail,
  Phone,
  CreditCard,
  Eye,
  EyeOff,
  AlertCircle,
  Lock,
} from "lucide-react";
import { cityConfig } from "../config/city";
import { useCidadeAtual } from "../contexts/CidadeContext";
import { supabase } from "../lib/supabase";
import { useMetaPixel } from "../hooks/useMetaPixel";
import { useCaptcha } from "../hooks/useCaptcha";
import { CAPTCHA_ERROR_MESSAGE, isCaptchaError } from "../lib/captcha";
import { getValidationMessage, signupInputSchema } from "../lib/validation";
import { GoogleLoginButton } from "./GoogleLoginButton";

interface CadastroFormContentProps {
  // Account created and already signed in (email confirmation turned off in Supabase).
  onSignedUp: () => void;
  // Present in the window: shows "Cancelar" next to "Criar Conta".
  onCancel?: () => void;
}

const inputBaseClassName =
  "w-full pl-10 py-3 bg-brand-shadow border rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary placeholder:text-content-muted";
const inputClassName = `${inputBaseClassName} pr-4 border-gold-subtle`;
const passwordInputClassName = `${inputBaseClassName} pr-12`;

const formatCPF = (value: string) => {
  const numbers = value.replace(/\D/g, "");
  return numbers.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
};

const formatPhone = (value: string) => {
  const numbers = value.replace(/\D/g, "");
  if (numbers.length <= 10) {
    return numbers.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  }
  return numbers.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
};

const getPasswordStrength = (senha: string) => {
  let score = 0;
  if (senha.length >= 8) score++;
  if (/(?=.*[a-z])/.test(senha)) score++;
  if (/(?=.*[A-Z])/.test(senha)) score++;
  if (/(?=.*\d)/.test(senha)) score++;
  if (/(?=.*[!@#$%^&*])/.test(senha)) score++;
  if (score <= 2) return { text: "Fraca", color: "bg-status-closed", width: 33 };
  if (score <= 3) return { text: "Média", color: "bg-gold-base", width: 66 };
  return { text: "Forte", color: "bg-status-open", width: 100 };
};

const getSignupErrorMessage = (message: string) => {
  if (
    message.includes("already registered") ||
    message.includes("User already registered") ||
    message.includes("email_address_already_in_use")
  ) {
    return "Este e-mail já está cadastrado.";
  }
  if (
    message.includes("Database error saving new user") ||
    message.includes("duplicate key value")
  ) {
    return "Este telefone ou CPF já está vinculado a uma conta. Faça login ou recupere sua senha.";
  }
  if (message.includes("Invalid email")) return "E-mail inválido.";
  if (message.includes("Password")) {
    return "Senha não atende aos critérios de segurança.";
  }
  if (message.includes("rate limit")) {
    return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
  }
  return "Erro ao criar conta. Tente novamente.";
};

export function CadastroFormContent({
  onSignedUp,
  onCancel,
}: CadastroFormContentProps) {
  const { cidade } = useCidadeAtual();
  const { trackCadastro } = useMetaPixel();
  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    cpf: "",
    telefone: "",
    senha: "",
    confirmarSenha: "",
  });
  const [loading, setLoading] = useState(false);
  const [emailEnviado, setEmailEnviado] = useState("");
  const [reenviado, setReenviado] = useState(false);
  const [erroReenvio, setErroReenvio] = useState("");
  const [error, setError] = useState("");
  const [showSenha, setShowSenha] = useState(false);
  const [showConfirmarSenha, setShowConfirmarSenha] = useState(false);
  // A single captcha: the form and the "confirm your email" screen alternate
  const captcha = useCaptcha();

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    let formattedValue = value;
    if (field === "cpf") {
      formattedValue = formatCPF(value);
    } else if (field === "telefone") {
      formattedValue = formatPhone(value);
    }
    setFormData((prev) => ({
      ...prev,
      [field]: formattedValue,
    }));
    if (error) setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const parsedSignup = signupInputSchema.safeParse(formData);
    if (!parsedSignup.success) {
      setError(getValidationMessage(parsedSignup.error));
      return;
    }
    const signupInput = parsedSignup.data;

    setLoading(true);
    try {
      const userData: { nome: string; telefone: string; cpf?: string } = {
        nome: signupInput.nome,
        telefone: signupInput.telefone,
      };

      if (signupInput.cpf) {
        userData.cpf = signupInput.cpf;
      }

      const { data, error } = await supabase.auth.signUp({
        email: signupInput.email,
        password: signupInput.senha,
        options: {
          data: userData,
          captchaToken: captcha.token,
        },
      });
      captcha.reset();

      // With email confirmation turned on, an email that is already used comes back as
      // a "fake" user with no identities instead of an error.
      if (data.user?.identities?.length === 0) {
        setError(
          "Este e-mail já está cadastrado. Faça login ou recupere sua senha.",
        );
        return;
      }

      if (error) {
        console.error("Erro detalhado do Supabase:", error);
        setError(
          isCaptchaError(error)
            ? CAPTCHA_ERROR_MESSAGE
            : getSignupErrorMessage(error.message),
        );
        return;
      }

      trackCadastro();
      if (data.session) {
        onSignedUp();
        return;
      }
      setEmailEnviado(signupInput.email);
    } catch (err) {
      console.error("Erro inesperado:", err);
      setError("Erro inesperado. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  if (emailEnviado) {
    const reenviarEmail = async () => {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: emailEnviado,
        options: { captchaToken: captcha.token },
      });
      captcha.reset();
      if (error) {
        setErroReenvio(
          isCaptchaError(error)
            ? CAPTCHA_ERROR_MESSAGE
            : "Não foi possível reenviar agora. Aguarde alguns minutos e tente novamente.",
        );
        return;
      }
      setErroReenvio("");
      setReenviado(true);
      setTimeout(() => setReenviado(false), 5000);
    };

    return (
      <div className="text-center">
        <div className="w-16 h-16 bg-gold-base/20 rounded-full flex items-center justify-center mx-auto mb-4">
          <Mail className="w-8 h-8 text-gold-base" />
        </div>
        <h3 className="text-xl font-bold text-content-primary mb-2">
          Confirme seu e-mail 📬
        </h3>
        <p className="text-content-subtitle text-sm mb-1">
          Enviamos um link de confirmação para:
        </p>
        <p className="font-semibold text-content-primary mb-4">
          {emailEnviado}
        </p>
        <div className="bg-brand-shadow/50 border border-gold-subtle/40 rounded-lg p-4 text-sm text-content-subtitle mb-6">
          Abra o e-mail e clique em{" "}
          <strong className="text-gold-base">"Confirmar meu cadastro"</strong>{" "}
          para ativar sua conta no {cityConfig.appName}
          {cidade ? ` ${cidade.nome}` : ""}.
        </div>
        {reenviado ? (
          <p className="text-status-open text-sm mb-4">
            ✅ E-mail reenviado! Verifique sua caixa de entrada.
          </p>
        ) : (
          <>
            <div className="mb-3">{captcha.widget}</div>
            {erroReenvio && (
              <p className="text-status-closed text-sm mb-3">{erroReenvio}</p>
            )}
            <button
              onClick={reenviarEmail}
              disabled={!captcha.ready}
              className="text-sm text-gold-base hover:text-gold-highlight underline mb-4 block mx-auto disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Não recebeu? Reenviar e-mail
            </button>
          </>
        )}
        {onCancel && (
          <button
            onClick={onCancel}
            className="w-full py-3 px-4 bg-brand-shadow/60 text-content-subtitle rounded-lg font-medium hover:bg-brand-shadow transition-colors border border-gold-subtle"
          >
            Fechar
          </button>
        )}
      </div>
    );
  }

  const passwordStrength = getPasswordStrength(formData.senha);
  const senhasDiferentes =
    formData.confirmarSenha !== "" &&
    formData.senha !== formData.confirmarSenha;

  const submitButton = (
    <button
      type="submit"
      disabled={loading || senhasDiferentes || !captcha.ready}
      className={`${onCancel ? "flex-1" : "w-full"} py-3 px-4 bg-gold-gradient text-brand-shadow rounded-lg font-semibold hover:shadow-gold disabled:opacity-50 disabled:cursor-not-allowed transition-all`}
    >
      {loading ? "Verificando..." : "Criar Conta"}
    </button>
  );

  return (
    <>
      <GoogleLoginButton onError={setError} />

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-gold-subtle" />
        <span className="text-xs text-content-muted">ou</span>
        <div className="h-px flex-1 bg-gold-subtle" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="cadastro-nome"
            className="block text-sm font-medium text-content-primary mb-2"
          >
            Nome Completo
          </label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
            <input
              id="cadastro-nome"
              name="nome"
              type="text"
              autoComplete="name"
              value={formData.nome}
              onChange={(e) => handleInputChange("nome", e.target.value)}
              className={inputClassName}
              placeholder="Seu nome completo"
              required
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="cadastro-email"
            className="block text-sm font-medium text-content-primary mb-2"
          >
            E-mail
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
            <input
              id="cadastro-email"
              name="email"
              type="email"
              autoComplete="email"
              value={formData.email}
              onChange={(e) => handleInputChange("email", e.target.value)}
              className={inputClassName}
              placeholder="seu@email.com"
              required
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="cadastro-cpf"
            className="block text-sm font-medium text-content-primary mb-2"
          >
            CPF <span className="text-content-muted text-xs">(opcional)</span>
          </label>
          <div className="relative">
            <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
            <input
              id="cadastro-cpf"
              name="cpf"
              type="text"
              inputMode="numeric"
              value={formData.cpf}
              onChange={(e) => handleInputChange("cpf", e.target.value)}
              className={inputClassName}
              placeholder="000.000.000-00"
              maxLength={14}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="cadastro-telefone"
            className="block text-sm font-medium text-content-primary mb-2"
          >
            Telefone
          </label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
            <input
              id="cadastro-telefone"
              name="telefone"
              type="tel"
              autoComplete="tel-national"
              value={formData.telefone}
              onChange={(e) => handleInputChange("telefone", e.target.value)}
              className={inputClassName}
              placeholder="(75) 99999-9999"
              maxLength={15}
              required
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="cadastro-senha"
            className="block text-sm font-medium text-content-primary mb-2"
          >
            Senha
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
            <input
              id="cadastro-senha"
              name="senha"
              type={showSenha ? "text" : "password"}
              autoComplete="new-password"
              value={formData.senha}
              onChange={(e) => handleInputChange("senha", e.target.value)}
              className={`${passwordInputClassName} border-gold-subtle`}
              placeholder="Sua senha"
              required
            />
            <button
              type="button"
              onClick={() => setShowSenha(!showSenha)}
              aria-label={showSenha ? "Ocultar senha" : "Mostrar senha"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-content-muted hover:text-content-subtitle"
            >
              {showSenha ? (
                <EyeOff className="w-5 h-5" />
              ) : (
                <Eye className="w-5 h-5" />
              )}
            </button>
          </div>
          {formData.senha && (
            <div className="mt-2">
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-brand-shadow rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${passwordStrength.color}`}
                    style={{ width: `${passwordStrength.width}%` }}
                  />
                </div>
                <span className="text-xs text-content-subtitle">
                  {passwordStrength.text}
                </span>
              </div>
              <p className="text-xs text-content-muted mt-1">
                Mín. 6 caracteres, com maiúscula, minúscula e número
              </p>
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="cadastro-confirmar-senha"
            className="block text-sm font-medium text-content-primary mb-2"
          >
            Confirmar Senha
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
            <input
              id="cadastro-confirmar-senha"
              name="confirmarSenha"
              type={showConfirmarSenha ? "text" : "password"}
              autoComplete="new-password"
              value={formData.confirmarSenha}
              onChange={(e) =>
                handleInputChange("confirmarSenha", e.target.value)
              }
              className={`${passwordInputClassName} ${
                senhasDiferentes ? "border-status-closed/60" : "border-gold-subtle"
              }`}
              placeholder="Confirme sua senha"
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirmarSenha(!showConfirmarSenha)}
              aria-label={
                showConfirmarSenha ? "Ocultar senha" : "Mostrar senha"
              }
              className="absolute right-3 top-1/2 -translate-y-1/2 text-content-muted hover:text-content-subtitle"
            >
              {showConfirmarSenha ? (
                <EyeOff className="w-5 h-5" />
              ) : (
                <Eye className="w-5 h-5" />
              )}
            </button>
          </div>
          {senhasDiferentes && (
            <p className="text-xs text-status-closed mt-1">
              Senhas não coincidem
            </p>
          )}
          {formData.confirmarSenha && !senhasDiferentes && (
            <p className="text-xs text-status-open mt-1">✓ Senhas coincidem</p>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-status-closed/10 border border-status-closed/30 rounded-lg text-status-closed">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span className="text-sm">{error}</span>
          </div>
        )}

        {captcha.widget}

        {onCancel ? (
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-3 px-4 border border-gold-subtle rounded-lg font-medium text-content-subtitle hover:bg-brand-shadow/50 transition-colors"
            >
              Cancelar
            </button>
            {submitButton}
          </div>
        ) : (
          submitButton
        )}
      </form>

      <p className="text-xs text-content-muted text-center mt-4">
        Ao criar uma conta, você concorda com nossos{" "}
        <Link
          to="/termos-de-uso"
          className="text-gold-base underline underline-offset-2 hover:text-gold-highlight"
        >
          termos de uso
        </Link>
        .
      </p>
    </>
  );
}
