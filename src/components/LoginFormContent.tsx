import { useState } from "react";
import { Mail, Lock, LogIn, AlertCircle, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { useMetaPixel } from "../hooks/useMetaPixel";
import { useCaptcha } from "../hooks/useCaptcha";
import { CAPTCHA_ERROR_MESSAGE, isCaptchaError } from "../lib/captcha";
import { getValidationMessage, loginInputSchema } from "../lib/validation";
import { GoogleLoginButton } from "./GoogleLoginButton";

interface LoginFormContentProps {
  onLoggedIn: () => void;
  onSwitchToCadastro: () => void;
}

const inputClassName =
  "w-full pl-10 pr-4 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:ring-2 focus:ring-gold-base/30 focus:border-gold-base outline-none text-content-primary placeholder:text-content-muted";

const spinner = (
  <div className="w-4 h-4 border-2 border-brand-shadow border-t-transparent rounded-full animate-spin" />
);

export function LoginFormContent({
  onLoggedIn,
  onSwitchToCadastro,
}: LoginFormContentProps) {
  const { login } = useAuth();
  const { trackLogin } = useMetaPixel();
  const [formData, setFormData] = useState({ email: "", senha: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showSenha, setShowSenha] = useState(false);
  const [showEsqueciSenha, setShowEsqueciSenha] = useState(false);
  const [emailRecuperacao, setEmailRecuperacao] = useState("");
  const [enviandoRecuperacao, setEnviandoRecuperacao] = useState(false);
  const [recuperacaoEnviada, setRecuperacaoEnviada] = useState(false);
  const [erroRecuperacao, setErroRecuperacao] = useState("");
  const [reenviandoConfirmacao, setReenviandoConfirmacao] = useState(false);
  const [confirmacaoReenviada, setConfirmacaoReenviada] = useState(false);
  const [erroConfirmacao, setErroConfirmacao] = useState("");
  // A single captcha: the login and the password recovery screens do not appear together
  const captcha = useCaptcha();

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (error) setError("");
    if (confirmacaoReenviada) setConfirmacaoReenviada(false);
    if (erroConfirmacao) setErroConfirmacao("");
  };

  const voltarParaLogin = () => {
    setShowEsqueciSenha(false);
    setRecuperacaoEnviada(false);
    setErroRecuperacao("");
  };

  const handleEsqueciSenha = async () => {
    const email = emailRecuperacao.trim().toLowerCase();
    if (!email) {
      setErroRecuperacao("Digite seu e-mail");
      return;
    }
    setEnviandoRecuperacao(true);
    setErroRecuperacao("");

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/resetar-senha`,
      captchaToken: captcha.token,
    });
    captcha.reset();

    if (error) {
      setErroRecuperacao(
        isCaptchaError(error)
          ? CAPTCHA_ERROR_MESSAGE
          : "Erro ao enviar. Verifique o e-mail digitado.",
      );
    } else {
      setRecuperacaoEnviada(true);
    }
    setEnviandoRecuperacao(false);
  };

  const handleReenviarConfirmacao = async () => {
    const email = formData.email.trim().toLowerCase();
    if (!email) {
      setErroConfirmacao(
        "Informe o e-mail da conta para reenviar a confirmação.",
      );
      return;
    }

    setReenviandoConfirmacao(true);
    setConfirmacaoReenviada(false);
    setErroConfirmacao("");

    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { captchaToken: captcha.token },
    });
    captcha.reset();

    if (error) {
      setErroConfirmacao(
        isCaptchaError(error)
          ? CAPTCHA_ERROR_MESSAGE
          : "Não foi possível reenviar agora. Aguarde alguns minutos e tente novamente.",
      );
    } else {
      setConfirmacaoReenviada(true);
    }

    setReenviandoConfirmacao(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const parsedLogin = loginInputSchema.safeParse(formData);
    if (!parsedLogin.success) {
      setError(getValidationMessage(parsedLogin.error));
      return;
    }

    setLoading(true);
    const result = await login(
      parsedLogin.data.email,
      parsedLogin.data.senha,
      captcha.token,
    );
    captcha.reset();
    setLoading(false);

    if (!result.success) {
      setError(result.error || "Erro ao fazer login. Tente novamente.");
      return;
    }

    trackLogin();
    onLoggedIn();
  };

  if (showEsqueciSenha) {
    return (
      <>
        <h3 className="text-lg font-semibold text-content-primary mb-4">
          Recuperar senha
        </h3>
        {recuperacaoEnviada ? (
          <div className="text-center">
            <div className="w-16 h-16 bg-status-open/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Mail className="w-8 h-8 text-status-open" />
            </div>
            <p className="font-bold text-content-primary mb-2">
              E-mail enviado! 📬
            </p>
            <p className="text-content-subtitle text-sm mb-1">
              Enviamos as instruções para:
            </p>
            <p className="font-semibold text-content-primary mb-4">
              {emailRecuperacao.trim().toLowerCase()}
            </p>
            <div className="bg-brand-shadow/50 border border-gold-subtle rounded-lg p-4 text-sm text-content-subtitle mb-6">
              Abra o e-mail e clique em{" "}
              <strong className="text-gold-base">"Redefinir minha senha"</strong>{" "}
              para criar uma nova senha. Se não encontrar, confira o spam.
            </div>
            <button
              type="button"
              onClick={voltarParaLogin}
              className="w-full py-3 bg-brand-shadow/60 text-content-subtitle rounded-lg font-medium hover:bg-brand-shadow transition-colors border border-gold-subtle"
            >
              Voltar para login
            </button>
          </div>
        ) : (
          <>
            <p className="text-content-subtitle text-sm mb-6">
              Digite o e-mail da sua conta. Vamos enviar um link para você
              criar uma nova senha.
            </p>
            <div className="mb-4">
              <label
                htmlFor="recuperacao-email"
                className="block text-sm font-medium text-content-primary mb-2"
              >
                E-mail
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
                <input
                  id="recuperacao-email"
                  name="recuperacao-email"
                  type="email"
                  autoComplete="email"
                  value={emailRecuperacao}
                  onChange={(e) => {
                    setEmailRecuperacao(e.target.value);
                    setErroRecuperacao("");
                  }}
                  className={inputClassName}
                  placeholder="seu@email.com"
                />
              </div>
              <div className="mt-4">{captcha.widget}</div>
              {erroRecuperacao && (
                <div className="flex items-center gap-2 p-3 mt-2 bg-status-closed/10 border border-status-closed/30 rounded-lg text-status-closed">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span className="text-sm">{erroRecuperacao}</span>
                </div>
              )}
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={voltarParaLogin}
                className="flex-1 py-3 border border-gold-subtle rounded-lg font-medium text-content-subtitle hover:bg-brand-shadow/50 transition-colors"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleEsqueciSenha}
                disabled={enviandoRecuperacao || !captcha.ready}
                className="flex-1 py-3 bg-gold-gradient text-brand-shadow rounded-lg font-semibold hover:shadow-gold disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
              >
                {enviandoRecuperacao ? (
                  <>
                    {spinner}
                    Enviando...
                  </>
                ) : (
                  "Enviar link"
                )}
              </button>
            </div>
          </>
        )}
      </>
    );
  }

  const emailNotConfirmed = error.includes("E-mail ainda não confirmado");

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
            htmlFor="login-email"
            className="block text-sm font-medium text-content-primary mb-2"
          >
            E-mail
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
            <input
              id="login-email"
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
          <div className="flex items-center justify-between mb-2">
            <label
              htmlFor="login-senha"
              className="block text-sm font-medium text-content-primary"
            >
              Senha
            </label>
            <button
              type="button"
              onClick={() => {
                setEmailRecuperacao(formData.email);
                setShowEsqueciSenha(true);
              }}
              className="text-sm text-gold-base hover:text-gold-highlight"
            >
              Esqueci minha senha
            </button>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gold-base/60" />
            <input
              id="login-senha"
              name="senha"
              type={showSenha ? "text" : "password"}
              autoComplete="current-password"
              value={formData.senha}
              onChange={(e) => handleInputChange("senha", e.target.value)}
              className={`${inputClassName} pr-12`}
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
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-status-closed/10 border border-status-closed/30 rounded-lg text-status-closed">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span className="text-sm">{error}</span>
          </div>
        )}

        {emailNotConfirmed && (
          <div className="rounded-lg border border-gold-subtle bg-brand-base/60 p-3 text-sm text-content-subtitle">
            <p>
              Se o e-mail não chegou, confira spam/lixo eletrônico ou reenvie o
              link de confirmação.
            </p>
            {confirmacaoReenviada && (
              <p className="mt-2 font-semibold text-status-open">
                E-mail reenviado. Verifique sua caixa de entrada.
              </p>
            )}
            {erroConfirmacao && (
              <p className="mt-2 font-semibold text-status-closed">
                {erroConfirmacao}
              </p>
            )}
            <button
              type="button"
              onClick={handleReenviarConfirmacao}
              disabled={reenviandoConfirmacao || !captcha.ready}
              className="mt-3 w-full rounded-lg border border-gold-subtle px-4 py-3 font-semibold text-gold-base transition-colors hover:bg-brand-shadow/50 disabled:opacity-60"
            >
              {reenviandoConfirmacao
                ? "Reenviando..."
                : "Reenviar e-mail de confirmação"}
            </button>
          </div>
        )}

        {captcha.widget}

        <button
          type="submit"
          disabled={loading || !captcha.ready}
          className="w-full py-3 px-4 bg-gold-gradient text-brand-shadow rounded-lg font-semibold hover:shadow-gold disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              {spinner}
              Entrando...
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4" />
              Entrar
            </>
          )}
        </button>
      </form>

      <div className="mt-6 pt-6 border-t border-gold-subtle text-center">
        <p className="text-sm text-content-subtitle">
          Ainda não tem conta?{" "}
          <button
            type="button"
            onClick={onSwitchToCadastro}
            className="text-gold-base hover:text-gold-highlight font-medium"
          >
            Criar conta
          </button>
        </p>
      </div>
    </>
  );
}
