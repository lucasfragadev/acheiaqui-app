import { Trash2, AlertTriangle } from "lucide-react";

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  isAdmin?: boolean;
  loading?: boolean;
}

export function ConfirmDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  isAdmin = false,
  loading = false,
}: ConfirmDeleteModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-brand-shadow/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-brand-base rounded-2xl w-full max-w-md shadow-brand-lg animate-scale-up border border-gold-subtle">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center ${
                isAdmin ? "bg-status-closed/20 border border-status-closed/30" : "bg-gold-deep/20 border border-gold-deep/30"
              }`}
            >
              {isAdmin ? (
                <Trash2 className="w-6 h-6 text-status-closed" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-gold-highlight" />
              )}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-content-primary">{title}</h3>
              {isAdmin && (
                <p className="text-sm text-status-closed font-medium">
                  Ação de Administrador
                </p>
              )}
            </div>
          </div>

          <p className="text-content-subtitle mb-6 leading-relaxed">{message}</p>

          {isAdmin && (
            <div className="bg-status-closed/10 border border-status-closed/30 rounded-lg p-3 mb-6">
              <p className="text-sm text-status-closed">
                <strong>Atenção:</strong> Como administrador, você está
                deletando um comentário de outro usuário. Esta ação deve ser
                usada apenas para moderar conteúdo inadequado.
              </p>
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-4 py-2 border border-gold-subtle text-content-subtitle rounded-lg hover:bg-brand-shadow/50 transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={onConfirm}
              disabled={loading}
              className={`flex-1 px-4 py-2 text-content-primary rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2 ${
                isAdmin
                  ? "bg-status-closed/20 hover:bg-status-closed/30 border border-status-closed/40 text-status-closed"
                  : "bg-gold-deep/20 hover:bg-gold-deep/30 border border-gold-deep/40 text-gold-highlight"
              }`}
            >
              {loading ? (
                <>
                  <div className={`w-4 h-4 border-2 border-t-transparent rounded-full animate-spin ${
                    isAdmin ? "border-status-closed/30 border-t-status-closed" : "border-gold-highlight/30 border-t-gold-highlight"
                  }`} />
                  Deletando...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4" />
                  Deletar
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
