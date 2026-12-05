import type { HelixPage, HelixStream, HelixUser } from '../twitch/helix';
import { mapHelixStream } from '../twitch/helix';
import type { LiveStream } from '../types';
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

/** Valódi Twitch Helix adatforrás: `GET /helix/streams/followed` (scope: `user:read:follows`). */
export function createTwitchProvider(deps: TwitchProviderDeps): StreamProvider {
  const fetchFn = deps.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

  return {
    status: 'connected',
    async getLiveFollowedStreams(): Promise<LiveStream[]> {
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

      // GET /helix/streams/followed – lapozással (max. 100 / oldal)
      const streams: HelixStream[] = [];
      let cursor: string | undefined;
      do {
        const params = new URLSearchParams({ user_id: creds.userId, first: '100' });
        if (cursor) params.set('after', cursor);
        const page = await helix<HelixPage<HelixStream>>(`/streams/followed?${params}`);
        streams.push(...page.data);
        cursor = page.pagination.cursor;
      } while (cursor);

      // Profilképek: GET /helix/users (max. 100 id / kérés)
      const avatars = new Map<string, string>();
      for (let i = 0; i < streams.length; i += 100) {
        const ids = streams.slice(i, i + 100).map((s) => `id=${encodeURIComponent(s.user_id)}`);
        const users = await helix<{ data: HelixUser[] }>(`/users?${ids.join('&')}`);
        for (const u of users.data) avatars.set(u.id, u.profile_image_url);
      }

      return streams.map((s) => mapHelixStream(s, avatars.get(s.user_id)));
    },
  };
}
