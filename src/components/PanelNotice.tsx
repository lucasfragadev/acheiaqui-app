import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type PanelNoticeState = {
  message: string;
  type?: "success" | "error" | "info";
};

export function PanelNotice({
  notice,
  onClose,
}: {
  notice: PanelNoticeState | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(onClose, 3600);
    return () => window.clearTimeout(timer);
  }, [notice, onClose]);

  if (!notice) return null;

  const type = notice.type || "info";
  const Icon =
    type === "success" ? CheckCircle2 : type === "error" ? AlertCircle : Info;
  const tone =
    type === "success"
      ? "border-green-400/40 bg-green-500/15 text-green-100"
      : type === "error"
        ? "border-red-400/40 bg-red-500/15 text-red-100"
        : "border-gold-subtle/40 bg-gold-base/15 text-gold-highlight";

  return (
    <div
      className="fixed inset-x-4 top-4 z-[90] mx-auto max-w-sm"
      role={type === "error" ? "alert" : "status"}
    >
      <div
        className={`flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-md ${tone}`}
      >
        <Icon size={20} className="mt-0.5 shrink-0" />
        <p className="min-w-0 flex-1 whitespace-pre-line text-sm font-semibold leading-snug">
          {notice.message}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-shadow/30 transition-colors hover:bg-brand-shadow/60"
          aria-label="Fechar aviso"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
