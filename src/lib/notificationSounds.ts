import type { OrderStatus } from "../types/database";

export type NotificationSoundType =
  | "new_order"
  | "status_ready"
  | "status_done"
  | "status_cancel"
  | "ping";

const SOUND_ENABLED_KEY = "acheiaqui:notification-sound-enabled";
const SOUND_VOLUME_KEY = "acheiaqui:notification-sound-volume";
const DEFAULT_SOUND_VOLUME = 1;
const OUTPUT_GAIN_BOOST = 2.6;
const MAX_TONE_GAIN = 0.95;

type BrowserWindowWithAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let audioContext: AudioContext | null = null;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  if (audioContext) return audioContext;

  const AudioContextConstructor =
    window.AudioContext ||
    (window as BrowserWindowWithAudio).webkitAudioContext;
  if (!AudioContextConstructor) return null;

  audioContext = new AudioContextConstructor();
  return audioContext;
}

export function isNotificationSoundEnabled() {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(SOUND_ENABLED_KEY) === "true";
}

function clampVolume(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_SOUND_VOLUME;
  return Math.min(1, Math.max(0, value));
}

export function getNotificationSoundVolume() {
  if (typeof window === "undefined") return DEFAULT_SOUND_VOLUME;
  const rawValue = localStorage.getItem(SOUND_VOLUME_KEY);
  if (rawValue === null) return DEFAULT_SOUND_VOLUME;
  return clampVolume(Number(rawValue));
}

export function setNotificationSoundVolume(volume: number) {
  if (typeof window === "undefined") return;
  localStorage.setItem(SOUND_VOLUME_KEY, String(clampVolume(volume)));
}

export async function enableNotificationSound(
  options: { volume?: number | undefined } = {},
) {
  const context = getAudioContext();
  if (!context) return false;

  try {
    if (context.state === "suspended") {
      await context.resume();
    }
  } catch {
    return false;
  }

  localStorage.setItem(SOUND_ENABLED_KEY, "true");
  void playSound("ping", { force: true, volume: options.volume });
  return true;
}

function playTone({
  context,
  frequency,
  startAt,
  duration,
  gain = 0.12,
  volume = DEFAULT_SOUND_VOLUME,
  type = "sine",
}: {
  context: AudioContext;
  frequency: number;
  startAt: number;
  duration: number;
  gain?: number;
  volume?: number;
  type?: OscillatorType;
}) {
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  const targetGain = Math.min(
    MAX_TONE_GAIN,
    Math.max(0.0001, gain * clampVolume(volume) * OUTPUT_GAIN_BOOST),
  );
  gainNode.gain.setValueAtTime(0.0001, startAt);
  gainNode.gain.exponentialRampToValueAtTime(
    targetGain,
    startAt + 0.015,
  );
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.03);
}

export async function playSound(
  type: NotificationSoundType,
  options: { force?: boolean; volume?: number | undefined } = {},
) {
  if (!options.force && !isNotificationSoundEnabled()) return;

  const context = getAudioContext();
  if (!context) return;

  try {
    if (context.state === "suspended") {
      await context.resume();
    }
  } catch {
    return;
  }

  const now = context.currentTime;
  const volume = options.volume ?? getNotificationSoundVolume();

  if (type === "new_order") {
    playTone({
      context,
      frequency: 1046.5,
      startAt: now,
      duration: 0.22,
      gain: 0.22,
      volume,
      type: "triangle",
    });
    playTone({
      context,
      frequency: 1318.5,
      startAt: now + 0.24,
      duration: 0.28,
      gain: 0.2,
      volume,
      type: "triangle",
    });
    return;
  }

  if (type === "status_ready") {
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      playTone({
        context,
        frequency,
        startAt: now + index * 0.09,
        duration: 0.22,
        gain: 0.16,
        volume,
        type: "sine",
      });
    });
    return;
  }

  if (type === "status_done") {
    playTone({
      context,
      frequency: 659.25,
      startAt: now,
      duration: 0.18,
      gain: 0.13,
      volume,
    });
    playTone({
      context,
      frequency: 880,
      startAt: now + 0.2,
      duration: 0.24,
      gain: 0.12,
      volume,
    });
    return;
  }

  if (type === "status_cancel") {
    playTone({
      context,
      frequency: 392,
      startAt: now,
      duration: 0.2,
      gain: 0.16,
      volume,
      type: "sawtooth",
    });
    playTone({
      context,
      frequency: 261.63,
      startAt: now + 0.18,
      duration: 0.3,
      gain: 0.14,
      volume,
      type: "sawtooth",
    });
    return;
  }

  playTone({
    context,
    frequency: 740,
    startAt: now,
    duration: 0.12,
    gain: 0.1,
    volume,
  });
}

export function getSoundForOrderStatus(
  status: OrderStatus | "ready" | "completed" | "cancelled" | "rejected" | string,
): NotificationSoundType {
  if (
    status === "ready" ||
    status === "ready_for_pickup" ||
    status === "out_for_delivery"
  ) {
    return "status_ready";
  }

  if (status === "delivered" || status === "completed") {
    return "status_done";
  }

  if (status === "canceled" || status === "cancelled" || status === "rejected") {
    return "status_cancel";
  }

  return "ping";
}
