import { X } from "lucide-react";
import type { Comercio } from "../types/database";
import { ComercioForm } from "./ComercioForm";

interface EditComercioModalProps {
  comercio: Comercio;
  onClose: () => void;
  onSave: (comercio: Comercio) => void;
}

export function EditComercioModal({
  comercio,
  onClose,
  onSave,
}: EditComercioModalProps) {
  return (
    <div className="fixed inset-0 bg-brand-shadow/90 backdrop-blur-sm z-50 overflow-y-auto">
      <div className="min-h-screen p-4">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-content-primary">
            ✏️ Editar: {comercio.nome}
          </h1>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 text-content-subtitle hover:text-content-primary hover:bg-brand-base/50 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="max-w-2xl mx-auto">
          <ComercioForm
            comercio={comercio}
            onSaved={(comercioAtualizado) => {
              onSave(comercioAtualizado);
              onClose();
            }}
            onCancel={onClose}
          />
        </div>
      </div>
    </div>
  );
}
