import { useState } from "react";
import { X } from "lucide-react";
import { ComercioForm } from "./ComercioForm";

interface AdminPanelProps {
  onClose: () => void;
}

export function AdminPanel({ onClose }: AdminPanelProps) {
  // Changing the key remounts an empty form after creating a business.
  const [formKey, setFormKey] = useState(0);

  return (
    <div className="fixed inset-0 bg-brand-base z-50 overflow-y-auto">
      <div className="min-h-screen p-4">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold text-content-primary">
            🛠️ Painel Administrativo
          </h1>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 text-content-primary hover:bg-brand-shadow rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="max-w-2xl mx-auto">
          <ComercioForm
            key={formKey}
            onSaved={() => setFormKey((key) => key + 1)}
          />
        </div>
      </div>
    </div>
  );
}
