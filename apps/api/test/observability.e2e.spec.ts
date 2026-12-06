/**
 * Batch 13: request ids, the metrics endpoint behind its token, readiness, and server errors counted without leaking content.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp, hasDb, onboard, auth } from './helpers';

(hasDb ? describe : describe.skip)('Observability', () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication['getHttpServer']>;
  const TOKEN = 'metrics-token-0123456789';

  beforeAll(async () => {
    delete process.env.METRICS_TOKEN;
    app = await createApp();
    http = app.getHttpServer();
  });
  afterAll(async () => { delete process.env.METRICS_TOKEN; await app?.close(); });

  it('every answer carries a request id; a safe id from the proxy is kept, an unsafe one replaced', async () => {
    const a = await request(http).get('/health').expect(200);
    expect(a.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(a.body.status).toBe('ok');
    expect((await request(http).get('/health').set('X-Request-Id', 'proxy-abc-12345').expect(200)).headers['x-request-id']).toBe('proxy-abc-12345');
    expect((await request(http).get('/health').set('X-Request-Id', 'bad id <script>').expect(200)).headers['x-request-id']).not.toContain('<');
    await request(http).get('/health/ready').expect(200);
  });

  it('metrics are off without a token, and need the token when on', async () => {
    await request(http).get('/v1/metrics').expect(404);
    process.env.METRICS_TOKEN = TOKEN;
    await request(http).get('/v1/metrics').expect(401);
    await request(http).get('/v1/metrics').set('Authorization', 'Bearer wrong-token-0000000000').expect(401);
  });

  it('counts requests by route pattern, never by raw URL or company', async () => {
    const A = await onboard(app, 'شركة المقاييس');
    await request(http).get('/v1/assets/00000000-0000-4000-8000-00000000abcd').set(auth(A.access_token));
    const text = (await request(http).get('/v1/metrics').set('Authorization', `Bearer ${TOKEN}`).expect(200)).text;
    expect(text).toMatch(/fleet_http_requests_total\{method="GET",route="\/v1\/assets\/:id",status="\d+"\} \d+/);
    expect(text).not.toContain('00000000abcd');
    expect(text).not.toContain(A.tenant.id);
    expect(text).toContain('fleet_db_pool_connections{state="total"}');
    expect(text).toContain('fleet_process_resident_memory_bytes');
  });
});
