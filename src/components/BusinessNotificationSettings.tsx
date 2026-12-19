import { useEffect, useRef, useState } from "react";
import { Bell, CheckCircle2, Play, Volume2, X } from "lucide-react";
import { NotificationSoundButton } from "./NotificationSoundButton";
import {
  getNotificationSoundVolume,
  isNotificationSoundEnabled,
  playSound,
  setNotificationSoundVolume,
  type NotificationSoundType,
} from "../lib/notificationSounds";

const soundTests: Array<{
  label: string;
  description: string;
  type: NotificationSoundType;
}> = [
  {
    label: "Novo pedido",
    description: "Sino duplo",
    type: "new_order",
  },
  {
    label: "Pedido pronto",
    description: "Acorde ascendente",
    type: "status_ready",
  },
  {
    label: "Entregue",
    description: "Dois tons suaves",
    type: "status_done",
  },
  {
    label: "Cancelado",
    description: "Tom descendente",
    type: "status_cancel",
  },
];

export function BusinessNotificationSettings() {
  const [open, setOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() =>
    isNotificationSoundEnabled(),
  );
  const [volume, setVolume] = useState(() => getNotificationSoundVolume());
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setSoundEnabled(isNotificationSoundEnabled());
    setVolume(getNotificationSoundVolume());
    window.setTimeout(() => closeButtonRef.current?.focus(), 0);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const handleVolumeChange = (nextVolume: number) => {
    setVolume(nextVolume);
    setNotificationSoundVolume(nextVolume);
  };

  const testSound = (type: NotificationSoundType) => {
    setSoundEnabled(isNotificationSoundEnabled());
    void playSound(type, { force: true });
  };

  return (
    <div className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
          soundEnabled
            ? "border-status-open/40 bg-status-open/10 text-status-open"
            : "border-gold-subtle/40 bg-brand-base/50 text-gold-base"
        }`}
        aria-label="Configurar notificações"
      >
        <Bell size={17} />
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[70] cursor-default bg-black/40 backdrop-blur-[1px] md:bg-transparent md:backdrop-blur-0"
            aria-label="Fechar notificações"
            onClick={() => setOpen(false)}
          />

          <section
            className="fixed inset-x-0 bottom-0 z-[80] max-h-[86vh] overflow-y-auto rounded-t-2xl border border-gold-subtle bg-brand-shadow p-4 shadow-2xl md:absolute md:inset-auto md:right-0 md:top-11 md:w-[360px] md:rounded-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="Configurações de notificações"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-content-primary">
                  <Bell className="h-4 w-4 text-gold-base" />
                  Notificações
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-content-subtitle">
                  Ajuste os alertas usados no painel de pedidos.
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-base/70 text-content-subtitle transition-colors hover:text-content-primary"
                aria-label="Fechar painel"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-gold-subtle/30 bg-brand-base/45 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-content-primary">
                      Som dos pedidos
                    </p>
                    <p className="mt-0.5 text-xs text-content-subtitle">
                      O navegador exige ativação manual.
                    </p>
                  </div>
                  {soundEnabled && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-status-open" />
                  )}
                </div>
                <NotificationSoundButton
                  className="mt-3 w-full"
                  onActivated={() => setSoundEnabled(true)}
                />
              </div>

              <label className="block rounded-xl border border-gold-subtle/30 bg-brand-base/45 p-3">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 font-semibold text-content-primary">
                    <Volume2 className="h-4 w-4 text-gold-base" />
                    Volume
                  </span>
                  <span className="text-sm font-bold text-gold-base">
                    {Math.round(volume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={(event) =>
                    handleVolumeChange(Number(event.currentTarget.value))
                  }
                  className="w-full accent-[#d9c281]"
                />
              </label>

              <div className="rounded-xl border border-gold-subtle/30 bg-brand-base/45 p-3">
                <p className="mb-3 font-semibold text-content-primary">
                  Testar sons
                </p>
                <div className="grid gap-2">
                  {soundTests.map((sound) => (
                    <button
                      key={sound.type}
                      type="button"
                      onClick={() => testSound(sound.type)}
                      className="flex items-center justify-between gap-3 rounded-xl border border-gold-subtle/30 px-3 py-2 text-left transition-colors hover:border-gold-base/70 hover:bg-gold-base/10"
                    >
                      <span>
                        <span className="block text-sm font-semibold text-content-primary">
                          {sound.label}
                        </span>
                        <span className="block text-xs text-content-subtitle">
                          {sound.description}
                        </span>
                      </span>
                      <Play className="h-4 w-4 shrink-0 text-gold-base" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
