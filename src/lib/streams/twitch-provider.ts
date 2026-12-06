import type { HelixFollowedChannel, HelixPage, HelixStream, HelixUser } from '../twitch/helix';
import { mapHelixStream } from '../twitch/helix';
import type { FollowedChannel, LiveStream } from '../types';
import { AuthRequiredError, type StreamProvider } from './provider';

const HELIX = 'https://api.twitch.tv/helix';

export interface TwitchCredentials {
  /** Publikus Client ID – nem titok, a `.env` fájlból jön. */
  clientId: string;
  accessToken: string;
  userId: string;
}

export interface TwitchProviderDeps {
  getCredentials: () => Promise<TwitchCredentials | null>;
  /** 401 esetén hívjuk: friss hozzáférést ad, vagy null-t, ha újra be kell jelentkezni. */
  onUnauthorized?: () => Promise<TwitchCredentials | null>;
  fetchFn?: typeof fetch;
}

/** Valódi Twitch Helix adatforrás (scope: `user:read:follows`). */
export function createTwitchProvider(deps: TwitchProviderDeps): StreamProvider {
  const fetchFn = deps.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

  /** Egy hívássorozat a Helixhez: 401-nél egyszer frissíti a tokent, utána bejelentkezést kér. */
  async function session() {
    let creds = await deps.getCredentials();
    if (!creds) throw new AuthRequiredError();
    let retried = false;

    async function helix<T>(path: string): Promise<T> {
      const res = await fetchFn(`${HELIX}${path}`, {
        headers: { 'Client-Id': creds!.clientId, Authorization: `Bearer ${creds!.accessToken}` },
      });
      if (res.status === 401) {
        // Egyszer megpróbáljuk frissíteni a tokent, utána újra be kell jelentkezni.
        const next = !retried && deps.onUnauthorized ? await deps.onUnauthorized() : null;
        retried = true;
        if (!next) throw new AuthRequiredError('A Twitch-munkamenet lejárt, jelentkezz be újra.');
        creds = next;
        return helix<T>(path);
      }
      if (res.status === 429) throw new Error('Twitch API: túl sok kérés, később újrapróbálom.');
      if (!res.ok) throw new Error(`Twitch API hiba: HTTP ${res.status}`);
      return (await res.json()) as T;
    }

    /** Lapozás: max. 100 elem / oldal, a `pagination.cursor` alapján. */
    async function paged<T>(path: string, params: Record<string, string>): Promise<T[]> {
      const items: T[] = [];
      let cursor: string | undefined;
      do {
        const query = new URLSearchParams({ ...params, first: '100' });
        if (cursor) query.set('after', cursor);
        const page = await helix<HelixPage<T>>(`${path}?${query}`);
        items.push(...page.data);
        cursor = page.pagination.cursor;
      } while (cursor);
      return items;
    }

    /** Profilképek: GET /helix/users (max. 100 id / kérés). */
    async function avatars(userIds: string[]): Promise<Map<string, string>> {
      const result = new Map<string, string>();
      for (let i = 0; i < userIds.length; i += 100) {
        const ids = userIds.slice(i, i + 100).map((id) => `id=${encodeURIComponent(id)}`);
        const users = await helix<{ data: HelixUser[] }>(`/users?${ids.join('&')}`);
        for (const u of users.data) result.set(u.id, u.profile_image_url);
      }
      return result;
    }

    return { userId: creds.userId, paged, avatars };
  }

  return {
    status: 'connected',
    async getLiveFollowedStreams(): Promise<LiveStream[]> {
      const api = await session();
      const streams = await api.paged<HelixStream>('/streams/followed', { user_id: api.userId });
      const images = await api.avatars(streams.map((s) => s.user_id));
      return streams.map((s) => mapHelixStream(s, images.get(s.user_id)));
    },

    async getFollowedChannels(): Promise<FollowedChannel[]> {
      const api = await session();
      const follows = await api.paged<HelixFollowedChannel>('/channels/followed', { user_id: api.userId });
      const images = await api.avatars(follows.map((f) => f.broadcaster_id));
      return follows.map((f) => ({
        id: f.broadcaster_id,
        login: f.broadcaster_login,
        name: f.broadcaster_name || f.broadcaster_login,
        profileImageUrl: images.get(f.broadcaster_id) ?? '',
      }));
    },
  };
}
