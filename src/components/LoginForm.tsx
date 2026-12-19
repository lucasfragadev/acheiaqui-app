import { LoginFormContent } from "./LoginFormContent";

interface LoginFormProps {
  onClose: () => void;
  onSwitchToCadastro: () => void;
}

export function LoginForm({ onClose, onSwitchToCadastro }: LoginFormProps) {
  return (
    <div className="fixed inset-0 bg-brand-shadow/80 flex items-center justify-center p-4 z-50">
      <div className="bg-brand-base rounded-2xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto border border-gold-subtle shadow-brand-lg">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-content-primary">Entrar</h2>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-brand-shadow/50 text-content-subtitle transition-colors"
          >
            ✕
          </button>
        </div>

        <LoginFormContent
          onLoggedIn={onClose}
          onSwitchToCadastro={() => {
            onClose();
            onSwitchToCadastro();
          }}
        />

        <div className="mt-4 p-3 bg-brand-shadow/50 border border-gold-subtle/40 rounded-lg">
          <p className="text-xs text-content-subtitle">
            🔒 <strong className="text-content-primary">Segurança:</strong>{" "}
            Suas informações estão protegidas com criptografia.
          </p>
        </div>
      </div>
    </div>
  );
}
