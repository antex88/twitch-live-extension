import { describe, expect, it, vi } from 'vitest';
import { buildAuthorizeUrl, OAuthError, parseAuthorizeRedirect, refreshAccessToken, validateToken } from './twitch-oauth';

const REDIRECT = 'https://abc.chromiumapp.org/';

describe('buildAuthorizeUrl', () => {
  it('PKCE-paraméterekkel, client secret nélkül építi fel az URL-t', () => {
    const url = new URL(
      buildAuthorizeUrl({ clientId: 'cid', redirectUri: REDIRECT, scopes: ['user:read:follows'], state: 'st', codeChallenge: 'ch' }),
    );
    expect(url.origin + url.pathname).toBe('https://id.twitch.tv/oauth2/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'cid',
      redirect_uri: REDIRECT,
      response_type: 'code',
      scope: 'user:read:follows',
      state: 'st',
      code_challenge: 'ch',
      code_challenge_method: 'S256',
    });
    expect(url.search).not.toContain('secret');
  });
});

describe('parseAuthorizeRedirect', () => {
  it('visszaadja a code-ot', () => {
    expect(parseAuthorizeRedirect(`${REDIRECT}?code=abc&scope=x&state=st`, 'st')).toBe('abc');
  });

  it('eltérő state esetén elutasít (CSRF védelem)', () => {
    expect(() => parseAuthorizeRedirect(`${REDIRECT}?code=abc&state=mas`, 'st')).toThrow(OAuthError);
  });

  it('a felhasználó általi elutasítást érthető hibává alakítja', () => {
    expect(() => parseAuthorizeRedirect(`${REDIRECT}?error=access_denied&state=st`, 'st')).toThrow(/megszakítottad/);
  });
});

describe('token-végpontok', () => {
  it('a refresh kérés client secret nélkül megy', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ access_token: 'a', refresh_token: 'r2', expires_in: 100, token_type: 'bearer' })),
    );
    await refreshAccessToken(fetchFn, { clientId: 'cid', refreshToken: 'r1' });
    const body = String(fetchFn.mock.calls[0]?.[1]?.body);
    expect(body).toBe('client_id=cid&grant_type=refresh_token&refresh_token=r1');
  });

  it('a szerver hibaüzenetét és státuszát továbbadja', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ status: 400, message: 'Invalid refresh token' }), { status: 400 }),
    );
    await expect(refreshAccessToken(fetchFn, { clientId: 'c', refreshToken: 'x' })).rejects.toMatchObject({
      message: 'Invalid refresh token',
      status: 400,
    });
  });

  it('validateToken 401-re null-t ad', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 401 }));
    expect(await validateToken(fetchFn, 'tok')).toBeNull();
    expect(fetchFn.mock.calls[0]?.[1]?.headers).toEqual({ Authorization: 'OAuth tok' });
  });
});
