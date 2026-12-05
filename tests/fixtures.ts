import type { LiveStream } from '@/lib/types';

export function makeStream(overrides: Partial<LiveStream> = {}): LiveStream {
  return {
    id: 'stream-1',
    userId: 'user-1',
    userLogin: 'teszt_elek',
    userName: 'Teszt_Elek',
    title: 'Teszt adás',
    gameName: 'Just Chatting',
    viewerCount: 100,
    startedAt: '2026-12-05T10:00:00.000Z',
    thumbnailUrl: 'https://static-cdn.jtvnw.net/previews-ttv/live_user_teszt_elek-{width}x{height}.jpg',
    profileImageUrl: 'https://static-cdn.jtvnw.net/jtv_user_pictures/teszt.png',
    ...overrides,
  };
}
