import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Batch 13: what the API exposes for monitoring, with no extra dependency.
 * - A request id on every answer (X-Request-Id), taken from the proxy when it is a safe token, so one failing request can be
 *   found in the logs.
 * - Prometheus counters and a latency histogram per route pattern (never the raw URL, which carries ids), errors by kind,
 *   and the last run of each background job. Rendered by GET /v1/metrics behind METRICS_TOKEN.
 * Nothing here records request bodies, query strings, users or companies.
 */

const BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
type Labels = Record<string, string>;
const key = (l: Labels) => Object.keys(l).sort().map((k) => `${k}="${l[k].replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ')}"`).join(',');

class Counter {
  readonly values = new Map<string, number>();
  inc(l: Labels, n = 1) { const k = key(l); this.values.set(k, (this.values.get(k) ?? 0) + n); }
}
class Histogram {
  readonly series = new Map<string, { buckets: number[]; sum: number; count: number }>();
  observe(l: Labels, v: number) {
    const k = key(l);
    let s = this.series.get(k);
    if (!s) { s = { buckets: BUCKETS.map(() => 0), sum: 0, count: 0 }; this.series.set(k, s); }
    BUCKETS.forEach((b, i) => { if (v <= b) s!.buckets[i]++; });
    s.sum += v; s.count++;
  }
}

export const metrics = {
  requests: new Counter(),
  duration: new Histogram(),
  errors: new Counter(),
  jobs: new Map<string, { lastRun: number; lastOk: number | null; failures: number; lastError: string | null }>(),
};
const MAX_SERIES = 2000; // a bound so an odd client cannot grow the maps without end

/** Background jobs call this after each run, so a stalled or failing job shows on the dashboard. */
export function markJob(name: string, ok: boolean, error?: unknown) {
  const j = metrics.jobs.get(name) ?? { lastRun: 0, lastOk: null, failures: 0, lastError: null };
  j.lastRun = Date.now();
  if (ok) { j.lastOk = j.lastRun; j.lastError = null; } else { j.failures++; j.lastError = String((error as Error)?.message ?? error ?? 'failed').slice(0, 200); }
  metrics.jobs.set(name, j);
}

/** Counts an error by kind (e.g. unhandled, db) for the error-rate panel. */
export function countError(kind: string) { metrics.errors.inc({ kind }); }

const SAFE_ID = /^[A-Za-z0-9._-]{8,64}$/;
export function requestContext(req: Request, res: Response, next: NextFunction) {
  const incoming = req.headers['x-request-id'];
  const id = typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : randomUUID();
  (req as Request & { id?: string }).id = id;
  res.setHeader('X-Request-Id', id);
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    // the matched route pattern (e.g. /v1/assets/:id); unmatched paths are grouped so random URLs do not make new series
    const route = req.route?.path ? `${req.baseUrl ?? ''}${req.route.path}` : 'unmatched';
    const labels = { method: req.method, route, status: String(res.statusCode) };
    if (metrics.requests.values.size < MAX_SERIES || metrics.requests.values.has(key(labels))) {
      metrics.requests.inc(labels);
      metrics.duration.observe({ method: req.method, route }, Number(process.hrtime.bigint() - start) / 1e9);
    }
  });
  next();
}

/** Prometheus text format (version 0.0.4). */
export function renderMetrics(extra: { pool?: { total: number; idle: number; waiting: number } } = {}): string {
  const out: string[] = [];
  const line = (name: string, labels: string, v: number) => out.push(`${name}${labels ? `{${labels}}` : ''} ${Number.isFinite(v) ? v : 0}`);
  out.push('# HELP fleet_http_requests_total HTTP requests by route pattern and status.', '# TYPE fleet_http_requests_total counter');
  for (const [k, v] of metrics.requests.values) line('fleet_http_requests_total', k, v);
  out.push('# HELP fleet_http_request_duration_seconds Request latency by route pattern.', '# TYPE fleet_http_request_duration_seconds histogram');
  for (const [k, s] of metrics.duration.series) {
    BUCKETS.forEach((b, i) => line('fleet_http_request_duration_seconds_bucket', `${k},le="${b}"`, s.buckets[i]));
    line('fleet_http_request_duration_seconds_bucket', `${k},le="+Inf"`, s.count);
    line('fleet_http_request_duration_seconds_sum', k, s.sum);
    line('fleet_http_request_duration_seconds_count', k, s.count);
  }
  out.push('# HELP fleet_errors_total Server errors by kind.', '# TYPE fleet_errors_total counter');
  for (const [k, v] of metrics.errors.values) line('fleet_errors_total', k, v);
  out.push('# HELP fleet_job_last_success_timestamp_seconds Last successful run of each background job.', '# TYPE fleet_job_last_success_timestamp_seconds gauge');
  for (const [name, j] of metrics.jobs) line('fleet_job_last_success_timestamp_seconds', key({ job: name }), j.lastOk ? j.lastOk / 1000 : 0);
  out.push('# HELP fleet_job_failures_total Failed runs of each background job.', '# TYPE fleet_job_failures_total counter');
  for (const [name, j] of metrics.jobs) line('fleet_job_failures_total', key({ job: name }), j.failures);
  if (extra.pool) {
    out.push('# HELP fleet_db_pool_connections Database pool connections by state.', '# TYPE fleet_db_pool_connections gauge');
    line('fleet_db_pool_connections', 'state="total"', extra.pool.total);
    line('fleet_db_pool_connections', 'state="idle"', extra.pool.idle);
    line('fleet_db_pool_connections', 'state="waiting"', extra.pool.waiting);
  }
  const mem = process.memoryUsage();
  out.push('# TYPE fleet_process_resident_memory_bytes gauge'); line('fleet_process_resident_memory_bytes', '', mem.rss);
  out.push('# TYPE fleet_process_heap_used_bytes gauge'); line('fleet_process_heap_used_bytes', '', mem.heapUsed);
  out.push('# TYPE fleet_process_uptime_seconds gauge'); line('fleet_process_uptime_seconds', '', process.uptime());
  out.push('# TYPE fleet_build_info gauge'); line('fleet_build_info', key({ version: process.env.APP_VERSION ?? 'dev' }), 1);
  return `${out.join('\n')}\n`;
}
