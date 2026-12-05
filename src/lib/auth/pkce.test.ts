import { describe, expect, it } from 'vitest';
import { base64UrlEncode, createCodeChallenge, randomString } from './pkce';

describe('PKCE', () => {
  it('az RFC 7636 B. függelék példájával egyező code_challenge-et ad', async () => {
    expect(await createCodeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('URL-biztos base64-et készít kitöltés nélkül', () => {
    expect(base64UrlEncode(new Uint8Array([251, 255, 191]))).toBe('-_-_');
  });

  it('véletlen, elég hosszú, egyedi értékeket ad', () => {
    const a = randomString(48);
    expect(a).toMatch(/^[A-Za-z0-9_-]{64}$/);
    expect(randomString(48)).not.toBe(a);
  });
});
