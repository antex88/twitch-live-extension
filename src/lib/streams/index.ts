import type { AuthManager } from '../auth/session';
import { createMockProvider } from './mock-provider';
import type { StreamProvider } from './provider';
import { createTwitchProvider } from './twitch-provider';

export interface ProviderOptions {
  /** Van-e Client ID a `.env`-ben. */
  configured: boolean;
  forceMock: boolean;
  auth: AuthManager;
}

/**
 * Az aktív adatforrás kiválasztása egy helyen:
 * - nincs Client ID vagy WXT_USE_MOCK=true → mock adatok,
 * - egyébként a valódi Twitch Helix API (bejelentkezés nélkül „unauthenticated” állapot).
 */
export function getStreamProvider({ configured, forceMock, auth }: ProviderOptions): StreamProvider {
  if (!configured || forceMock) return createMockProvider();
  return createTwitchProvider({
    getCredentials: () => auth.getCredentials(),
    onUnauthorized: () => auth.handleUnauthorized(),
  });
}

export * from './provider';
