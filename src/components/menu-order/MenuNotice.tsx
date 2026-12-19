import { useEffect } from "react";

export function MenuNotice({
  message,
  onClose,
}: {
  message: string | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onClose, 3200);
    return () => window.clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;

  return (
    <div className="fixed left-4 right-4 top-4 z-[80] rounded-2xl border border-gold-subtle bg-brand-shadow px-4 py-3 text-sm font-semibold text-content-primary shadow-brand-lg">
      {message}
    </div>
  );
}
