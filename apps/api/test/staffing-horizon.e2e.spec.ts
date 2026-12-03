/**
 * Sector 14, driver supply: a year-long placement gets shifts 93 days ahead, the background job rolls the horizon forward,
 * and no day ever gets a second shift.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';
import { DbService } from '../src/db/db.service';
import { StaffingHorizonService } from '../src/sectors/staffing/staffing-horizon.service';
import { generateShifts } from '../src/sectors/staffing/staffing.controller';
import type { AuthContext } from '../src/auth/auth.guard';

(hasDb ? describe : describe.skip)('Staffing: long placements and the rolling horizon', () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication['getHttpServer']>;
  let A: Awaited<ReturnType<typeof onboard>>;
  let B: Awaited<ReturnType<typeof onboard>>;
  let placement: string;
  const post = (path: string, body: Record<string, unknown>, token = A.access_token) => request(http).post(path).set(auth(token)).send(body);
  const get = (path: string, token = A.access_token) => request(http).get(path).set(auth(token));
  const kwDay = (plus = 0) => new Date(Date.now() + 3 * 3_600_000 + plus * 86_400_000).toISOString().slice(0, 10);

  beforeAll(async () => {
    app = await createApp();
    http = app.getHttpServer();
    A = await onboard(app, 'توريد طويل');
    B = await onboard(app, 'شركة ب');
    const customer = (await post('/v1/customers', { legal_entity_id: A.legal_entity_id, name: 'مصنع' }).expect(201)).body.id;
    const phone = newPhone();
    const w = (await post('/v1/workers', { legal_entity_id: A.legal_entity_id, kind: 'driver', display_name: 'سائق سنوي', phone }).expect(201)).body;
    for (const doc_type of ['driving_license', 'residency']) await post('/v1/documents', { doc_type, worker_id: w.id, expires_on: kwDay(800) }).expect(201);
    await joinAs(app, A.tenant.id, phone);
    const req = (await post('/v1/staffing/requests', {
      legal_entity_id: A.legal_entity_id, customer_id: customer, ref: `Y${Date.now() % 1e8}`, headcount: 1, starts_on: kwDay(), ends_on: kwDay(364),
      shift_start: '07:00', shift_end: '15:00', work_days: [0, 1, 2, 3, 4, 5, 6], bill_unit: 'day', site: { name: 'المصنع', area: 'الشعيبة' },
    }).expect(201)).body;
    const p = (await post(`/v1/staffing/requests/${req.id}/placements`, { worker_id: w.id }).expect(201)).body;
    expect(p.shifts_created).toBe(93);
    placement = p.id;
  });
  afterAll(async () => app?.close());

  it('shows how far ahead each placement has shifts', async () => {
    const h = (await get('/v1/staffing/horizon').expect(200)).body;
    expect(h.horizon_days).toBe(93);
    expect(h.data).toEqual([expect.objectContaining({ placement_id: placement, ends_on: kwDay(364), shifts_until: kwDay(92), target: kwDay(92), behind: false })]);
    expect((await get('/v1/staffing/horizon', B.access_token).expect(200)).body.data).toEqual([]);
  });

  it('the background job is safe to run again: nothing is made twice', async () => {
    const r = await app.get(StaffingHorizonService).run(A.tenant.id);
    expect(r[A.tenant.id]).toBe(0);
  });

  it('as days pass the horizon rolls forward, one shift per day, never twice', async () => {
    // what the job does ten days from now
    const db = app.get(DbService);
    const ctx = { tenantId: A.tenant.id, entityIds: [], branchIds: [], userId: null } as unknown as AuthContext;
    expect(await db.withTenant(ctx, (c) => generateShifts(c, ctx, placement, kwDay(10)))).toBe(10);
    expect(await db.withTenant(ctx, (c) => generateShifts(c, ctx, placement, kwDay(10)))).toBe(0);
    const h = (await get('/v1/staffing/horizon').expect(200)).body.data[0];
    expect(h.shifts_until).toBe(kwDay(102));
    // the plan never goes past the placement end
    expect(await db.withTenant(ctx, (c) => generateShifts(c, ctx, placement, kwDay(330)))).toBe(35);
    expect((await get('/v1/staffing/horizon').expect(200)).body.data[0].shifts_until).toBe(kwDay(364));
  });
});
