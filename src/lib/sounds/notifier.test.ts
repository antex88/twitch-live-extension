import { describe, expect, it, vi } from 'vitest';
import { createSoundNotifier, SOUND_COOLDOWN_MS } from './notifier';
import { DEFAULT_SOUND_SETTINGS, withChannelRule } from './settings';

function setup(settings = DEFAULT_SOUND_SETTINGS, customIds: string[] = []) {
  let time = 1_000_000;
  const send = vi.fn().mockResolvedValue(undefined);
  const ensureOffscreen = vi.fn().mockResolvedValue(undefined);
  const play = createSoundNotifier({
    getSettings: async () => settings,
    customSoundIds: async () => customIds,
    ensureOffscreen,
    send,
    now: () => time,
  });
  return { play, send, ensureOffscreen, advance: (ms: number) => (time += ms) };
}

describe('createSoundNotifier', () => {
  it('nem bejelölt streamernél nem szól és nem is nyit offscreen dokumentumot', async () => {
    const { play, send, ensureOffscreen } = setup();
    expect(await play('valaki')).toBeNull();
    expect(send).not.toHaveBeenCalled();
    expect(ensureOffscreen).not.toHaveBeenCalled();
  });

  it('bejelölt streamernél elküldi a lejátszási kérést a hangerővel', async () => {
    const settings = withChannelRule({ ...DEFAULT_SOUND_SETTINGS, volume: 0.5 }, 'valaki', {
      sound: true,
      soundId: 'custom:x',
    });
    const { play, send, ensureOffscreen } = setup(settings, ['custom:x']);
    expect(await play('Valaki')).toBe('custom:x');
    expect(ensureOffscreen).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ type: 'play-sound', target: 'offscreen', soundId: 'custom:x', volume: 0.5 });
  });

  it('egyszerre induló streamereknél csak egy hang szól', async () => {
    let settings = withChannelRule(DEFAULT_SOUND_SETTINGS, 'a', { sound: true });
    settings = withChannelRule(settings, 'b', { sound: true });
    const { play, send, advance } = setup(settings);
    await play('a');
    await play('b');
    expect(send).toHaveBeenCalledTimes(1);
    advance(SOUND_COOLDOWN_MS);
    await play('b');
    expect(send).toHaveBeenCalledTimes(2);
  });
});
