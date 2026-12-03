import { base32Decode, base32Encode, hashRecovery, matchStep, newRecoveryCodes, seal, totp, unseal } from './totp';

describe('TOTP (RFC 6238)', () => {
  // RFC 6238 Appendix B, SHA-1, secret "12345678901234567890"; reference values truncated to 6 digits.
  const secret = Buffer.from('12345678901234567890');
  it.each([[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037']])(
    'matches the RFC test vector at t=%i', (t, code) => {
      expect(totp(secret, Math.floor(t / 30))).toBe(code);
    });

  it('accepts one step of drift and nothing beyond', () => {
    const t = 1111111109 * 1000;
    expect(matchStep(secret, '081804', t)).toBe(Math.floor(1111111109 / 30));
    expect(matchStep(secret, '081804', t + 30_000)).not.toBeNull();
    expect(matchStep(secret, '081804', t + 90_000)).toBeNull();
    expect(matchStep(secret, '12345', t)).toBeNull();
    expect(matchStep(secret, 'abcdef', t)).toBeNull();
  });

  it('base32 round-trips (RFC 4648 vector)', () => {
    expect(base32Encode(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
    expect(base32Decode('MZXW6YTBOI').toString()).toBe('foobar');
    expect(base32Decode('mzxw 6ytb-oi').toString()).toBe('foobar');
  });

  it('seals secrets with AES-GCM and detects tampering', () => {
    process.env.AUTH_JWT_SECRET = 'unit-secret-'.padEnd(40, 'x');
    const s = seal(secret);
    expect(s).not.toContain(secret.toString('base64url'));
    expect(unseal(s).equals(secret)).toBe(true);
    const parts = s.split('.'); parts[3] = Buffer.from('tampered').toString('base64url');
    expect(() => unseal(parts.join('.'))).toThrow();
  });

  it('makes ten distinct recovery codes, hashed independent of dashes and case', () => {
    const codes = newRecoveryCodes();
    expect(new Set(codes).size).toBe(10);
    expect(codes[0]).toMatch(/^[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/);
    expect(hashRecovery(codes[0])).toBe(hashRecovery(codes[0].toLowerCase().replace(/-/g, ' ')));
  });
});
