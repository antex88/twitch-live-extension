import { storage } from 'wxt/utils/storage';
import type { TwitchCredentials } from '../streams/twitch-provider';
import type { HelixUser } from '../twitch/helix';
import { createCodeChallenge, randomString } from './pkce';
import {
  buildAuthorizeUrl,
  exchangeCode,
  OAuthError,
  parseAuthorizeRedirect,
  refreshAccessToken,
  revokeToken,
  validateToken,
  type TokenResponse,
} from './twitch-oauth';

/** A bejelentkezett felhasználó publikus adatai – a popup ezt jeleníti meg. */
export interface TwitchUser {
  id: string;
  login: string;
  displayName: string;
  profileImageUrl: string;
}

/** A tárolt munkamenet. Csak a háttérfolyamat olvassa; a popup a `twitchUserItem`-et látja. */
export interface AuthSession {
  accessToken: string;
  refreshToken: string | null;
  /** Lejárat (epoch ms). */
  expiresAt: number;
  scopes: string[];
  user: TwitchUser;
  lastValidatedAt: number;
}

/**
 * `local:` tároló: a bejelentkezés túléli a böngésző újraindítását.
 * A chrome.storage csak a bővítmény számára érhető el, weboldalak nem látják.
 */
export const authSessionItem = storage.defineItem<AuthSession | null>('local:twitchAuth', {
  fallback: null,
});

export const twitchUserItem = storage.defineItem<TwitchUser | null>('local:twitchUser', {
  fallback: null,
});

/** Ennyivel a lejárat előtt már frissítjük a tokent. */
const REFRESH_MARGIN_MS = 5 * 60_000;
/** A Twitch előírja az óránkénti token-ellenőrzést. */
const VALIDATE_INTERVAL_MS = 60 * 60_000;

export interface AuthDeps {
  clientId: string;
  redirectUri: string;
  scopes: readonly string[];
  /** `browser.identity.launchWebAuthFlow` – a visszakapott átirányítási URL-lel tér vissza. */
  launchWebAuthFlow: (url: string) => Promise<string | undefined>;
  fetchFn?: typeof fetch;
  now?: () => number;
}

export interface AuthManager {
  login(): Promise<TwitchUser>;
  logout(): Promise<void>;
  /** Érvényes hozzáférés (szükség esetén frissít/ellenőriz), vagy null, ha nincs bejelentkezve. */
  getCredentials(): Promise<TwitchCredentials | null>;
  /** Az API 401-et adott: kényszerített frissítés. null, ha újra be kell jelentkezni. */
  handleUnauthorized(): Promise<TwitchCredentials | null>;
}

export function createAuthManager(deps: AuthDeps): AuthManager {
  const fetchFn = deps.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const now = deps.now ?? Date.now;

  function toCredentials(s: AuthSession): TwitchCredentials {
    return { clientId: deps.clientId, accessToken: s.accessToken, userId: s.user.id };
  }

  function sessionFromTokens(tokens: TokenResponse, user: TwitchUser, prev?: AuthSession): AuthSession {
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? prev?.refreshToken ?? null,
      expiresAt: now() + tokens.expires_in * 1000,
      scopes: tokens.scope ?? prev?.scopes ?? [],
      user,
      lastValidatedAt: now(),
    };
  }

  async function saveSession(session: AuthSession | null) {
    await Promise.all([authSessionItem.setValue(session), twitchUserItem.setValue(session?.user ?? null)]);
  }

  async function fetchUser(accessToken: string): Promise<TwitchUser> {
    const res = await fetchFn('https://api.twitch.tv/helix/users', {
      headers: { 'Client-Id': deps.clientId, Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) throw new OAuthError(`Felhasználói adatok lekérése sikertelen: HTTP ${res.status}`, res.status);
    const user = ((await res.json()) as { data: HelixUser[] }).data[0];
    if (!user) throw new OAuthError('A Twitch nem adott vissza felhasználót.');
    return {
      id: user.id,
      login: user.login,
      displayName: user.display_name,
      profileImageUrl: user.profile_image_url,
    };
  }

  /**
   * Nyilvános kliensnél a refresh token egyszer használatos, ezért két párhuzamos
   * frissítés kiléptetné a felhasználót – a frissítést sorosítjuk.
   */
  let refreshInFlight: Promise<AuthSession | null> | null = null;

  function refresh(session: AuthSession): Promise<AuthSession | null> {
    refreshInFlight ??= (async () => {
      if (!session.refreshToken) {
        await saveSession(null);
        return null;
      }
      try {
        const tokens = await refreshAccessToken(fetchFn, {
          clientId: deps.clientId,
          refreshToken: session.refreshToken,
        });
        const next = sessionFromTokens(tokens, session.user, session);
        await saveSession(next);
        return next;
      } catch (err) {
        // 400/401: a refresh token érvénytelen → újra be kell jelentkezni.
        // Hálózati hiba esetén megtartjuk a munkamenetet, és továbbdobjuk a hibát.
        if (err instanceof OAuthError && (err.status === 400 || err.status === 401)) {
          await saveSession(null);
          return null;
        }
        throw err;
      }
    })().finally(() => {
      refreshInFlight = null;
    });
    return refreshInFlight;
  }

  return {
    async login() {
      const verifier = randomString(48);
      const state = randomString(16);
      const url = buildAuthorizeUrl({
        clientId: deps.clientId,
        redirectUri: deps.redirectUri,
        scopes: deps.scopes,
        state,
        codeChallenge: await createCodeChallenge(verifier),
      });

      let redirect: string | undefined;
      try {
        redirect = await deps.launchWebAuthFlow(url);
      } catch (err) {
        // Pl. „The user did not approve access.” / „Authorization page could not be loaded.”
        const msg = err instanceof Error ? err.message : String(err);
        throw new OAuthError(
          /did not approve|cancel/i.test(msg)
            ? 'A bejelentkezést megszakítottad.'
            : `A Twitch bejelentkezési oldala nem nyílt meg (${msg}). Ellenőrizd a Client ID-t és az átirányítási URL-t.`,
        );
      }
      if (!redirect) throw new OAuthError('A bejelentkezési ablak bezárult.');
      let code: string;
      try {
        code = parseAuthorizeRedirect(redirect, state);
      } catch (err) {
        // A leggyakoribb beállítási hiba: a Twitch-konzolban regisztrált URL nem egyezik pontosan.
        if (err instanceof OAuthError && /redirect/i.test(err.message)) {
          throw new OAuthError(
            `${err.message} – a Twitch-konzolban (OAuth Redirect URLs) pontosan ez szerepeljen: ${deps.redirectUri}`,
          );
        }
        throw err;
      }

      const tokens = await exchangeCode(fetchFn, {
        clientId: deps.clientId,
        code,
        codeVerifier: verifier,
        redirectUri: deps.redirectUri,
      });
      const user = await fetchUser(tokens.access_token);
      await saveSession(sessionFromTokens(tokens, user));
      return user;
    },

    async logout() {
      const session = await authSessionItem.getValue();
      await saveSession(null);
      if (session) {
        // A visszavonás hibája nem akadályozza a helyi kijelentkezést.
        await revokeToken(fetchFn, deps.clientId, session.accessToken).catch(() => undefined);
      }
    },

    async getCredentials() {
      let session = await authSessionItem.getValue();
      if (!session) return null;

      if (session.expiresAt - now() < REFRESH_MARGIN_MS) {
        session = await refresh(session);
        return session && toCredentials(session);
      }

      if (now() - session.lastValidatedAt >= VALIDATE_INTERVAL_MS) {
        const valid = await validateToken(fetchFn, session.accessToken);
        if (!valid) {
          session = await refresh(session);
          return session && toCredentials(session);
        }
        session = {
          ...session,
          lastValidatedAt: now(),
          expiresAt: now() + valid.expires_in * 1000,
          scopes: valid.scopes,
        };
        await authSessionItem.setValue(session);
      }

      return toCredentials(session);
    },

    async handleUnauthorized() {
      const session = await authSessionItem.getValue();
      if (!session) return null;
      const next = await refresh(session);
      return next && toCredentials(next);
    },
  };
}
