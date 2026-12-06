import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SOUND_SETTINGS,
  FALLBACK_SOUND_ID,
  normalizeSoundSettings,
  soundForChannel,
  soundSettingsItem,
  withChannelRule,
} from './settings';

const none = () => false;

describe('hangbeállítások', () => {
  it('alapból egyetlen streamernél sincs hang (néma felugró ablak)', async () => {
    const settings = await soundSettingsItem.getValue();
    expect(settings.channels).toEqual({});
    expect(soundForChannel(settings, 'barki', none)).toBeNull();
  });

  it('bejelölt streamernél az alapértelmezett hang szól', () => {
    const s = withChannelRule(DEFAULT_SOUND_SETTINGS, 'Pixelpilota', { sound: true });
    expect(soundForChannel(s, 'pixelpilota', none)).toBe(DEFAULT_SOUND_SETTINGS.defaultSoundId);
    expect(soundForChannel(s, 'masvalaki', none)).toBeNull();
  });

  it('streamerenként saját hang választható', () => {
    const s = withChannelRule(DEFAULT_SOUND_SETTINGS, 'a', { sound: true, soundId: 'builtin:bell' });
    expect(soundForChannel(s, 'a', none)).toBe('builtin:bell');
  });

  it('a főkapcsoló mindent elnémít', () => {
    const s = withChannelRule({ ...DEFAULT_SOUND_SETTINGS, enabled: false }, 'a', { sound: true });
    expect(soundForChannel(s, 'a', none)).toBeNull();
  });

  it('törölt saját hang helyett az alapértelmezett, majd a csengő szól', () => {
    const s = withChannelRule(
      { ...DEFAULT_SOUND_SETTINGS, defaultSoundId: 'custom:torolt-2' },
      'a',
      { sound: true, soundId: 'custom:torolt-1' },
    );
    expect(soundForChannel(s, 'a', none)).toBe(FALLBACK_SOUND_ID);
    expect(soundForChannel(s, 'a', (id) => id === 'custom:torolt-2')).toBe('custom:torolt-2');
    expect(soundForChannel(s, 'a', () => true)).toBe('custom:torolt-1');
  });

  it('kikapcsoláskor a választott hang megmarad, teljes visszaállításkor törlődik a bejegyzés', () => {
    let s = withChannelRule(DEFAULT_SOUND_SETTINGS, 'a', { sound: true, soundId: 'builtin:ping' });
    s = withChannelRule(s, 'a', { sound: false });
    expect(s.channels.a).toEqual({ sound: false, soundId: 'builtin:ping' });
    s = withChannelRule(s, 'a', { soundId: undefined });
    expect(s.channels).toEqual({});
  });

  it('hibás tárolt értékből is érvényes beállítást ad', () => {
    const s = normalizeSoundSettings({
      volume: 7,
      channels: { BigName: { sound: true }, rossz: null as never },
    } as never);
    expect(s.volume).toBe(1);
    expect(s.enabled).toBe(true);
    expect(s.channels).toEqual({ bigname: { sound: true } });
  });
});
