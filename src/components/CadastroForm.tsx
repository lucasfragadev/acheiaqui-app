import { CadastroFormContent } from "./CadastroFormContent";

interface CadastroFormProps {
  onClose: () => void;
}

export function CadastroForm({ onClose }: CadastroFormProps) {
  return (
    <div className="fixed inset-0 bg-brand-shadow/80 flex items-center justify-center p-4 z-50">
      <div className="bg-brand-base rounded-2xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto border border-gold-subtle shadow-brand-lg">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-content-primary">Criar Conta</h2>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-brand-shadow/50 text-content-subtitle transition-colors"
          >
            ✕
          </button>
        </div>

        <CadastroFormContent onSignedUp={onClose} onCancel={onClose} />
      </div>
    </div>
  );
}
