import { useState } from "react";
import { Volume2 } from "lucide-react";
import {
  enableNotificationSound,
  isNotificationSoundEnabled,
} from "../lib/notificationSounds";

export function NotificationSoundButton({
  className = "",
  onActivated,
  activationVolume,
}: {
  className?: string;
  onActivated?: () => void;
  activationVolume?: number;
}) {
  const [enabled, setEnabled] = useState(() => isNotificationSoundEnabled());
  const [activating, setActivating] = useState(false);

  const handleClick = async () => {
    try {
      setActivating(true);
      const soundEnabled = await enableNotificationSound({
        volume: activationVolume,
      });
      setEnabled(soundEnabled);
      if (soundEnabled) onActivated?.();
    } finally {
      setActivating(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={activating}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${
        enabled
          ? "border-status-open/40 bg-status-open/10 text-status-open"
          : "border-gold-subtle text-gold-base hover:border-gold-base"
      } ${className}`}
    >
      <Volume2 size={16} />
      {enabled ? "Som ativado" : activating ? "Ativando..." : "Ativar som"}
    </button>
  );
}
