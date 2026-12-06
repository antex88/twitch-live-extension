import { describe, expect, it, vi } from 'vitest';
import { AuthRequiredError } from './provider';
import { createTwitchProvider } from './twitch-provider';

const creds = { clientId: 'cid', accessToken: 'tok', userId: '42' };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const helixStream = (id: string, user: string) => ({
  id,
  user_id: `u${id}`,
  user_login: user,
  user_name: user.toUpperCase(),
  game_id: '1',
  game_name: 'Celeste',
  type: 'live',
  title: 'cím',
  viewer_count: 7,
  started_at: '2026-12-05T10:00:00Z',
  language: 'hu',
  thumbnail_url: 'https://x/{width}x{height}.jpg',
  tags: [],
  is_mature: false,
});

describe('createTwitchProvider', () => {
  it('bejelentkezés nélkül AuthRequiredError-t dob', async () => {
    const provider = createTwitchProvider({ getCredentials: async () => null, fetchFn: vi.fn() });
    await expect(provider.getLiveFollowedStreams()).rejects.toBeInstanceOf(AuthRequiredError);
  });

  it('lapoz a /streams/followed végponton és profilképet csatol', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: [helixStream('1', 'aa')], pagination: { cursor: 'c1' } }))
      .mockResolvedValueOnce(json({ data: [helixStream('2', 'bb')], pagination: {} }))
      .mockResolvedValueOnce(
        json({ data: [{ id: 'u1', login: 'aa', display_name: 'AA', profile_image_url: 'https://p/aa.png' }] }),
      );

    const streams = await createTwitchProvider({ getCredentials: async () => creds, fetchFn }).getLiveFollowedStreams();

    expect(streams.map((s) => s.id)).toEqual(['1', '2']);
    expect(streams[0]?.profileImageUrl).toBe('https://p/aa.png');
    expect(streams[1]?.profileImageUrl).toBe('');

    const [firstUrl, init] = fetchFn.mock.calls[0]!;
    expect(String(firstUrl)).toContain('/helix/streams/followed?user_id=42');
    expect(String(fetchFn.mock.calls[1]?.[0])).toContain('after=c1');
    expect(init?.headers).toMatchObject({ 'Client-Id': 'cid', Authorization: 'Bearer tok' });
  });

  it('401 esetén, ha a frissítés sem sikerül, AuthRequiredError', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(json({}, 401));
    const onUnauthorized = vi.fn().mockResolvedValue(null);
    await expect(
      createTwitchProvider({ getCredentials: async () => creds, onUnauthorized, fetchFn }).getLiveFollowedStreams(),
    ).rejects.toBeInstanceOf(AuthRequiredError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('401 után frissített tokennel egyszer újrapróbálja a kérést', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json({ data: [], pagination: {} }));
    const onUnauthorized = vi.fn().mockResolvedValue({ ...creds, accessToken: 'uj' });

    const streams = await createTwitchProvider({ getCredentials: async () => creds, onUnauthorized, fetchFn })
      .getLiveFollowedStreams();

    expect(streams).toEqual([]);
    expect(fetchFn.mock.calls[1]?.[1]?.headers).toMatchObject({ Authorization: 'Bearer uj' });
  });
});

describe('getFollowedChannels', () => {
  it('lapozva lekéri az összes követett csatornát profilképpel', async () => {
    const follow = (id: string, login: string) => ({
      broadcaster_id: id,
      broadcaster_login: login,
      broadcaster_name: login.toUpperCase(),
      followed_at: '2026-01-01T00:00:00Z',
    });
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: [follow('1', 'aa')], pagination: { cursor: 'c1' } }))
      .mockResolvedValueOnce(json({ data: [follow('2', 'bb')], pagination: {} }))
      .mockResolvedValueOnce(
        json({ data: [{ id: '2', login: 'bb', display_name: 'BB', profile_image_url: 'https://p/bb.png' }] }),
      );

    const channels = await createTwitchProvider({ getCredentials: async () => creds, fetchFn }).getFollowedChannels();

    expect(channels).toEqual([
      { id: '1', login: 'aa', name: 'AA', profileImageUrl: '' },
      { id: '2', login: 'bb', name: 'BB', profileImageUrl: 'https://p/bb.png' },
    ]);
    expect(String(fetchFn.mock.calls[0]?.[0])).toContain('/helix/channels/followed?user_id=42');
    expect(String(fetchFn.mock.calls[1]?.[0])).toContain('after=c1');
    expect(String(fetchFn.mock.calls[2]?.[0])).toContain('/helix/users?id=1&id=2');
  });
});
