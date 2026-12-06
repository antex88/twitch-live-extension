import { normalizeSoundSettings, soundForChannel, type SoundSettings } from './settings';
import type { PlaySoundMessage } from './player';

/** Ha egyszerre több streamer indul, ennyi időn belül csak egy hang szól. */
export const SOUND_COOLDOWN_MS = 3_000;

export interface SoundNotifierDeps {
  getSettings: () => Promise<SoundSettings>;
  /** A meglévő saját hangok azonosítói (törölt hang helyett az alapértelmezett szól). */
  customSoundIds?: () => Promise<string[]>;
  /** Az offscreen dokumentum létrehozása, ha még nincs. */
  ensureOffscreen: () => Promise<void>;
  send: (message: PlaySoundMessage) => Promise<unknown>;
  now?: () => number;
}

/**
 * A háttér (Service Worker) oldali hangértesítő. A Service Workernek nincs
 * hanglejátszása, ezért az offscreen dokumentumnak küld üzenetet.
 */
export function createSoundNotifier(deps: SoundNotifierDeps) {
  const now = deps.now ?? Date.now;
  let lastPlayedAt = -Infinity;

  return async function playForChannel(login: string): Promise<string | null> {
    const settings = normalizeSoundSettings(await deps.getSettings());
    const ids = new Set(deps.customSoundIds ? await deps.customSoundIds().catch(() => []) : []);
    const soundId = soundForChannel(settings, login, (id) => ids.has(id));
    if (!soundId) return null;
    if (now() - lastPlayedAt < SOUND_COOLDOWN_MS) return null;
    lastPlayedAt = now();
    await deps.ensureOffscreen();
    await deps.send({ type: 'play-sound', target: 'offscreen', soundId, volume: settings.volume });
    return soundId;
  };
}
