import { useEffect, useId } from "react";
import { AlertTriangle, X } from "lucide-react";

export function PanelActionDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancelar",
  tone = "danger",
  inputLabel,
  inputValue,
  inputPlaceholder,
  onInputChange,
  onCancel,
  onConfirm,
  confirming = false,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  inputLabel?: string;
  inputValue?: string;
  inputPlaceholder?: string;
  onInputChange?: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
  confirming?: boolean;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !confirming) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, confirming, onCancel]);

  if (!open) return null;

  const confirmClass =
    tone === "danger"
      ? "bg-red-500 text-white hover:bg-red-400"
      : "bg-gold-gradient text-brand-shadow";

  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/60 px-4 py-4 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-2xl border border-gold-subtle/40 bg-brand-shadow p-5 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-base/15 text-gold-base">
            <AlertTriangle size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-bold text-content-primary">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-sm leading-relaxed text-content-subtitle">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-content-muted transition-colors hover:bg-brand-base/70 hover:text-content-primary"
            aria-label="Fechar"
          >
            <X size={17} />
          </button>
        </div>

        {inputLabel && (
          <label className="mt-5 block">
            <span className="text-sm font-semibold text-content-primary">
              {inputLabel}
            </span>
            <textarea
              value={inputValue || ""}
              onChange={(event) => onInputChange?.(event.target.value)}
              placeholder={inputPlaceholder}
              rows={3}
              className="mt-2 w-full resize-none rounded-xl border border-gold-subtle/40 bg-brand-base/70 px-4 py-3 text-sm text-content-primary outline-none placeholder:text-content-muted focus:border-gold-base"
            />
          </label>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={confirming}
            autoFocus
            className="h-12 rounded-xl border border-gold-subtle/40 font-bold text-content-subtitle transition-colors hover:text-content-primary disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirming}
            className={`h-12 rounded-xl font-bold transition-colors disabled:opacity-60 ${confirmClass}`}
          >
            {confirming ? "Aguarde..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
