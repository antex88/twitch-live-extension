import { browser } from 'wxt/browser';
import type { SoundLibrary } from './library';
import { BUILTIN_SOUNDS, FALLBACK_SOUND_ID } from './settings';

export interface PlaySoundMessage {
  type: 'play-sound';
  /** Csak az offscreen dokumentum foglalkozik vele. */
  target: 'offscreen';
  soundId: string;
  volume: number;
}

export function isPlaySoundMessage(msg: unknown): msg is PlaySoundMessage {
  const m = msg as Partial<PlaySoundMessage> | null;
  return (
    typeof m === 'object' && m !== null && m.type === 'play-sound' && m.target === 'offscreen' &&
    typeof m.soundId === 'string' && typeof m.volume === 'number'
  );
}

/** A hang lejátszható URL-je: beépítettnél a csomagolt fájl, saját hangnál egy blob: URL. */
async function soundUrl(library: SoundLibrary, soundId: string): Promise<{ url: string; revoke: boolean }> {
  const builtin = BUILTIN_SOUNDS.find((s) => s.id === soundId);
  if (builtin) return { url: browser.runtime.getURL(builtin.path), revoke: false };
  const blob = await library.blob(soundId);
  if (blob) return { url: URL.createObjectURL(blob), revoke: true };
  // Törölt saját hang: a csengő szól helyette, hogy az értesítés ne maradjon néma.
  const fallback = BUILTIN_SOUNDS.find((s) => s.id === FALLBACK_SOUND_ID)!;
  return { url: browser.runtime.getURL(fallback.path), revoke: false };
}

let current: HTMLAudioElement | null = null;

/** Lejátssza a hangot (DOM-os környezetben: offscreen dokumentum vagy beállítások oldal). */
export async function playSound(library: SoundLibrary, soundId: string, volume: number): Promise<void> {
  const { url, revoke } = await soundUrl(library, soundId);
  current?.pause();
  const audio = new Audio(url);
  current = audio;
  audio.volume = Math.min(1, Math.max(0, volume));
  const done = () => {
    if (revoke) URL.revokeObjectURL(url);
    if (current === audio) current = null;
  };
  audio.addEventListener('ended', done, { once: true });
  audio.addEventListener('error', done, { once: true });
  try {
    await audio.play();
  } catch (error) {
    done();
    throw error;
  }
}

export function stopSound(): void {
  current?.pause();
  current = null;
}
