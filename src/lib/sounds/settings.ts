import { storage } from 'wxt/utils/storage';

/** Beépített hangok: a bővítménybe csomagolt, saját szintetizálású WAV-ok (`npm run sounds`). */
export const BUILTIN_SOUNDS = [
  { id: 'builtin:chime', name: 'Csengő', path: '/sounds/chime.wav' },
  { id: 'builtin:ping', name: 'Pittyenés', path: '/sounds/ping.wav' },
  { id: 'builtin:bell', name: 'Harang', path: '/sounds/bell.wav' },
] as const;

export const FALLBACK_SOUND_ID = 'builtin:chime';

/** Egy streamer hangbeállítása. Ha nincs bejegyzés, az értesítés hang nélküli. */
export interface ChannelSoundRule {
  sound: boolean;
  /** Ennél a streamernél használt hang; üres = az alapértelmezett hang. */
  soundId?: string;
}

export interface SoundSettings {
  /** Főkapcsoló: kikapcsolva egyik streamernél sem szól hang. */
  enabled: boolean;
  /** 0–1 */
  volume: number;
  defaultSoundId: string;
  /** Kulcs: csatornanév (kisbetűs login). */
  channels: Record<string, ChannelSoundRule>;
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  enabled: true,
  volume: 0.8,
  defaultSoundId: FALLBACK_SOUND_ID,
  // Alapból egyetlen streamernél sincs hang: néma felugró értesítés.
  channels: {},
};

export const soundSettingsItem = storage.defineItem<SoundSettings>('local:soundSettings', {
  fallback: DEFAULT_SOUND_SETTINGS,
});

export function isBuiltinSound(id: string): boolean {
  return BUILTIN_SOUNDS.some((s) => s.id === id);
}

/** Hiányos vagy régi tárolt értékből is érvényes beállítást ad. */
export function normalizeSoundSettings(raw: Partial<SoundSettings> | null | undefined): SoundSettings {
  const volume = Number(raw?.volume);
  const channels: Record<string, ChannelSoundRule> = {};
  for (const [login, rule] of Object.entries(raw?.channels ?? {})) {
    if (!rule || typeof rule !== 'object') continue;
    channels[login.toLowerCase()] = {
      sound: rule.sound === true,
      ...(typeof rule.soundId === 'string' && rule.soundId ? { soundId: rule.soundId } : {}),
    };
  }
  return {
    enabled: raw?.enabled !== false,
    volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : DEFAULT_SOUND_SETTINGS.volume,
    defaultSoundId:
      typeof raw?.defaultSoundId === 'string' && raw.defaultSoundId ? raw.defaultSoundId : FALLBACK_SOUND_ID,
    channels,
  };
}

/**
 * Melyik hang szóljon ennél a streamernél? `null` = néma értesítés.
 * Ha a választott saját hangot közben törölték, az alapértelmezettre, végül a csengőre esik vissza.
 */
export function soundForChannel(
  settings: SoundSettings,
  login: string,
  exists: (soundId: string) => boolean,
): string | null {
  if (!settings.enabled) return null;
  const rule = settings.channels[login.toLowerCase()];
  if (!rule?.sound) return null;
  for (const candidate of [rule.soundId, settings.defaultSoundId]) {
    if (candidate && (isBuiltinSound(candidate) || exists(candidate))) return candidate;
  }
  return FALLBACK_SOUND_ID;
}

/** Egy streamer hangszabályának módosítása (új objektumot ad vissza). */
export function withChannelRule(
  settings: SoundSettings,
  login: string,
  change: Partial<ChannelSoundRule>,
): SoundSettings {
  const key = login.toLowerCase();
  const current = settings.channels[key] ?? { sound: false };
  const next: ChannelSoundRule = { ...current, ...change };
  if (!next.soundId) delete next.soundId;
  const channels = { ...settings.channels };
  if (!next.sound && !next.soundId) delete channels[key];
  else channels[key] = next;
  return { ...settings, channels };
}
