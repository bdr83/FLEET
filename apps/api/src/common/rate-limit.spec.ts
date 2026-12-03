import { accountOf, limitsEnabled, RateLimiter, ruleFor } from './rate-limit';

describe('rate limiter', () => {
  it('allows up to the count per window, then reports the wait, then resets', () => {
    let t = 0;
    const l = new RateLimiter(() => t);
    const rule = { count: 2, windowSec: 10 };
    expect(l.hit('k', rule)).toBe(0);
    expect(l.hit('k', rule)).toBe(0);
    expect(l.hit('k', rule)).toBe(10);
    expect(l.hit('other', rule)).toBe(0);
    t = 4_000;
    expect(l.hit('k', rule)).toBe(6);
    t = 10_000;
    expect(l.hit('k', rule)).toBe(0);
  });

  it('reads rules from the environment, with "off" and bad values falling back', () => {
    expect(ruleFor('login_ip', {})).toEqual({ count: 20, windowSec: 60 });
    expect(ruleFor('login_ip', { RATE_LIMIT_LOGIN_IP: '5/30' })).toEqual({ count: 5, windowSec: 30 });
    expect(ruleFor('login_ip', { RATE_LIMIT_LOGIN_IP: 'off' })).toBeNull();
    expect(ruleFor('login_ip', { RATE_LIMIT_LOGIN_IP: '0/30' })).toEqual({ count: 20, windowSec: 60 });
    expect(ruleFor('unknown_rule', {})).toBeNull();
  });

  it('is off in jest and for browser e2e unless forced', () => {
    expect(limitsEnabled({ NODE_ENV: 'production' })).toBe(true);
    expect(limitsEnabled({ NODE_ENV: 'test' })).toBe(false);
    expect(limitsEnabled({ NODE_ENV: 'test', RATE_LIMIT_FORCE: '1' })).toBe(true);
    expect(limitsEnabled({ NODE_ENV: 'production', RATE_LIMIT_DISABLED: '1' })).toBe(false);
  });

  it('keys by account: email case-insensitive, phones normalized', () => {
    expect(accountOf({ email: ' A@B.com ' })).toBe('e:a@b.com');
    expect(accountOf({ phone: '5123 4567' })).toBe('p:+96551234567');
    expect(accountOf({})).toBeNull();
    expect(accountOf(null)).toBeNull();
  });
});
