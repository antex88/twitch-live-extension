import { useCallback, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { isTwitchConfigured } from '@/lib/auth/config';
import { twitchUserItem, type TwitchUser } from '@/lib/auth/session';
import type { AuthResponse, RuntimeMessage } from '@/lib/messages';

export interface TwitchAuthState {
  /** Van-e Client ID beállítva (különben mock mód). */
  configured: boolean;
  user: TwitchUser | null;
  busy: boolean;
  error: string | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

export function useTwitchAuth(): TwitchAuthState {
  const [user, setUser] = useState<TwitchUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void twitchUserItem.getValue().then(setUser);
    return twitchUserItem.watch(setUser);
  }, []);

  const send = useCallback(async (type: 'login' | 'logout') => {
    setBusy(true);
    setError(null);
    try {
      // A bejelentkezés a háttérben fut: a Twitch-ablak megnyílásakor a popup
      // bezárulhat, de a folyamat ettől függetlenül befejeződik.
      const res = (await browser.runtime.sendMessage({ type } satisfies RuntimeMessage)) as
        | AuthResponse
        | undefined;
      if (res && !res.ok) setError(res.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, []);

  return {
    configured: isTwitchConfigured(),
    user,
    busy,
    error,
    login: useCallback(() => send('login'), [send]),
    logout: useCallback(() => send('logout'), [send]),
  };
}
