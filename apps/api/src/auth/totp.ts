import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { jwtSecret } from './tokens';

/** RFC 4648 base32 (no padding), the format authenticator apps expect for TOTP secrets. */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error('invalid base32');
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

export const STEP_SEC = 30;
export const currentStep = (nowMs = Date.now()) => Math.floor(nowMs / 1000 / STEP_SEC);

/** RFC 6238 TOTP (HMAC-SHA1, 6 digits), the default every authenticator app supports. */
export function totp(secret: Buffer, step: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', secret).update(msg).digest();
  const off = h[h.length - 1] & 0x0f;
  const bin = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(bin % 1_000_000).padStart(6, '0');
}

/**
 * Returns the matching step within ±window steps (clock drift), or null. The caller must refuse a step
 * at or below the last accepted one, so a code cannot be replayed.
 */
export function matchStep(secret: Buffer, code: string, nowMs = Date.now(), window = 1): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const now = currentStep(nowMs);
  for (let d = -window; d <= window; d++) {
    const expected = Buffer.from(totp(secret, now + d));
    if (timingSafeEqual(expected, Buffer.from(code))) return now + d;
  }
  return null;
}

export function newSecret(): Buffer { return randomBytes(20); }

export function otpauthUrl(secretB32: string, account: string, issuer = 'Q8HUB'): string {
  return `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${secretB32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP_SEC}`;
}

/** AES-256-GCM with a key from MFA_SECRET_KEY (or derived from AUTH_JWT_SECRET). Format "v1.<iv>.<tag>.<ct>". */
function key(): Buffer {
  const k = process.env.MFA_SECRET_KEY;
  return createHash('sha256').update(k && k.length >= 32 ? k : `${jwtSecret()}:mfa-secret`).digest();
}

export function seal(plain: Buffer): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([c.update(plain), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), ct.toString('base64url')].join('.');
}

export function unseal(sealed: string): Buffer {
  const [v, iv, tag, ct] = sealed.split('.');
  if (v !== 'v1' || !iv || !tag || !ct) throw new Error('bad sealed value');
  const d = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'));
  d.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(ct, 'base64url')), d.final()]);
}

/** Ten one-time recovery codes like "7KQ2-M9XD-4TPW" (60 bits each). Only their hashes are stored. */
export function newRecoveryCodes(n = 10): string[] {
  return Array.from({ length: n }, () => {
    const s = base32Encode(randomBytes(8)).slice(0, 12);
    return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
  });
}

export const normalizeRecovery = (c: string) => c.toUpperCase().replace(/[^A-Z2-7]/g, '');
export const hashRecovery = (c: string) => createHash('sha256').update(`recovery:${normalizeRecovery(c)}`).digest('hex');
