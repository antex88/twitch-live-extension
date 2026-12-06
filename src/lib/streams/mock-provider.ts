import { initialsOf } from '../format';
import type { LiveStream } from '../types';
import seeds from './mock-seeds.json';
import type { StreamProvider } from './provider';

/**
 * Mock adatforrás – hálózat nélkül működik, idegen képszolgáltatót nem használ.
 * Bélyegképek: a bővítménybe csomagolt PNG-k (`public/mock/`, `npm run mock-images`),
 * profilképek: helyben generált SVG monogramok.
 */
interface MockSeed {
  login: string;
  name: string;
  title: string;
  game: string;
  viewers: number;
  /** Hány perce megy az adás. */
  minutesLive: number;
  colors: string[];
}

const SEEDS: MockSeed[] = seeds;

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function mockAvatar(initials: string, from: string, to: string): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
      <rect width="96" height="96" fill="url(#g)"/>
      <text x="48" y="60" font-family="system-ui,sans-serif" font-size="36" font-weight="700"
        fill="#fff" text-anchor="middle">${initials}</text></svg>`,
  );
}

/** Ez a streamer páros percekben él, páratlanban nem – így tesztelhető az értesítés és a lista frissülése. */
export const MOCK_TOGGLING_LOGIN = 'turbo_teknos';

function seedToStream(seed: MockSeed, index: number, now: number): LiveStream {
  // Enyhe nézőszám-ingadozás, hogy látszódjon a frissítés.
  const wobble = Math.round(Math.sin(now / 60_000 + index) * seed.viewers * 0.03);
  const [from = '#7c3aed', to = '#db2777'] = seed.colors;
  return {
    id: `mock-stream-${seed.login}`,
    userId: `mock-user-${index}`,
    userLogin: seed.login,
    userName: seed.name,
    title: seed.title,
    gameName: seed.game,
    viewerCount: Math.max(0, seed.viewers + wobble),
    startedAt: new Date(now - seed.minutesLive * 60_000).toISOString(),
    // Relatív URL: a popupban és a Service Workerben is a bővítmény saját fájljára mutat.
    thumbnailUrl: `/mock/${seed.login}.png`,
    profileImageUrl: mockAvatar(initialsOf(seed.name), from, to),
  };
}

export function getMockStreams(now: number = Date.now()): LiveStream[] {
  const evenMinute = Math.floor(now / 60_000) % 2 === 0;
  return SEEDS.map((seed, i) => seedToStream(seed, i, now)).filter(
    (s) => s.userLogin !== MOCK_TOGGLING_LOGIN || evenMinute,
  );
}

export function createMockProvider(clock: () => number = Date.now): StreamProvider {
  return {
    status: 'mock',
    async getLiveFollowedStreams() {
      return getMockStreams(clock());
    },
    async getFollowedChannels() {
      // Mock: minden seed követett csatorna, akár él épp, akár nem.
      return SEEDS.map((seed) => {
        const [from = '#7c3aed', to = '#db2777'] = seed.colors;
        return {
          id: `mock-user-${seed.login}`,
          login: seed.login,
          name: seed.name,
          profileImageUrl: mockAvatar(initialsOf(seed.name), from, to),
        };
      });
    },
  };
}
