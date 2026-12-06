import { Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';

/**
 * Error tracking (batch 13). Every unhandled server error is written as one JSON log line with its request id, and, when
 * SENTRY_DSN is set, sent to Sentry (or any service that accepts Sentry envelopes, such as a self-hosted GlitchTip).
 * What is sent: the error's type, message and stack, the HTTP method and route pattern, the request id and the release.
 * What is never sent: request bodies, query strings, headers, user or company ids, IP addresses.
 */
const log = new Logger('Errors');

interface Dsn { url: string; key: string }
export function parseDsn(dsn: string | undefined): Dsn | null {
  if (!dsn) return null;
  try {
    const u = new URL(dsn);
    const project = u.pathname.replace(/^\/+|\/+$/g, '');
    if (!u.username || !project || !/^https?:$/.test(u.protocol)) return null;
    return { url: `${u.protocol}//${u.host}/api/${project}/envelope/`, key: u.username };
  } catch { return null; }
}

/** Database errors carry row values in `detail`; only the message and code leave the process. */
function scrub(message: string): string {
  return message.replace(/\+?\d{8,15}/g, '[number]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').slice(0, 500);
}

export interface ErrorContext { requestId?: string; method?: string; route?: string }

export function buildEnvelope(e: unknown, ctx: ErrorContext, now = new Date()): string {
  const err = e instanceof Error ? e : new Error(String(e));
  const eventId = randomUUID().replace(/-/g, '');
  const frames = (err.stack ?? '').split('\n').slice(1, 30).map((l) => l.trim().replace(/^at /, '')).reverse().map((l) => ({ function: l.slice(0, 200) }));
  const event = {
    event_id: eventId, timestamp: now.toISOString(), platform: 'node', level: 'error', logger: 'api',
    release: process.env.APP_VERSION ?? 'dev', environment: process.env.APP_ENV ?? 'production', server_name: 'fleet-api',
    exception: { values: [{ type: err.name, value: scrub(err.message), stacktrace: { frames } }] },
    tags: { route: ctx.route ?? 'unknown', method: ctx.method ?? 'unknown', code: String((e as { code?: string }).code ?? '') },
    extra: { request_id: ctx.requestId ?? null },
  };
  return [JSON.stringify({ event_id: eventId, sent_at: now.toISOString() }), JSON.stringify({ type: 'event' }), JSON.stringify(event)].join('\n');
}

export function reportError(e: unknown, ctx: ErrorContext = {}): void {
  const err = e as Error;
  log.error(JSON.stringify({ msg: 'unhandled', request_id: ctx.requestId, method: ctx.method, route: ctx.route, error: err?.name, message: scrub(String(err?.message ?? e)) }));
  const dsn = parseDsn(process.env.SENTRY_DSN);
  if (!dsn) return;
  void fetch(dsn.url, {
    method: 'POST',
    headers: { 'content-type': 'application/x-sentry-envelope', 'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${dsn.key}, sentry_client=fleet-api/1` },
    body: buildEnvelope(e, ctx),
    signal: AbortSignal.timeout(5000),
  }).catch((x) => log.warn(`error report not sent: ${(x as Error).message}`));
}
