import { buildEnvelope, parseDsn } from './error-report';
import { markJob, metrics, renderMetrics } from './observability';

describe('error reporting', () => {
  it('reads a Sentry DSN into the envelope URL and key, and refuses anything else', () => {
    expect(parseDsn('https://abc123@o1.ingest.sentry.io/42')).toEqual({ url: 'https://o1.ingest.sentry.io/api/42/envelope/', key: 'abc123' });
    expect(parseDsn('https://glitchtip.example.com/7')).toBeNull();
    expect(parseDsn('ftp://k@x/1')).toBeNull();
    expect(parseDsn(undefined)).toBeNull();
  });

  it('sends the error and route, never phone numbers or emails in the message', () => {
    const e = Object.assign(new Error('duplicate for +96555123456 and ali@example.com'), { code: '23505' });
    const [head, type, body] = buildEnvelope(e, { requestId: 'req-12345678', method: 'POST', route: '/v1/workers' }).split('\n').map((l) => JSON.parse(l));
    expect(head.event_id).toMatch(/^[0-9a-f]{32}$/);
    expect(type).toEqual({ type: 'event' });
    expect(body.exception.values[0].value).toBe('duplicate for [number] and [email]');
    expect(body.tags).toEqual({ route: '/v1/workers', method: 'POST', code: '23505' });
    expect(body.extra).toEqual({ request_id: 'req-12345678' });
    expect(JSON.stringify(body)).not.toMatch(/96555123456|ali@example/);
  });
});

describe('metrics', () => {
  it('renders counters, histograms and job timestamps in Prometheus text format', () => {
    metrics.requests.inc({ method: 'GET', route: '/v1/assets/:id', status: '200' });
    metrics.duration.observe({ method: 'GET', route: '/v1/assets/:id' }, 0.03);
    markJob('unit_job', false, new Error('boom'));
    markJob('unit_job', true);
    const text = renderMetrics({ pool: { total: 3, idle: 2, waiting: 0 } });
    expect(text).toContain('fleet_http_requests_total{method="GET",route="/v1/assets/:id",status="200"} 1');
    expect(text).toContain('fleet_http_request_duration_seconds_bucket{method="GET",route="/v1/assets/:id",le="0.05"} 1');
    expect(text).toContain('fleet_http_request_duration_seconds_bucket{method="GET",route="/v1/assets/:id",le="0.025"} 0');
    expect(text).toContain('fleet_job_failures_total{job="unit_job"} 1');
    expect(text).toMatch(/fleet_job_last_success_timestamp_seconds\{job="unit_job"\} \d+/);
    expect(text).toContain('fleet_db_pool_connections{state="idle"} 2');
  });
});
