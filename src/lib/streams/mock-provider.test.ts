import { describe, expect, it } from 'vitest';
import { getMockStreams, MOCK_TOGGLING_LOGIN } from './mock-provider';

describe('mock provider', () => {
  it('legalább 4 streamert ad, minden szükséges mezővel', () => {
    const streams = getMockStreams(0);
    expect(streams.length).toBeGreaterThanOrEqual(4);
    for (const s of streams) {
      expect(s.userName && s.title && s.gameName && s.thumbnailUrl && s.profileImageUrl).toBeTruthy();
      expect(s.viewerCount).toBeGreaterThanOrEqual(0);
    }
  });

  it('egy streamer percenként váltakozva él / nem él (értesítés teszteléséhez)', () => {
    const even = getMockStreams(0).map((s) => s.userLogin);
    const odd = getMockStreams(60_000).map((s) => s.userLogin);
    expect(even).toContain(MOCK_TOGGLING_LOGIN);
    expect(odd).not.toContain(MOCK_TOGGLING_LOGIN);
  });

  it('a bélyegképek a bővítménybe csomagolt PNG-k (értesítésben is megjeleníthetők)', () => {
    for (const s of getMockStreams(0)) expect(s.thumbnailUrl).toBe(`/mock/${s.userLogin}.png`);
  });
});
