import { describe, expect, it } from 'vitest';
import {
  createMemoryBackend,
  createSoundLibrary,
  MAX_SOUND_BYTES,
  MAX_SOUNDS,
  soundNameFrom,
  SoundValidationError,
  validateSoundFile,
} from './library';

function audioFile(name: string, size = 1000, type = 'audio/mpeg') {
  return new File([new Uint8Array(size)], name, { type });
}

describe('saját hangok tára', () => {
  it('hozzáad, listáz, átnevez és töröl', async () => {
    let n = 0;
    const lib = createSoundLibrary(createMemoryBackend(), () => String(++n));
    const info = await lib.add(audioFile('my_cool_sound.mp3'));
    expect(info).toMatchObject({ id: 'custom:1', name: 'my cool sound', type: 'audio/mpeg', size: 1000 });
    expect(await lib.blob('custom:1')).not.toBeNull();

    await lib.rename('custom:1', '  Riasztó  ');
    expect((await lib.list()).map((s) => s.name)).toEqual(['Riasztó']);

    await lib.remove('custom:1');
    expect(await lib.list()).toEqual([]);
    expect(await lib.blob('custom:1')).toBeNull();
  });

  it('nem hangfájlt, üres és túl nagy fájlt elutasít', () => {
    expect(() => validateSoundFile({ name: 'kep.png', type: 'image/png', size: 10 }, 0)).toThrow(
      SoundValidationError,
    );
    expect(() => validateSoundFile({ name: 'a.mp3', type: 'audio/mpeg', size: 0 }, 0)).toThrow(/üres/);
    expect(() => validateSoundFile({ name: 'a.mp3', type: 'audio/mpeg', size: MAX_SOUND_BYTES + 1 }, 0)).toThrow(
      /túl nagy/,
    );
    expect(() => validateSoundFile({ name: 'a.mp3', type: 'audio/mpeg', size: 10 }, MAX_SOUNDS)).toThrow(
      /Legfeljebb/,
    );
  });

  it('MIME-típus nélkül a kiterjesztés alapján is elfogad', () => {
    expect(() => validateSoundFile({ name: 'hang.OGG', type: '', size: 10 }, 0)).not.toThrow();
  });

  it('a megjelenített név a fájlnévből jön', () => {
    expect(soundNameFrom('ding_dong.wav')).toBe('ding dong');
    expect(soundNameFrom('.mp3')).toBe('Saját hang');
  });
});
