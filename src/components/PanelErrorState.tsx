import { AlertCircle, RefreshCw } from "lucide-react";

export function PanelErrorState({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-xl border border-red-400/30 bg-red-500/10 p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-red-200">
          <AlertCircle size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-content-primary">{title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-content-subtitle">
            {message}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-red-300/30 px-3 py-2 text-sm font-bold text-red-100 transition-colors hover:bg-red-500/10"
            >
              <RefreshCw size={15} />
              Tentar novamente
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
