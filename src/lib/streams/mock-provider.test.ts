import { describe, expect, it } from 'vitest';
import { createMockProvider, getMockStreams, MOCK_TOGGLING_LOGIN } from './mock-provider';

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

describe('mock követett csatornák', () => {
  it('minden mock streamer követett, akkor is, ha épp nem él', async () => {
    const odd = 60_000; // páratlan perc: a váltakozó streamer nem él
    const provider = createMockProvider(() => odd);
    const live = (await provider.getLiveFollowedStreams()).map((s) => s.userLogin);
    const follows = (await provider.getFollowedChannels()).map((c) => c.login);
    expect(live).not.toContain(MOCK_TOGGLING_LOGIN);
    expect(follows).toContain(MOCK_TOGGLING_LOGIN);
  });
});
