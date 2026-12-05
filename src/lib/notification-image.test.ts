import { describe, expect, it } from 'vitest';
import { blobToDataUrl, composeAvatarIcon, coverRect } from './notification-image';

describe('coverRect', () => {
  it('szélesebb forrásnál a két oldalát vágja le', () => {
    expect(coverRect(400, 100, 200, 100)).toEqual({ sx: 100, sy: 0, sw: 200, sh: 100 });
  });

  it('magasabb forrásnál a tetejét és alját vágja le (négyzetes profilkép)', () => {
    expect(coverRect(100, 200, 50, 50)).toEqual({ sx: 0, sy: 50, sw: 100, sh: 100 });
  });
});

describe('blobToDataUrl', () => {
  it('base64 data URL-t készít', async () => {
    const url = await blobToDataUrl(new Blob(['hi'], { type: 'image/png' }));
    expect(url).toBe('data:image/png;base64,aGk=');
  });
});

describe('composeAvatarIcon', () => {
  it('OffscreenCanvas nélkül (pl. tesztkörnyezet) null-t ad, így az értesítés alap ikonra esik vissza', async () => {
    expect(await composeAvatarIcon({ avatarUrl: '', initials: 'AB' })).toBeNull();
  });
});
