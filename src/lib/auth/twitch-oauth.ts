/**
 * A Twitch OAuth végpontjainak hívása (PKCE, nyilvános kliens – client secret nélkül).
 * Dokumentáció: https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/
 */
const ID_BASE = 'https://id.twitch.tv/oauth2';

export class OAuthError extends Error {
  constructor(
    message: string,
    /** HTTP státusz, ha a hiba szerver-válaszból jön. */
    readonly status?: number,
  ) {
    super(message);
    this.name = 'OAuthError';
  }
}

export interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string[];
  token_type: string;
}

export interface ValidateResponse {
  client_id: string;
  login: string;
  user_id: string;
  scopes: string[];
  expires_in: number;
}

export interface AuthorizeParams {
  clientId: string;
  redirectUri: string;
  scopes: readonly string[];
  state: string;
  codeChallenge: string;
  /** A Twitch mindig kérjen megerősítést (pl. fiókváltáshoz). */
  forceVerify?: boolean;
}

export function buildAuthorizeUrl(p: AuthorizeParams): string {
  const params = new URLSearchParams({
    client_id: p.clientId,
    redirect_uri: p.redirectUri,
    response_type: 'code',
    scope: p.scopes.join(' '),
    state: p.state,
    code_challenge: p.codeChallenge,
    code_challenge_method: 'S256',
  });
  if (p.forceVerify) params.set('force_verify', 'true');
  return `${ID_BASE}/authorize?${params}`;
}

/** Az átirányítási URL-ből kiolvassa az authorization code-ot, ellenőrizve a state-et. */
export function parseAuthorizeRedirect(redirectUrl: string, expectedState: string): string {
  const url = new URL(redirectUrl);
  const q = url.searchParams;
  if (q.get('state') !== expectedState) {
    throw new OAuthError('Érvénytelen state – a bejelentkezési válasz elutasítva.');
  }
  const error = q.get('error');
  if (error) {
    const desc = q.get('error_description');
    throw new OAuthError(
      error === 'access_denied' ? 'A bejelentkezést megszakítottad.' : `Twitch-hiba: ${desc ?? error}`,
    );
  }
  const code = q.get('code');
  if (!code) throw new OAuthError('A Twitch nem adott vissza authorization code-ot.');
  return code;
}

async function postForm<T>(fetchFn: typeof fetch, path: string, body: Record<string, string>): Promise<T> {
  const res = await fetchFn(`${ID_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as { message?: string };
      if (data.message) msg = data.message;
    } catch {
      /* nem JSON válasz */
    }
    throw new OAuthError(msg, res.status);
  }
  return (await res.json()) as T;
}

export function exchangeCode(
  fetchFn: typeof fetch,
  p: { clientId: string; code: string; codeVerifier: string; redirectUri: string },
): Promise<TokenResponse> {
  return postForm(fetchFn, '/token', {
    client_id: p.clientId,
    code: p.code,
    code_verifier: p.codeVerifier,
    grant_type: 'authorization_code',
    redirect_uri: p.redirectUri,
  });
}

/** Nyilvános kliensnél a refresh token egyszer használatos: mindig a visszakapott újat kell eltárolni. */
export function refreshAccessToken(
  fetchFn: typeof fetch,
  p: { clientId: string; refreshToken: string },
): Promise<TokenResponse> {
  return postForm(fetchFn, '/token', {
    client_id: p.clientId,
    grant_type: 'refresh_token',
    refresh_token: p.refreshToken,
  });
}

/** null, ha a token érvénytelen (401). A Twitch előírja az óránkénti ellenőrzést. */
export async function validateToken(fetchFn: typeof fetch, accessToken: string): Promise<ValidateResponse | null> {
  const res = await fetchFn(`${ID_BASE}/validate`, {
    headers: { Authorization: `OAuth ${accessToken}` },
  });
  if (res.status === 401) return null;
  if (!res.ok) throw new OAuthError(`Token-ellenőrzés sikertelen: HTTP ${res.status}`, res.status);
  return (await res.json()) as ValidateResponse;
}

export async function revokeToken(fetchFn: typeof fetch, clientId: string, token: string): Promise<void> {
  await fetchFn(`${ID_BASE}/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, token }),
  });
}
