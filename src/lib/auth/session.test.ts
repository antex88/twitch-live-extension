import { describe, expect, it, vi } from 'vitest';
import { authSessionItem, createAuthManager, twitchUserItem, type AuthSession } from './session';

const REDIRECT = 'https://abc.chromiumapp.org/';
const T0 = 1_000_000_000_000;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const user = { id: '42', login: 'en', displayName: 'Én', profileImageUrl: 'https://p/en.png' };

function session(overrides: Partial<AuthSession> = {}): AuthSession {
  return {
    accessToken: 'acc',
    refreshToken: 'ref',
    expiresAt: T0 + 4 * 3600_000,
    scopes: ['user:read:follows'],
    user,
    lastValidatedAt: T0,
    ...overrides,
  };
}

function manager(fetchFn: typeof fetch, launch = vi.fn<(url: string) => Promise<string | undefined>>(), now = () => T0) {
  return createAuthManager({
    clientId: 'cid',
    redirectUri: REDIRECT,
    scopes: ['user:read:follows'],
    launchWebAuthFlow: launch,
    fetchFn,
    now,
  });
}

describe('AuthManager.login', () => {
  it('PKCE-vel bejelentkezik, tokent cserél és elmenti a felhasználót', async () => {
    const launch = vi.fn(async (url: string) => {
      const state = new URL(url).searchParams.get('state');
      return `${REDIRECT}?code=kod&state=${state}`;
    });
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ access_token: 'acc', refresh_token: 'ref', expires_in: 14400, scope: ['user:read:follows'], token_type: 'bearer' }))
      .mockResolvedValueOnce(json({ data: [{ id: '42', login: 'en', display_name: 'Én', profile_image_url: 'https://p/en.png' }] }));

    const result = await manager(fetchFn, launch).login();

    expect(result).toEqual(user);
    const tokenBody = new URLSearchParams(String(fetchFn.mock.calls[0]?.[1]?.body));
    expect(tokenBody.get('code')).toBe('kod');
    expect(tokenBody.get('code_verifier')).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
    expect(tokenBody.has('client_secret')).toBe(false);
    expect(await authSessionItem.getValue()).toMatchObject({ accessToken: 'acc', refreshToken: 'ref', expiresAt: T0 + 14400_000 });
    expect(await twitchUserItem.getValue()).toEqual(user);
  });

  it('redirect-eltérésnél kiírja a regisztrálandó pontos URL-t', async () => {
    const launch = vi.fn(async (url: string) => {
      const state = new URL(url).searchParams.get('state');
      return `${REDIRECT}?error=redirect_mismatch&error_description=Parameter+redirect_uri+does+not+match+registered+URI&state=${state}`;
    });
    await expect(manager(vi.fn(), launch).login()).rejects.toThrow(REDIRECT);
  });

  it('a Chrome angol hibaüzenetét érthető magyar üzenetre fordítja', async () => {
    const launch = vi.fn().mockRejectedValue(new Error('The user did not approve access.'));
    await expect(manager(vi.fn(), launch).login()).rejects.toThrow('A bejelentkezést megszakítottad.');
  });

  it('ha a felhasználó bezárja az ablakot, hibát ad és nem ment semmit', async () => {
    const launch = vi.fn().mockResolvedValue(undefined);
    await expect(manager(vi.fn(), launch).login()).rejects.toThrow();
    expect(await authSessionItem.getValue()).toBeNull();
  });
});

describe('AuthManager.getCredentials', () => {
  it('bejelentkezés nélkül null', async () => {
    expect(await manager(vi.fn()).getCredentials()).toBeNull();
  });

  it('érvényes tokennél nem hív hálózatot', async () => {
    await authSessionItem.setValue(session());
    const fetchFn = vi.fn<typeof fetch>();
    expect(await manager(fetchFn).getCredentials()).toEqual({ clientId: 'cid', accessToken: 'acc', userId: '42' });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('lejárat közelében frissít, és az új (egyszer használatos) refresh tokent menti', async () => {
    await authSessionItem.setValue(session({ expiresAt: T0 + 60_000 }));
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      json({ access_token: 'acc2', refresh_token: 'ref2', expires_in: 14400, token_type: 'bearer' }),
    );
    const creds = await manager(fetchFn).getCredentials();
    expect(creds?.accessToken).toBe('acc2');
    expect((await authSessionItem.getValue())?.refreshToken).toBe('ref2');
  });

  it('párhuzamos hívásoknál csak egyszer frissít', async () => {
    await authSessionItem.setValue(session({ expiresAt: T0 }));
    const fetchFn = vi.fn<typeof fetch>().mockImplementation(async () =>
      json({ access_token: 'acc2', refresh_token: 'ref2', expires_in: 14400, token_type: 'bearer' }),
    );
    const m = manager(fetchFn);
    await Promise.all([m.getCredentials(), m.getCredentials(), m.handleUnauthorized()]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('érvénytelen refresh tokennél kijelentkeztet', async () => {
    await authSessionItem.setValue(session({ expiresAt: T0 }));
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(json({ status: 400, message: 'Invalid refresh token' }, 400));
    expect(await manager(fetchFn).getCredentials()).toBeNull();
    expect(await authSessionItem.getValue()).toBeNull();
    expect(await twitchUserItem.getValue()).toBeNull();
  });

  it('hálózati hibánál megtartja a munkamenetet és továbbdobja a hibát', async () => {
    await authSessionItem.setValue(session({ expiresAt: T0 }));
    const fetchFn = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(manager(fetchFn).getCredentials()).rejects.toThrow('Failed to fetch');
    expect(await authSessionItem.getValue()).not.toBeNull();
  });

  it('óránként ellenőrzi a tokent (/oauth2/validate)', async () => {
    await authSessionItem.setValue(session({ lastValidatedAt: T0 - 3600_000 }));
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      json({ client_id: 'cid', login: 'en', user_id: '42', scopes: ['user:read:follows'], expires_in: 7200 }),
    );
    await manager(fetchFn).getCredentials();
    expect(String(fetchFn.mock.calls[0]?.[0])).toBe('https://id.twitch.tv/oauth2/validate');
    expect((await authSessionItem.getValue())?.lastValidatedAt).toBe(T0);
  });
});

describe('AuthManager.logout', () => {
  it('törli a munkamenetet és visszavonja a tokent', async () => {
    await authSessionItem.setValue(session());
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
    await manager(fetchFn).logout();
    expect(await authSessionItem.getValue()).toBeNull();
    expect(String(fetchFn.mock.calls[0]?.[0])).toBe('https://id.twitch.tv/oauth2/revoke');
  });

  it('a visszavonás hibája nem akadályozza a kijelentkezést', async () => {
    await authSessionItem.setValue(session());
    await manager(vi.fn<typeof fetch>().mockRejectedValue(new Error('offline'))).logout();
    expect(await authSessionItem.getValue()).toBeNull();
  });
});
