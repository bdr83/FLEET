import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { normalizePhone } from './phone';

/**
 * Fixed-window request limits for the public auth endpoints (login, OTP, reset, refresh), per client IP
 * and, where the body names one, per account (email or phone). This sits on top of the per-account lockout
 * and OTP attempt limits: those stop guessing one account, this stops spraying many accounts from one place
 * and floods of OTP / reset messages.
 *
 * In memory, per API process: right for the single-instance pilot. Behind several API instances the
 * counters must move to Redis (same interface). [تحقق محلي]
 *
 * Each rule can be tuned without a release: RATE_LIMIT_<RULE>="<count>/<seconds>" (for example
 * RATE_LIMIT_LOGIN_IP="20/60"), "off" turns one rule off. RATE_LIMIT_DISABLED=1 turns all off (browser e2e only).
 */
export interface Rule { count: number; windowSec: number }

export const DEFAULT_RULES: Record<string, Rule> = {
  login_ip: { count: 20, windowSec: 60 },
  login_account: { count: 30, windowSec: 15 * 60 },
  register_ip: { count: 10, windowSec: 60 * 60 },
  otp_request_ip: { count: 10, windowSec: 10 * 60 },
  otp_verify_ip: { count: 30, windowSec: 10 * 60 },
  otp_verify_account: { count: 10, windowSec: 10 * 60 },
  forgot_ip: { count: 10, windowSec: 60 * 60 },
  forgot_account: { count: 5, windowSec: 60 * 60 },
  reset_ip: { count: 20, windowSec: 60 * 60 },
  refresh_ip: { count: 300, windowSec: 60 },
  token_ip: { count: 60, windowSec: 60 },
  public_track_ip: { count: 120, windowSec: 60 },
  mfa_verify_ip: { count: 30, windowSec: 10 * 60 },
  invitation_ip: { count: 30, windowSec: 10 * 60 },
};

export type Scope = 'login' | 'register' | 'otp_request' | 'otp_verify' | 'forgot' | 'reset' | 'refresh' | 'token' | 'public_track' | 'mfa_verify' | 'invitation';
export const RATE_KEY = 'rate_limit_scope';
/** Puts a route under the limits named `<scope>_ip` and `<scope>_account`. Use with @UseGuards(RateLimitGuard). */
export const RateLimit = (scope: Scope) => SetMetadata(RATE_KEY, scope);

const MAX_KEYS = 200_000;

export class RateLimiter {
  private readonly hits = new Map<string, { n: number; reset: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  /** Counts one hit. Returns 0 when allowed, otherwise the seconds until the window resets. */
  hit(key: string, rule: Rule): number {
    const t = this.now();
    let e = this.hits.get(key);
    if (!e || e.reset <= t) {
      if (this.hits.size >= MAX_KEYS) this.sweep(t);
      e = { n: 0, reset: t + rule.windowSec * 1000 };
      this.hits.set(key, e);
    }
    e.n += 1;
    return e.n > rule.count ? Math.max(1, Math.ceil((e.reset - t) / 1000)) : 0;
  }

  private sweep(t: number) {
    for (const [k, e] of this.hits) if (e.reset <= t) this.hits.delete(k);
    if (this.hits.size >= MAX_KEYS) this.hits.clear(); // under a flood, forget rather than grow without bound
  }
}

export function ruleFor(name: string, env: NodeJS.ProcessEnv = process.env): Rule | null {
  const raw = env[`RATE_LIMIT_${name.toUpperCase()}`]?.trim();
  if (raw === 'off') return null;
  const m = raw?.match(/^(\d+)\/(\d+)$/);
  if (m && Number(m[1]) > 0 && Number(m[2]) > 0) return { count: Number(m[1]), windowSec: Number(m[2]) };
  return DEFAULT_RULES[name] ?? null;
}

export function limitsEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.RATE_LIMIT_DISABLED === '1') return false;
  // Jest sets NODE_ENV=test; the e2e suites log in hundreds of times from one address.
  if (env.NODE_ENV === 'test' && env.RATE_LIMIT_FORCE !== '1') return false;
  return true;
}

/** The account a request is about, so limits follow it across IPs. */
export function accountOf(body: unknown): string | null {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.email === 'string' && b.email.trim()) return `e:${b.email.trim().toLowerCase().slice(0, 254)}`;
  const phone = normalizePhone(b.phone as string | undefined);
  return phone ? `p:${phone}` : null;
}

export const sharedLimiter = new RateLimiter();

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (!limitsEnabled()) return true;
    const scope = this.reflector.getAllAndOverride<Scope | undefined>(RATE_KEY, [context.getHandler(), context.getClass()]);
    if (!scope) return true;
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const checks: [string, string | null][] = [[`${scope}_ip`, req.ip ?? req.socket?.remoteAddress ?? 'unknown'], [`${scope}_account`, accountOf(req.body)]];
    for (const [name, subject] of checks) {
      const rule = ruleFor(name);
      if (!rule || !subject) continue;
      const wait = sharedLimiter.hit(`${name}|${subject}`, rule);
      if (wait) {
        res.setHeader?.('Retry-After', String(wait));
        throw new HttpException({ statusCode: 429, message: 'too many requests, try again later', retry_after: wait }, HttpStatus.TOO_MANY_REQUESTS);
      }
    }
    return true;
  }
}
